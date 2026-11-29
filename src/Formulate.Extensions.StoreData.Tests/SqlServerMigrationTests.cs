using Formulate.BackOffice.Api.Services;
using Formulate.Core.FormFields;
using Formulate.Core.Forms;
using Formulate.Extensions.StoreData.Migrations;
using Formulate.Extensions.StoreData.Services;
using Formulate.Extensions.StoreData.Utilities;
using Moq;
using Umbraco.Cms.Infrastructure.Scoping;
using Formulate.Extensions.StoreData.Models;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using System.Reflection;
using System.Reflection.Emit;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Umbraco.Cms.Core.DependencyInjection;
using Umbraco.Cms.Infrastructure.Install;
using Umbraco.Cms.Persistence.SqlServer;
using Umbraco.Extensions;
using Xunit;

namespace Formulate.Extensions.StoreData.Tests;

/// <summary>
/// Runs the Store Data migration plan against a real SQL Server. Everything else tests with SQLite.
/// </summary>
/// <remarks>
/// Set FORMULATE_TEST_SQLSERVER to a connection string for a server the test may create databases on
/// (for example "Server=localhost,1433;User Id=sa;Password=...;TrustServerCertificate=True"), and the
/// test boots Umbraco on a new, empty database there, lets it run the plan, and checks the table.
/// Without the variable the test is skipped. CI sets it, with a SQL Server service container.
/// </remarks>
public sealed class SqlServerMigrationTests
{
    public const string ConnectionStringVariable = "FORMULATE_TEST_SQLSERVER";

    private const string PlanName = "Formulate.Extensions.StoreData";

    public static bool HasSqlServer => !string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable(ConnectionStringVariable));

    [Fact(SkipUnless = nameof(HasSqlServer), SkipType = typeof(SqlServerMigrationTests), Skip = "Set " + ConnectionStringVariable + " to a SQL Server connection string to run this.")]
    public async Task The_plan_creates_the_submissions_table_and_index_on_SQL_Server()
    {
        var server = new SqlConnectionStringBuilder(Environment.GetEnvironmentVariable(ConnectionStringVariable));
        var databaseName = "formulate_migration_" + Guid.NewGuid().ToString("N");
        var contentRoot = Path.Combine(Path.GetTempPath(), "formulate-sqlserver-" + Guid.NewGuid().ToString("N"));
        var database = new SqlConnectionStringBuilder(server.ConnectionString) { InitialCatalog = databaseName };
        var passed = false;

        try
        {
            Directory.CreateDirectory(contentRoot);
            await CreateDatabaseAsync(server, databaseName);
            await BootUmbracoAsync(contentRoot, database.ConnectionString);

            await using var connection = new SqlConnection(database.ConnectionString);
            await connection.OpenAsync(TestContext.Current.CancellationToken);

            var columns = await QueryAsync(
                connection,
                "SELECT COLUMN_NAME + ' ' + DATA_TYPE + ' ' + ISNULL(CAST(CHARACTER_MAXIMUM_LENGTH AS varchar(10)), '') FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'FormulateSubmissions'");
            Assert.Equal(7, columns.Count);
            Assert.Contains("SubmissionId uniqueidentifier ", columns);
            Assert.Contains("FormId uniqueidentifier ", columns);
            Assert.Contains("PageId int ", columns);
            Assert.Contains("DataValues nvarchar -1", columns);
            Assert.Contains("FileValues nvarchar -1", columns);
            Assert.Contains($"Url nvarchar {FormulateSubmissionDto.UrlMaxLength}", columns);
            Assert.Contains(columns, x => x.StartsWith("CreationDate datetime", StringComparison.Ordinal));

            var indexColumns = await QueryAsync(
                connection,
                "SELECT c.name FROM sys.indexes i JOIN sys.index_columns ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id " +
                $"WHERE i.name = '{AddSubmissionUrlAndFormIndex.IndexName}' AND i.is_unique = 0 ORDER BY ic.key_ordinal");
            Assert.Equal(AddSubmissionUrlAndFormIndex.IndexColumns, indexColumns);

            var state = await QueryAsync(
                connection,
                "SELECT [value] FROM umbracoKeyValue WHERE [key] = 'Umbraco.Core.Upgrader.State+Formulate.Extensions.StoreData'");
            Assert.Equal(new[] { new FormulateStoreDataMigrationPlan().FinalState }, state);
            passed = true;
        }
        finally
        {
            await CleanUpAsync(server, databaseName, contentRoot, passed);
        }
    }

    /// <summary>
    /// Exports more than 500 submissions (several batches) on a real SQL Server, whose datetime column and parameters
    /// have less precision than a .NET date. Runs only where FORMULATE_TEST_SQLSERVER is set, which is CI.
    /// </summary>
    [Fact(SkipUnless = nameof(HasSqlServer), SkipType = typeof(SqlServerMigrationTests), Skip = "Set " + ConnectionStringVariable + " to a SQL Server connection string to run this.")]
    public async Task The_CSV_export_of_more_than_500_submissions_is_complete_on_SQL_Server()
    {
        var server = new SqlConnectionStringBuilder(Environment.GetEnvironmentVariable(ConnectionStringVariable));
        var databaseName = "formulate_export_" + Guid.NewGuid().ToString("N");
        var contentRoot = Path.Combine(Path.GetTempPath(), "formulate-sqlserver-" + Guid.NewGuid().ToString("N"));
        var database = new SqlConnectionStringBuilder(server.ConnectionString) { InitialCatalog = databaseName };
        var passed = false;

        try
        {
            Directory.CreateDirectory(contentRoot);
            await CreateDatabaseAsync(server, databaseName);
            await BootUmbracoAsync(contentRoot, database.ConnectionString, async services =>
            {
                var repository = new SubmissionRepository(new ScopedSubmissionDatabase(services.GetRequiredService<IScopeProvider>()));
                var form = new PersistedForm { Id = Guid.NewGuid(), Name = "Contact", Fields = Array.Empty<PersistedFormField>() };
                var forms = new Mock<IFormEntityRepository>();
                forms.Setup(x => x.Get(form.Id)).Returns(form);
                var start = new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);

                // Dates a few ticks apart, and some equal, so none of them survives a rounding to 3.33 ms.
                for (var i = 0; i < 1203; i++)
                {
                    await repository.InsertAsync(
                        new FormulateSubmissionDto { SubmissionId = Guid.NewGuid(), FormId = form.Id, CreationDate = start.AddTicks((i / 2) * 7), DataValues = "[]", FileValues = "[]" },
                        TestContext.Current.CancellationToken);
                }

                var root = Path.Combine(contentRoot, "uploads");
                var service = new SubmissionQueryService(
                    repository,
                    forms.Object,
                    new TestJsonUtility(),
                    new UploadFolders(root, null),
                    new FormFieldDefinitionCollection(() => Array.Empty<IFormFieldDefinition>()),
                    new CapturingLogger<SubmissionQueryService>());

                var result = service.Export(form.Id);

                Assert.Equal(ServiceStatus.Success, result.Status);
                using var reader = new StreamReader(result.Value!);
                var lines = (await reader.ReadToEndAsync(TestContext.Current.CancellationToken)).TrimStart('\uFEFF').Split("\r\n");

                // The header, 1203 rows, and the empty text after the last line break; each row once.
                Assert.Equal(1203 + 2, lines.Length);
                Assert.Equal(1203, lines[1..^1].Select(x => x[..36]).Distinct().Count());
            });
            passed = true;
        }
        finally
        {
            await CleanUpAsync(server, databaseName, contentRoot, passed);
        }
    }

    private static async Task BootUmbracoAsync(string contentRoot, string connectionString, Func<IServiceProvider, Task>? afterPlan = null)
    {
        // Umbraco loads every library in the output folder, xunit's runner libraries among them (see EmptyAssemblyFor).
        AppDomain.CurrentDomain.AssemblyResolve += EmptyAssemblyFor;

        try
        {
            var builder = WebApplication.CreateBuilder(new WebApplicationOptions { ContentRootPath = contentRoot });
            builder.WebHost.UseTestServer();
            builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:umbracoDbDSN"] = connectionString,
                ["ConnectionStrings:umbracoDbDSN_ProviderName"] = "Microsoft.Data.SqlClient",
                ["Umbraco:CMS:Unattended:InstallUnattended"] = "true",
                ["Umbraco:CMS:Unattended:UnattendedUserName"] = "Migration Test",
                ["Umbraco:CMS:Unattended:UnattendedUserEmail"] = "migration@example.com",
                ["Umbraco:CMS:Unattended:UnattendedUserPassword"] = "Migration-Test-1234!",
                ["Umbraco:CMS:Global:Id"] = Guid.NewGuid().ToString(),
            });

            // The data protection and web components are what a bare Umbraco boot needs from the host. The back
            // office and the website are left out: the plan does not need them.
            builder.Services.AddDataProtection();
            builder.CreateUmbracoBuilder().AddCore().AddWebComponents().AddUmbracoSqlServerSupport().Build();

            await using var app = builder.Build();

            // Installs the Umbraco database (unattended).
            await app.BootUmbracoAsync();

            // Runs the plan the way Umbraco's package migration runner does after a site starts.
            var runner = app.Services.GetRequiredService<PackageMigrationRunner>();
            await runner.RunPackagePlansAsync(new[] { PlanName });

            if (afterPlan is not null)
            {
                await afterPlan(app.Services);
            }
        }
        finally
        {
            AppDomain.CurrentDomain.AssemblyResolve -= EmptyAssemblyFor;
        }
    }

    /// <summary>
    /// Creates the empty database that a test boots Umbraco on.
    /// </summary>
    private static async Task CreateDatabaseAsync(SqlConnectionStringBuilder server, string databaseName)
    {
        await using var master = new SqlConnection(server.ConnectionString);
        await master.OpenAsync(TestContext.Current.CancellationToken);
        await using var create = master.CreateCommand();
        create.CommandText = $"CREATE DATABASE [{databaseName}]";
        await create.ExecuteNonQueryAsync(TestContext.Current.CancellationToken);
    }

    /// <summary>
    /// Drops a test's database and deletes its content root, whether the test passed or not.
    /// </summary>
    /// <param name="passed">
    /// Whether the test got to its end. When it did not, its own exception is the one to report, and one thrown from
    /// its finally block would replace it, so a failure here only goes to the test's output.
    /// </param>
    private static async Task CleanUpAsync(SqlConnectionStringBuilder server, string databaseName, string contentRoot, bool passed)
    {
        var failures = new List<Exception>();

        // Each step runs even when one before it failed.
        try
        {
            // Umbraco makes its logger Serilog's static Log.Logger, and that logger keeps a file in the content root
            // open: disposing the host does not close it, and a boot that fails before Build has no host to dispose.
            // Windows cannot delete an open file, so the content root would stay behind.
            await Serilog.Log.CloseAndFlushAsync();
        }
        catch (Exception exception)
        {
            failures.Add(exception);
        }

        try
        {
            // Pooled connections would keep the database in use. Not the test's cancellation token: a test that was
            // cancelled still has to clean up.
            SqlConnection.ClearAllPools();
            await using var master = new SqlConnection(server.ConnectionString);
            await master.OpenAsync(CancellationToken.None);
            await using var drop = master.CreateCommand();

            // There is no database when the test failed before it created it.
            drop.CommandText = $"IF DB_ID(N'{databaseName}') IS NOT NULL BEGIN ALTER DATABASE [{databaseName}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [{databaseName}] END";
            await drop.ExecuteNonQueryAsync(CancellationToken.None);
        }
        catch (Exception exception)
        {
            failures.Add(exception);
        }

        try
        {
            if (Directory.Exists(contentRoot))
            {
                Directory.Delete(contentRoot, true);
            }
        }
        catch (Exception exception)
        {
            failures.Add(exception);
        }

        if (failures.Count == 0)
        {
            return;
        }

        var failure = new AggregateException($"Could not clean up after the test (database {databaseName}, folder {contentRoot}).", failures);
        if (passed)
        {
            throw failure;
        }

        TestContext.Current.TestOutputHelper?.WriteLine(failure.ToString());
    }

    /// <summary>
    /// Gives Umbraco an empty stand-in for any of xunit's runner libraries that cannot be loaded.
    /// </summary>
    /// <remarks>
    /// Umbraco's type loader loads every library in the output folder by name. xunit's packages copy three there that
    /// the test project's deps.json does not list, so none of them loads by name, and Umbraco's boot fails with them:
    /// xunit.abstractions and xunit.runner.visualstudio.testadapter (from xunit.runner.visualstudio), and
    /// xunit.v3.runner.utility.netcore (from xunit.v3.core).
    /// </remarks>
    private static Assembly? EmptyAssemblyFor(object? sender, ResolveEventArgs args)
    {
        var name = new AssemblyName(args.Name).Name!;

        // Only xunit's, so any other missing dependency still fails.
        if (!name.StartsWith("xunit.", StringComparison.OrdinalIgnoreCase))
        {
            return null;
        }

        return AssemblyBuilder.DefineDynamicAssembly(new AssemblyName(name), AssemblyBuilderAccess.Run);
    }

    private static async Task<List<string>> QueryAsync(SqlConnection connection, string sql)
    {
        await using var command = connection.CreateCommand();
        command.CommandText = sql;
        await using var reader = await command.ExecuteReaderAsync(TestContext.Current.CancellationToken);
        var rows = new List<string>();
        while (await reader.ReadAsync(TestContext.Current.CancellationToken))
        {
            rows.Add(Convert.ToString(reader.GetValue(0)) ?? string.Empty);
        }

        return rows;
    }
}
