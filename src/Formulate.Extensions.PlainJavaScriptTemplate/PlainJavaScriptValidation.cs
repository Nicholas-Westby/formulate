namespace Formulate.Extensions.PlainJavaScriptTemplate.Core
{
    using Formulate.Core.Validations;

    /// <summary>
    /// An object that controls how a <see cref="IValidation"/> is displayed in the Plain JS template.
    /// </summary>
    public sealed class PlainJavaScriptValidation
    {
        public PlainJavaScriptValidation(string validationType) : this(new {}, validationType)
        {
        }

        public PlainJavaScriptValidation(object configuration, string validationType)
        {
            Configuration = configuration;
            ValidationType = validationType;
        }

        /// <summary>
        /// Gets what a map returns for a validation that only the server checks. The template leaves such a
        /// validation out of the form's data in the page, so the browser neither runs it nor warns that no
        /// validator is registered for it. The server still checks it when the form is submitted, apart from a
        /// Regular Expression validation while Formulate:Submissions:EnableServerSideValidation is false: the
        /// server skips those, so nothing checks one that a map makes server-side only.
        /// </summary>
        public static PlainJavaScriptValidation ServerSideOnly { get; } = new("server-side-only") { IsServerSideOnly = true };

        /// <summary>
        /// Gets whether only the server checks the validation, so the template leaves it out of the page (see
        /// <see cref="ServerSideOnly"/>).
        /// </summary>
        public bool IsServerSideOnly { get; private init; }

        /// <summary>
        /// Gets or sets the configuration.
        /// </summary>
        /// <remarks>This is optional.</remarks>
        public object Configuration { get; init; }

        /// <summary>
        /// Gets or sets the validation type.
        /// </summary>
        /// <remarks>This value determines which registered Plain JS validation to use.</remarks>
        public string ValidationType { get; init; }
    }
}
