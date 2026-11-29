using Formulate.Core.Validations;
using Formulate.Extensions.PlainJavaScriptTemplate.Core;
using Formulate.Extensions.PlainJavaScriptTemplate.Core.Mapping.Validations;
using Microsoft.Extensions.Logging;
using Moq;
using Newtonsoft.Json.Linq;
using Umbraco.Cms.Core.Mapping;
using Umbraco.Cms.Core.Scoping;
using Xunit;

namespace Formulate.Extensions.PlainJavaScriptTemplate.Tests;

/// <summary>
/// A validation that only the server checks: its map returns <see cref="PlainJavaScriptValidation.ServerSideOnly"/>, so
/// the form's data in the page leaves it out, and the browser has nothing to warn about.
/// </summary>
public sealed class ServerSideOnlyValidationTests
{
    /// <summary>A validation the browser has no validator for, as docs/extending.md describes one.</summary>
    public sealed class NoUrlsValidation : Validation
    {
        public NoUrlsValidation(IValidationSettings settings) : base(settings)
        {
        }
    }

    /// <summary>Another validation without a browser validator, and without a map of its own.</summary>
    public sealed class ProfanityValidation : Validation
    {
        public ProfanityValidation(IValidationSettings settings) : base(settings)
        {
        }
    }

    /// <summary>The map docs/extending.md shows: it says that only the server checks the validation.</summary>
    public sealed class NoUrlsValidationMapDefinition : ValidationMapDefinition<NoUrlsValidation>
    {
        protected override PlainJavaScriptValidation Map(NoUrlsValidation validation, MapperContext context)
        {
            return PlainJavaScriptValidation.ServerSideOnly;
        }
    }

    [Fact]
    public void A_server_side_only_validation_is_left_out_of_the_form_data_in_the_page()
    {
        var harness = new FormJsonHarness();
        var noUrls = Mock.Of<IValidation>(x => x.Id == Guid.NewGuid() && x.Name == "No URLs");
        var required = Mock.Of<IValidation>(x => x.Id == Guid.NewGuid() && x.Name == "Required");
        harness.AddField(
            "message",
            "Message",
            new PlainJavaScriptFormField("textarea"),
            "Message",
            (noUrls, PlainJavaScriptValidation.ServerSideOnly),
            (required, new PlainJavaScriptValidation(new { message = "Enter a message." }, "required")));

        var validations = (JArray)harness.Build()["data"]!["fields"]![0]!["validations"]!;

        var validation = Assert.Single(validations);
        Assert.Equal("required", validation["validationType"]!.Value<string>());
        Assert.Equal(required.Id.ToString("N"), validation["id"]!.Value<string>());
    }

    [Fact]
    public void A_field_whose_validations_are_all_server_side_only_gets_none_in_the_page()
    {
        var harness = new FormJsonHarness();
        var noUrls = Mock.Of<IValidation>(x => x.Id == Guid.NewGuid() && x.Name == "No URLs");
        harness.AddField("message", "Message", new PlainJavaScriptFormField("textarea"), "Message", (noUrls, PlainJavaScriptValidation.ServerSideOnly));

        var validations = harness.Build()["data"]!["fields"]![0]!["validations"]!;

        Assert.Equal(JTokenType.Array, validations.Type);
        Assert.Empty(validations);
    }

    [Fact]
    public void Only_the_server_side_only_value_is_server_side_only()
    {
        Assert.True(PlainJavaScriptValidation.ServerSideOnly.IsServerSideOnly);
        Assert.Same(PlainJavaScriptValidation.ServerSideOnly, PlainJavaScriptValidation.ServerSideOnly);
        Assert.False(new PlainJavaScriptValidation("required").IsServerSideOnly);
        Assert.False(new PlainJavaScriptValidation(new { pattern = "^x$" }, "regex").IsServerSideOnly);
    }

    // The mapper picks the map of the validation's own class over Formulate's map for every validation, so a site's
    // map says that only the server checks it. A validation with no map of its own is still sent, by its class name,
    // and the browser warns that it has no validator for it, since nothing says that only the server checks it.
    [Fact]
    public void A_sites_map_makes_its_validation_server_side_only_and_others_keep_their_type_names()
    {
        var mapper = new UmbracoMapper(
            new MapDefinitionCollection(() => new IMapDefinition[]
            {
                new DefaultValidationMapDefinition(),
                new MandatoryValidationMapDefinition(),
                new RegexValidationMapDefinition(),
                new NoUrlsValidationMapDefinition(),
            }),
            Mock.Of<ICoreScopeProvider>(),
            Mock.Of<ILogger<UmbracoMapper>>());

        var noUrls = mapper.Map<PlainJavaScriptValidation>(new NoUrlsValidation(Mock.Of<IValidationSettings>()));
        var profanity = mapper.Map<PlainJavaScriptValidation>(new ProfanityValidation(Mock.Of<IValidationSettings>()));

        Assert.Same(PlainJavaScriptValidation.ServerSideOnly, noUrls);
        Assert.False(profanity!.IsServerSideOnly);
        Assert.Equal("profanity", profanity.ValidationType);
    }
}
