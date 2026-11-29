<img src="assets/images/formulate-icon-zoomed-out.png" alt="Formulate" width="160">

# Formulate

Formulate is a form builder for Umbraco. You build forms in the back office, lay them out, and add them to pages with a form picker. When a visitor submits a form, its handlers act on the data. They can send an email, send the data to another service, or store the submission.

Website: [www.formulate.rocks](https://www.formulate.rocks/)

![The Formulate section of the Umbraco back office, with the Contact Us form open on its Fields tab](assets/images/v5/formulate-section.png?raw=true "The Formulate section")

## Contents

- [Requirements](#requirements)
- [Install](#install)
- [Show a form on a page](#show-a-form-on-a-page)
- [Settings](#settings)
- [Security and hosting notes](#security-and-hosting-notes)
- [What Formulate does with submissions](#what-formulate-does-with-submissions)
- [Extending Formulate](#extending-formulate)
- [Upgrading from Formulate 3](#upgrading-from-formulate-3)
- [Building from source](#building-from-source)
- [Running the tests](#running-the-tests)
- [Contributing](#contributing)
- [Maintainers](#maintainers)
- [About this project](#about-this-project)

## Requirements

| Formulate | Umbraco | .NET |
| --- | --- | --- |
| 5.x | 17.8.2 or later 17.x (LTS), 18, and the 19 release candidate | .NET 10 (Umbraco 17 and 18), .NET 11 (Umbraco 19) |

- `Umbraco.Community.Formulate` says it works with Umbraco `[17.8.2, 20.0.0)`, so NuGet refuses to install it on an older Umbraco. The packages it brings in are built against Umbraco 17.7.2 and say `[17.7.2, 20.0.0)`, because Umbraco 18.0.0 to 18.3.0 ship an older NPoco than 17.8.2 does. Formulate is checked on 17.8.2, 18.0.0, 18.3.2 and 19.0.0-rc2.
- Use the latest 17.x release of Umbraco that you can.
- On Umbraco 18.0.x, the page of a tree's root or folder shows no list and no Create button, since Umbraco added those in 18.1. Use Create in the tree item's menu instead.
- Formulate 5 does not run on Umbraco 16 or earlier. For Umbraco 8, use Formulate 3.
- A site with a prerelease of Umbraco 19 needs the .NET 11 SDK. A package built for .NET 10 loads inside a .NET 11 site.

## Install

Add the main package to your Umbraco site:

```
dotnet add package Umbraco.Community.Formulate
```

That is the only package you need. It brings in the others:

- `Umbraco.Community.Formulate`\
  The one you install. It has no code of its own and pulls in everything below.
- `Umbraco.Community.Formulate.Core`\
  Forms, fields, validations, handlers and the submission pipeline.
- `Umbraco.Community.Formulate.Web`\
  Storage of forms and rendering on the site.
- `Umbraco.Community.Formulate.BackOffice`\
  The back office API and screens.
- `Umbraco.Community.Formulate.Extensions.PlainJavaScriptTemplate`\
  The form renderer (plain JavaScript) and the Basic theme.
- `Umbraco.Community.Formulate.Extensions.SendEmail`\
  The Send Email and Designed Email handlers.
- `Umbraco.Community.Formulate.Extensions.SendData`\
  The Send Data handler.
- `Umbraco.Community.Formulate.Extensions.StoreData`\
  The Store Data handler and the submissions API.

Restart the site. On first start Formulate gives the Formulate section to the Administrators user group. Add it to other user groups in the Users section. Users without the Formulate section can list forms and layouts (so the form picker works) but cannot open or change them.

Formulate stores forms, layouts, validations and data values as JSON files under `App_Data/Formulate/Json` in the site's content root. Back that folder up, and put it in source control if you deploy forms with your code. Store Data creates one database table, `FormulateSubmissions`, through an Umbraco package migration the first time the site starts.

Formulate sends no telemetry. It makes no network calls of its own, apart from the ones you set up (Send Data, reCAPTCHA, and your mail server).

## Show a form on a page

### In the back office

1. **Create a form.** Open the Formulate section. Under Forms, open the menu of the Forms root and choose Create. The dialog offers Form with Basic Layout, Form and Folder. Form with Basic Layout is the quickest: when you save it, Formulate also makes a layout for it (see step 3). Give the form a name.
2. **Add fields.** On the Fields tab, choose Add field, pick a kind (Text, Drop Down, Button and so on), and fill in the dialog: name, alias, label, validations and the kind's own settings. Submit closes the dialog. Drag the fields into the order you want. A Button field has a Button kind setting, such as Submit, which sends the form. Add handlers on the Handlers tab the same way: Send Email, Designed Email, Send Data, Store Data and so on. Choose Save. Nothing is stored until you save.

   ![The Contact Us form on its Fields tab, with each field's kind and validations](assets/images/v5/form-fields.png?raw=true "The Fields tab")

3. **Add a layout.** A layout says how a form's fields are arranged, and which template shows them. A form made with Form with Basic Layout has one, named after the form with "(Autogenerated)", under the form in the tree. It shows every field, one under another. For another arrangement, open the layout and turn off Auto Populate. Then drag the fields into rows and cells (a row is 12 columns wide), and add step dividers to split the form into steps. To make another layout for a form, open its menu in the tree and choose Create. Each layout has a Template, and Plain JavaScript is the one that ships.

   ![The layout designer with Auto Populate off: a row of two cells, a step divider, a second row, and the unused fields](assets/images/v5/layout-designer.png?raw=true "The layout designer")

4. **Add the form picker to a document type.** In the Settings section, create a data type, and choose the property editor Formulate Form Layout Picker. In the document type, add a property that uses that data type, and give it an alias such as `form`.
5. **Pick the form on a page.** In the Content section, open the page, choose Choose on the property, pick a layout (expand a form in the dialog to see its layouts), and save and publish. The property stores the layout, so a page can use any of a form's layouts. Remove clears the pick.

   ![A page's Form property, with the Contact Us form and its layout picked](assets/images/v5/form-picker.png?raw=true "The form picker on a page")

The Formulate section's Welcome page says what each tree is for, and shows the installed version.

### In a template

A form picker property gives your template a `FormLayout` value. To show it, use the `FormulateForm` view component. In a Razor view, where `Model.Form` is a form picker property:

```cshtml
@await Component.InvokeAsync("FormulateForm", Model.Form)
```

The picker's property editor alias is `Formulate.FormLayoutPicker`. The component renders nothing, and writes nothing to the log, when no form is picked, when the picked layout was deleted or does not belong to a form, or when the form was deleted or has no fields. It renders nothing and logs a warning when the layout has no template or its template is not installed.

The Plain JavaScript template (the built-in one) writes the form's data into a script block and loads the renderer, which builds the form in the browser. The renderer is a set of small ES modules in `/App_Plugins/Formulate/PlainJavaScript/`, each in a readable and a minified file. The page loads `formulate.min.js` with `<script type="module">`, after a `<link rel="modulepreload">` for each module, so the browser asks for them all at once. The renderer and the theme are added once per page, even when the page has several forms. Forms render with no styles unless you turn on the Basic theme.

Settings for the renderer and the theme are under [Settings](#settings). To change how the form looks, see [the Plain JavaScript Basic theme](docs/plain-javascript-theme.md). To change how a field renders, or to add a field type of your own, see [Changing how forms render in the browser](docs/extending.md#changing-how-forms-render-in-the-browser). A phone field, for example, is a few lines built on the text field, and the Basic theme styles it as one:

```js
import { RenderText, registerFieldRenderer } from "/App_Plugins/Formulate/PlainJavaScript/api.min.js";

class RenderPhone extends RenderText {
  static inputType = "tel";
}

registerFieldRenderer("phone", RenderPhone);
```

Query string values fill fields by alias. With `?source=newsletter`, the field whose alias is `source` starts with `newsletter`. For a hidden field the value replaces the configured text. An empty value (`?source=`) is ignored.

### Tell visitors whether the form was sent

Formulate shows no message of its own when a form is sent, or when it is not. The renderer dispatches events on the form, and your page shows the messages. Put them next to the form, with a script that listens for the events:

```cshtml
@await Component.InvokeAsync("FormulateForm", Model.Form)
<p id="form-sent" tabindex="-1" hidden>Thank you. Your message was sent.</p>
<p id="form-failed" role="alert" data-message="Sorry, your message was not sent. Please try again."></p>
<script type="module">
  const sent = document.getElementById("form-sent");
  const failed = document.getElementById("form-failed");
  let refused = false;

  // The events bubble up from the form to the document.
  document.addEventListener("formulate: submit: started", () => {
    failed.textContent = "";
  });
  document.addEventListener("formulate form: submit: success", (event) => {
    // The form goes, with the button that had focus, so focus moves to the message, and screen readers read it.
    event.target.hidden = true;
    sent.hidden = false;
    sent.focus();
  });

  // When the server refuses the form, the failure event comes first, then the validation errors event,
  // and the errors show on their fields. So the failure message waits until both have fired, and shows
  // only when no validation errors came.
  document.addEventListener("formulate: submit: validation errors", () => {
    refused = true;
  });
  document.addEventListener("formulate form: submit: failure", () => {
    refused = false;
    setTimeout(() => {
      failed.textContent = refused ? "" : failed.dataset.message;
    });
  });
</script>
```

The sent message has `tabindex="-1"` so that the script can move focus to it. The failure message is an alert that stays on the page, empty until the script writes the message into it: screen readers read out an alert's new text, and focus stays on the button, to try again. The failure event also fires when the server answers with an error, or the request gets no answer, such as when the visitor is offline. [Events](docs/extending.md#events) lists every event.

The script hides the form once it is sent, and expects one form on the page. With several, keep a `refused` flag and a pair of messages for each form, in a `Map` keyed by `event.target` (the form that dispatched the event), so that one form's events never change another form's messages.

## Settings

Set these in `appsettings.json`, or with environment variables (a double underscore replaces the colon: `Formulate__Email__Whitelist`). None are required. The defaults below come from the code.

```json
{
  "Formulate": {
    "PlainJavaScript": {
      "Theme": "basic"
    }
  }
}
```

- `Formulate:PlainJavaScript:IncludeScript` (boolean, default `true`)\
  Adds the renderer to the page: `<script type="module">` for `formulate.min.js`, after a preload link for each of its modules. Set to `false` to add them yourself (see [Loading the renderer yourself](docs/extending.md#loading-the-renderer-yourself)).
- `Formulate:PlainJavaScript:Theme` (string, default `"none"`)\
  `"none"` or `"basic"` (not case sensitive). Any other value is treated as `"none"` and logs a warning.
- `Formulate:Website:Persistence:DataFolderPath` (string, default `App_Data/Formulate/Json`)\
  Where the JSON files are kept. A relative path (or one starting with `~/`) starts at the content root, never the web root. An absolute path is used as it is.
- `Formulate:Submissions:EnableServerSideValidation` (boolean, default `true`)\
  Checks Regular Expression validations on the server when a form is submitted. It does not affect Mandatory validations.
- `Formulate:Submissions:MaxUploadBytes` (number, default `10485760`, which is 10 MB)\
  The largest file a visitor can upload. A larger file fails the submission with an error on its field, before it is read into memory.
- `Formulate:Recaptcha:SiteKey` (string, no default)\
  The reCAPTCHA v2 site key. It is sent to the visitor's browser.
- `Formulate:Recaptcha:SecretKey` (string, no default)\
  The reCAPTCHA v2 secret key. Only the server uses it. A reCAPTCHA field without keys rejects every submission.
- `Formulate:Email:Whitelist` (array or string, no default)\
  Limits the addresses taken from a form field. See [Email](#email).
- `Formulate:SendData:JsonMode` (string, default `"Object"`)\
  The top level of the JSON format of Send Data: `"Object"`, or `"WrappedArray"` for `[ {...} ]` as Formulate 3 sent it. Not case sensitive.
- `Formulate:StoreData:UploadsFolderPath` (string, default `App_Data/Formulate/Uploads`)\
  Where Store Data keeps uploaded files. A relative path starts at the content root, so the files cannot be requested directly.
- `Formulate:StoreData:MaxUploadBytes` (number, default `10485760`, which is 10 MB)\
  The largest file Store Data stores. See [Upload limits](#upload-limits).
- `Formulate:BackOffice:DefaultTemplateId` (GUID, no default)\
  The template given to new layouts. When not set or not installed, the first installed template is used. The Plain JavaScript template's id is `F3FB1485-C1D1-4806-B419-0D7ABDE39530`.
- `Formulate:Buttons` (array, default `Next`, `Previous` and `Submit`)\
  The button kinds a Button field can have. The Button field's dialog lists them in its Button kind select. Each is an object with a `Kind`: `{ "Kind": "Next" }`. When none are set, the three defaults are used. The renderer makes `Next` and `Previous` buttons that do not submit, and treats any other kind as a submit button. A field keeps a kind that is no longer in the list.
- `Formulate:Fields:Categories` (array, empty by default)\
  The categories a field can be given. A field's dialog has a Category select, which lists these (grouped by `Group`) and shows only when some are set (or the field already has one). Each is an object with a `Group` and a `Kind`: `{ "Group": "Personal", "Kind": "Name" }`. The field stores the `Kind`, and the renderer adds it to the field as a `data-category` attribute, for your styles and scripts. Header and Rich Text fields have no category.

`Formulate:Email:Headers` is not read. See [Email](#email).

Umbraco's own settings also matter: Email and Designed Email send through Umbraco's email sender, which uses `Umbraco:CMS:Global:Smtp`.

### Upload limits

Two limits exist, and both default to 10 MB.

- `Formulate:Submissions:MaxUploadBytes` applies to every submission. Each file is checked before it is read.
- `Formulate:StoreData:MaxUploadBytes` applies to the files Store Data keeps. When a form has an enabled Store Data handler and a file is larger than this, the submission is stopped and the visitor sees a message that names the field and the limit.

To allow larger files in Store Data, raise both settings. The submissions limit is checked first, so raising only Store Data's changes nothing.

ASP.NET Core and Kestrel have request size limits of their own. Raise those too when you raise the Formulate limits. Formulate only reads files for Upload fields. Files posted under any other name, and text posted under an upload field, are ignored.

## Security and hosting notes

- **Give the Formulate section only to people you trust with the site's code.** A Designed Email can render any Razor view in the site. Send Data posts from the server to any http or https address, internal addresses included. A Rich Text field can hold markup that runs on public pages, as a content editor's rich text can.
- **Do not cache pages that show a form.** Each form carries an anti-forgery token tied to the visitor's cookie. If a page is output-cached, or a CDN caches it as HTML, one visitor's token is served to others and their submissions are refused. A site on several servers needs shared Data Protection keys, or a token made on one server fails on another.
- **Set `AllowedHosts`, or give the site its domains in Umbraco.** The page URLs in submissions and emails are absolute. For content with no domain, Umbraco builds the URL from the request's host.
- **Uploads are kept outside the web root** and are downloaded only as attachments.

## What Formulate does with submissions

When a visitor submits a form, Formulate does these things in order:

1. It builds the form's fields once.
2. It runs each field's validations. Errors go back to the browser, shown on their fields.
3. It runs server checks that need the network, such as reCAPTCHA. This happens only when every field is valid, so a reCAPTCHA token is not used up on a form the visitor has to fix.
4. It publishes `FormSubmittingNotification`. Code can cancel the submission with a message that the visitor sees.
5. It runs every enabled handler. A handler that fails is logged and the others still run. Handlers finish even when the visitor closes the page.
6. It tells the browser the result. A submission times out in the browser after one minute.

Values posted for display-only fields (Header, Rich Text, Text Constant and Button) are ignored.

### Validation messages

The message of a Mandatory or Regular Expression validation can hold placeholders. Formulate replaces them with the field's own values, in the browser and in the errors the server returns, and the match ignores letter case: `{name}` is the field's name, `{alias}` its alias and `{label}` its label (its name when it has no label). `{{}` gives a literal `{`. Anything else in braces stays as it is. "This field, {name}, is mandatory" on a field named "First Name" shows "This field, First Name, is mandatory".

On the page, each message shows below its field, and a list at the end of the form repeats them all. So write messages that name their field, such as `{label} is required.`: in that list, "Please fill this in." does not say which field it means. A message that several fields show is listed once. To hide the list, call `preventDefault()` on the `formulate: submit: validation errors` event (see [Events](docs/extending.md#events)).

A Regular Expression validation tests an empty field too, so a pattern for an optional field must also match an empty value. `^\d{5}$` refuses an empty field, while `^$|^\d{5}$` takes an empty field or a five digit zip code. With a pattern like that, a required field left empty shows only the Mandatory validation's message, not the pattern's as well.

### Email

The Send Email and Designed Email handlers send through Umbraco's email sender, so set up SMTP in `Umbraco:CMS:Global:Smtp`.

- A mail server failure is logged. It does not fail the visitor's submission.
- Each email has one body. Email sends HTML. Designed Email sends its HTML view, or its text view when there is no HTML view.
- Only the first value of a recipient field is used.
- The Send Email handler writes dates in the submission's culture, for example "March 05, 2027". Designed Email views get the posted values unchanged.
- `Formulate:Email:Whitelist` limits addresses taken from a form field. Recipients chosen on the handler, and ones code adds, are always allowed. Entries are domains (`example.com`) or addresses (`sales@example.com`). A domain does not allow its subdomains. Set it as an array, or as one value with entries separated by commas or semicolons (`Formulate__Email__Whitelist=example.com;sales@example.org`).
  - When the setting is absent, any address typed into a recipient field gets an email. If a form copies the visitor, set the whitelist, or the form can be used to send mail to anyone.
  - When the setting is present but has no entries (an empty value, or only separators), no typed address is allowed, and a warning is logged at startup.
  - A JSON `null` counts as not set.
  - When the setting is given both as an array and as one value, the single value wins.
- `Formulate:Email:Headers` from Formulate 3 is not supported, because Umbraco's email sender cannot add headers. A startup warning names the setting when it is present. To add headers, handle Umbraco's `SendEmailNotification` for these emails and send them yourself.
- Designed Email views are Razor views in your site. The handler's view paths are saved on the handler. Sample views ship in the package at `~/Views/Formulate/Email/Sample (HTML).cshtml`, `Sample (Text).cshtml` and `Sample (Subject).cshtml`. To change one, copy it to your site and set the handler's path to the copy. A view of your own at a sample's path replaces the sample. The view's model lists every recipient in `RecipientEmails`, Bcc addresses included, so a view should not print them: the built-in samples do not.

### Send Data

Send Data sends the submitted values to a URL. Formulate 3's formats are all there: query string, form body, JSON and HubSpot JSON.

- It sends only mapped fields, one value per field. Several values of one field are joined with `, `. A mapping with no name uses the field's alias, then its name.
- The JSON format sends a plain object by default. Set `Formulate:SendData:JsonMode` to `WrappedArray` for Formulate 3's `[ {...} ]`. It does not change HubSpot JSON.
- Values are sent as posted, except Date values, which are written as `MMMM dd, yyyy` in the submission's culture. Uploaded files are not sent.
- Failures are logged. They never fail the visitor's submission.
- The handler uses the named HTTP client `Formulate.SendData` (30 second timeout). It never keeps cookies between visitors, never follows redirects, and reads at most 1 MiB of the reply. A 3xx reply is logged at Information. Logs never include a URL's query or user information. If you configure this client's message handler yourself, keep `AllowAutoRedirect = false` and `UseCookies = false`.
- A query string URL carries the visitor's values. Application performance monitoring and tracing tools can record it. Use the form body or JSON formats for private data.
- The HubSpot format sends `pageUri` as an absolute URL. Formulate 3's was usually relative.
- To change or cancel what is sent, handle `SendingDataNotification`. To read the reply, handle `SentDataNotification`. It replaces Formulate 3's result handler. See [Extending](docs/extending.md).

### Store Data

Store Data saves each submission to the `FormulateSubmissions` database table, with the page's URL. Uploaded files go to the uploads folder, outside the web root, with sanitized, length-limited names.

- The submissions API lists, downloads, exports to CSV, and deletes submissions. The CSV is safe to open in Excel, starts with a UTF-8 byte order mark, has no column for fields that store no value (buttons, headers, text constants, reCAPTCHA), and includes fields that have since been removed from the form.
- Formulate 3 kept submissions in a table called `FormulateSubmission` and its files in `App_Data/Formulate/FileStorage/Files`. Formulate 5 leaves them where they are and does not read them.

To read the submissions in the back office, open the form in the Formulate section and choose its Submissions tab. The view lists the submissions Store Data kept for the form, newest first, 50 to a page. Only a form with an enabled Store Data handler keeps what visitors send. Each row shows when the submission was sent (Created), the page it was sent from (Page), the values of the form's first four fields that store a value, and the names of its files (Files). Click a row, or its date, to open the submission in a sidebar with all of its values. Each file shows there as a button with its name: choose it to download the file. Export to CSV downloads all of the form's submissions. To delete a submission and its files, choose the trash can at the end of its row, then Delete.

![The Submissions tab of the Contact Us form, with four submissions and the Export to CSV button](assets/images/v5/submissions.png?raw=true "The Submissions view")

### Fields that need a note

- **reCAPTCHA** (v2) needs `Formulate:Recaptcha:SiteKey` and `Formulate:Recaptcha:SecretKey`. The server checks the answer with Google only after every other field is valid. Without keys, or when Google cannot be reached, the submission is refused with a message. The answer is never stored, emailed or sent, unless you map it in Send Data. The visitor messages for reCAPTCHA and Date are in English and cannot be changed yet.
  - Google's check goes through the named HTTP client `Formulate.Recaptcha` (10 second timeout). To use a proxy, configure that client with `AddHttpClient("Formulate.Recaptcha")`. Keep `AllowAutoRedirect = false` and `UseCookies = false` on its handler: the secret key must not follow a redirect, and the handler is shared between visitors.
  - The renderer loads Google's script. If your page already loads it, the script can be added twice.
- **Checkbox**: Mandatory means it must be ticked. A lone checkbox is pre-ticked only for a value that means yes.
- **Date**: `yyyy-MM-dd`. Emails and Send Data write `MMMM dd, yyyy` in the submission's culture.
- **Extended Radio Button List** uses Pair List data values (a value and a description).

### Limits to know about

- **Several servers.** Formulate serializes back office writes within one process. When the back office is served from more than one server (load balancing), edit forms on one server. The JSON files must be shared or deployed to all servers, and a changed file is picked up by each server's cache the next time it checks the file's modified time.
- **Regular expressions** run in .NET on the server and in JavaScript in the browser. They can disagree on a few characters: .NET's ECMAScript `\s` is narrower and does not match no-break space or U+2028 and U+2029. An invalid pattern, or one that takes longer than one second to run, is logged as a warning on each submission and the value passes.
- **Messages.** The visitor messages of the reCAPTCHA and Date fields are fixed English text for now.
- **Layouts need a template.** A site with no template extension installed cannot create layouts or render forms. The Plain JavaScript template comes with the main package.

## Extending Formulate

You can add your own field types, handlers, validations, data values, layouts and templates in C#, react to notifications, and change how the browser renders forms. See [Extending Formulate](docs/extending.md).

## Upgrading from Formulate 3

Formulate 5 loads Formulate 3's forms, validations, data values and folders, and keeps its kind ids. It does not pick up Formulate 3's layouts, so you add a layout to each form. There is no automatic migration. See [Upgrading from Formulate 3](docs/upgrading-from-v3.md) and the [changelog](CHANGELOG.md).

The old Formulate packages on NuGet (`Formulate`, `Formulate.Binaries` and `Formulate.Deploy`) were published from a NuGet account this project does not control, so they cannot be changed from here. They will keep saying they are current. Formulate 5 is published as `Umbraco.Community.Formulate`. Formulate Pro, which was a separate package, is now part of Formulate (the Designed Email handler and the Basic theme), so `Formulate.Pro` is no longer needed.

## Building from source

You need:

- the .NET 10 SDK (`global.json` asks for `10.0.100` and accepts any later SDK, including 11, but not previews);
- Node.js 24 and npm, for the two TypeScript clients (the back office and the site renderer);
- the .NET 11 SDK only to build the dev site against Umbraco 19.

Build everything:

```
dotnet build src/Formulate.sln
```

`dotnet build` also runs `npm` for both clients. On a machine without Node, skip that step:

```
dotnet build src/Formulate.sln -p:SkipClientBuild=true
```

Run the dev site (`src/Website`), which uses the libraries directly:

```
dotnet run --project src/Website
```

Build the dev site on another Umbraco version with `-p:UmbracoSiteVersion=18.3.2`. The default is set in `src/Directory.Build.props`. Umbraco 19 needs the .NET 11 SDK.

Unless you give it a mail server, the dev site sends no real email: it writes each email to an `.eml` file in `src/Website/umbraco/Data/Email`. To send through a server instead, such as smtp4dev or Mailpit, set `Umbraco:CMS:Global:Smtp:Host` (with its `Port`, and a `From` that the server accepts) in `src/Website/appsettings.Local.json`, which git ignores. The site's log says at start which way its email goes. The dev site also has somewhere to point a Send Data handler: it answers any request to `/dev/echo/` or below by writing the request to a file in `src/Website/umbraco/Data/Echo` (`DevEcho:Folder`). Use its plain http address for that, such as `http://localhost:5317/dev/echo/test`, so the handler needs no certificate. Both run only in the Development environment.

Create the NuGet packages in `artifacts/packages`:

```
dotnet pack src/Formulate.sln -c Release -o artifacts/packages
```

The projects:

| Folder under `src` | Purpose |
| --- | --- |
| `Formulate` | The meta package. No code. |
| `Formulate.Core` | The model and the submission pipeline. |
| `Formulate.Web` | Storage of forms as JSON, the view component and the submission endpoint. |
| `Formulate.BackOffice` | The back office API and the back office client (`Client`, built with Vite). |
| `Formulate.Extensions.PlainJavaScriptTemplate` | The renderer (`Client`, TypeScript) and the Basic theme (Sass). |
| `Formulate.Extensions.SendEmail`, `SendData`, `StoreData` | The handlers. |
| `Formulate.CompatibilityCheck` | Checks that the built assemblies only use Umbraco and NPoco members that exist in an Umbraco version, and that each assembly they reference is there at the referenced version or higher. |
| `Formulate.CompatibilityCheck.UmbracoSite` | Gathers the assemblies of one Umbraco version, without Formulate, for the compatibility check. It has no code and is not packaged. |
| `Website` | The dev site. It is not packaged. |
| `*.Tests` | The .NET tests. |

## Running the tests

.NET tests:

```
DOTNET_CLI_TELEMETRY_OPTOUT=1 dotnet test src/Formulate.sln
```

Two Store Data tests run the migration and the CSV export on a real SQL Server. They skip themselves unless `FORMULATE_TEST_SQLSERVER` holds a connection string for a server where they may create databases. Each creates a database of its own and drops it afterwards. CI runs them on SQL Server 2022:

```
FORMULATE_TEST_SQLSERVER='Server=localhost,1433;User Id=sa;Password=...;TrustServerCertificate=True' dotnet test src/Formulate.Extensions.StoreData.Tests --filter "FullyQualifiedName~SqlServerMigrationTests"
```

Client tests and type checks, in each of `src/Formulate.BackOffice/Client` and `src/Formulate.Extensions.PlainJavaScriptTemplate/Client`:

```
npm ci
npm test
npm run typecheck
```

In `src/Formulate.BackOffice/Client`, `npm run typecheck:18` and `npm run typecheck:19` also type-check the back office client against the back office of Umbraco 18.3.2 and 19.0.0-rc2. They install that version in `Client/.typecheck`, which is not committed, and leave the client's own packages alone.

Browser tests (Playwright, against the dev site on new empty databases), in `tests/e2e`:

```
npm ci
npm run install-browser
npm test
```

A run builds the dev site once. Then each Playwright worker starts a site of its own from that build, on a new empty database, and runs its share of the tests on it, so the workers run at the same time without sharing a site. A run has one worker for each of the machine's processors but one, up to four, and no more than one for each 2.5 GB of memory. Pass `--workers` (as in `npm test -- --workers=2`) to choose.

Each worker's site runs over HTTPS, the first on `https://localhost:44331` and each other one on the next port up, so trust the .NET development certificate first with `dotnet dev-certs https --trust`. Each also listens on plain http on its port plus 1000 (`http://localhost:45331` for the first), where the tests' Send Data handlers send to its echo. Each site keeps its database, its log, its emails, the echoed requests and uploaded files in a folder of its own, in the run's folder, where the tests read them.

A run stops after three failures, since a site that stops answering would fail every later test slowly. Pass `--max-failures=0` (as in `npm test -- --max-failures=0`) to run every test anyway.

Set `UMBRACO_SITE_VERSION` (for example `18.3.2`) to run them on another Umbraco version, `FORMULATE_E2E_PORT` to start from another port, and `DOTNET_EXE` to point at a different `dotnet` (Umbraco 19 needs the .NET 11 SDK). Two runs at once need ports at least as far apart as the first run has workers, such as 44331 and 44341.

`npm run test:packages` runs them on the packed packages, the way a site installs Formulate, instead of the source projects. It packs Formulate into `artifacts/packages` with a version of its own, such as `5.0.0-local.g1a2b3c4` (with the time added when there are uncommitted changes), because NuGet never looks again at a version it has already extracted. Then it runs the tests on the dev site built from those packages with `-p:FormulateFromPackages=true`. A test reads the site's log to check that the site loaded that version. `npm run pack:local` only packs, and prints how to run the tests or the dev site on the pack. A release version such as `5.0.0` is refused, since an old pack with that version could stand in for the new one.

This mode keeps the packages it restores in `src/Website/obj/FormulatePackages`, not in NuGet's own folder. That folder grows by about 0.7 GB for each Umbraco version you run the tests on. You can delete it at any time; the next run downloads what it needs again.

The compatibility check runs in CI on Umbraco 17.8.2, 18.0.0, 18.3.2 and 19.0.0-rc2. It reads the built Formulate assemblies and confirms that every Umbraco and NPoco member they use exists in that version, and that every assembly they reference, apart from .NET's own, is there at the referenced version or higher. .NET does not load a lower version of an assembly than the one code was built against, which is why the libraries are built against Umbraco 17.7.2. Code compiled against 17 must not use members that Umbraco 18 moved from `IPublishedContent` to `IPublishedElement`, such as `Id` and `Name`. The source compiles against both 17 and 18, but an assembly built against 17 throws `MissingMethodException` on 18 when it runs the call. Use `Key` or an extension method instead. To run the check on one version (Umbraco 19 needs the .NET 11 SDK):

```
dotnet build src/Formulate/Formulate.csproj -c Release -o artifacts/compat/formulate
dotnet build src/Formulate.CompatibilityCheck.UmbracoSite -c Release -p:UmbracoSiteVersion=18.0.0 -o artifacts/compat/umbraco-18.0.0
dotnet run --project src/Formulate.CompatibilityCheck -c Release -- artifacts/compat/umbraco-18.0.0 artifacts/compat/formulate/Formulate*.dll
```

Check against a folder that holds that Umbraco alone, as above. The dev site's `bin` also holds what Formulate's own packages bring, which can hide an assembly that Umbraco ships at a lower version.

CI also compiles the libraries against Umbraco 18.3.2 and 19.0.0-rc2. There, as in every build, using an `[Obsolete]` member is an error, so an API that Umbraco deprecates shows up before a later version removes it. To run the same checks (the second needs the .NET 11 SDK):

```
dotnet build src/Formulate/Formulate.csproj -c Release '-p:UmbracoCompileRange=[18.3.2]' -p:SkipClientBuild=true
dotnet build src/Formulate/Formulate.csproj -c Release '-p:UmbracoCompileRange=[19.0.0-rc2]' -p:TargetFramework=net11.0 -p:SkipClientBuild=true
```

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs the build and the .NET tests on Linux and Windows, the client tests, the SQL Server tests, the compatibility and compile checks, and the browser tests on the packed packages, on every pull request and on every push to `v5/main`. A release runs all of it again on the tagged commit, with the release's version, and publishes the packages those browser tests ran on, and nothing if any check fails (see [Publishing Formulate](docs/publishing.md)). CI also tests the script that writes a release's notes from `CHANGELOG.md`: `node --test .github/scripts/release-notes.test.mjs`.

## Contributing

Issues and pull requests are welcome at [github.com/Nicholas-Westby/formulate](https://github.com/Nicholas-Westby/formulate). Work from the `v5/main` branch. Run the .NET tests and the client tests before you open a pull request. Commit messages follow Conventional Commits (`feat(sendemail): ...`, `fix(web): ...`).

## Maintainers

To publish a release, see [Publishing Formulate](docs/publishing.md).

## About this project

Formulate's authors include Nicholas Westby, Jamie Pollock and Josef Kohout. It is maintained at [github.com/Nicholas-Westby/formulate](https://github.com/Nicholas-Westby/formulate). Its default branch is `v5/main`. The website is the `gh-pages` branch of that repository.

Thanks to the creators of these Umbraco packages, which were good points of reference while building Formulate:

- [Archetype](https://github.com/imulus/Archetype)
- [Umbraco Bookshelf](https://github.com/kgiszewski/UmbracoBookshelf)
- [Form Editor](https://github.com/kjac/FormEditor)
- [Merchello](https://github.com/Merchello/Merchello)

Formulate is released under the [MIT license](LICENSE).
