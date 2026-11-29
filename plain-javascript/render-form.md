---
layout: page
title: Rendering a Form Using Formulate's Plain JavaScript Renderer
---

# Rendering a Form in Formulate 5

Formulate 5 renders forms with plain JavaScript. There is no AngularJS template.

Once you've installed Formulate and created a form, there are five steps to show it on a page.

1. Create a data type that uses the "Formulate Form Layout Picker" property editor (alias `Formulate.FormLayoutPicker`).
2. Add a property that uses this data type (for example, with the alias `form`) to a document type.
3. On a content node, pick a form layout.
4. Render it in your Razor template:

   ```cshtml
   @await Component.InvokeAsync("FormulateForm", Model.Value<Formulate.Core.FormLayout>("form"))
   ```

   If you use Models Builder, this works too:

   ```cshtml
   @await Component.InvokeAsync("FormulateForm", Model.Form)
   ```

   The component shows nothing, and writes nothing to the log, when no form is picked, when the picked layout was deleted or does not belong to a form, or when the form was deleted or has no fields. When the layout has no template, or its template isn't installed, it shows nothing and logs a warning.

5. The form renderer is added to the page automatically, once per page, even when the page has several forms. It is a set of small JavaScript modules: the page preloads them and loads `formulate.min.js` with `<script type="module">`. To add it yourself instead, turn this off in `appsettings.json`:

   ```json
   {
     "Formulate": {
       "PlainJavaScript": {
         "IncludeScript": false
       }
     }
   }
   ```

   Then see [Loading the Renderer Yourself](/plain-javascript/custom-field-renderers#loading-the-renderer-yourself).

Forms have no styles unless you turn on the [basic theme](/pro/basic-theme), with `"Theme": "basic"` under `Formulate:PlainJavaScript` in `appsettings.json`. The settings are listed in the [README on GitHub](https://github.com/Nicholas-Westby/formulate/blob/v5/main/README.md#settings).

![The Form Layout Picker on a content node, with a form layout selected](/images/v5/layout-picker-content-node.png)

The front-end classes (BEM names such as `formulate__...`), the JavaScript events and the custom field type hooks (`window["formulate-plain-js-fields"]`) are the same as in Formulate 3. Existing styles and custom field types keep working.

To add a field type of your own, or to change how a built-in field renders, see [Custom Field Renderers](/plain-javascript/custom-field-renderers). A renderer can build on a built-in one, so a phone field takes a few lines.

# Handling Events

Formulate shows validation messages itself, but it doesn't show a message when a form is sent, or when sending fails. Your page does that by listening for the events Formulate dispatches. Formulate dispatches them on the form, and they bubble up to the `.formulate-wrapper` element that the form view writes around each form, so you don't add one yourself. Just render the form and add your script:

```html
@await Component.InvokeAsync("FormulateForm", Model.Form)

<script src="/scripts/custom-formulate-script.js" defer></script>
```

Here is `custom-formulate-script.js`. It replaces the form with a message once the form is sent, and shows a message below the form when sending fails:

```js
// Shows visitors whether their form was sent. Formulate dispatches its
// events on the form, and they bubble up to the form's wrapper element.
document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".formulate-wrapper").forEach((wrapper) => {
    let failureMessage = null;
    let hadValidationErrors = false;

    // Removes the message about a failed attempt, if there is one.
    const removeFailureMessage = () => {
      if (failureMessage) {
        failureMessage.remove();
        failureMessage = null;
      }
    };

    // Each attempt starts without the last one's failure message.
    wrapper.addEventListener("formulate: submit: started", () => {
      removeFailureMessage();
    });

    // On success, replace the form with a message. You can do what you
    // like here (e.g., show a hidden element).
    wrapper.addEventListener("formulate form: submit: success", (e) => {
      e.target.replaceWith("Form submitted!");
    });

    // Formulate shows the validation errors. Only note that they came.
    wrapper.addEventListener("formulate: submit: validation errors", () => {
      hadValidationErrors = true;
    });

    // The failure event fires when the form could not be sent. It also
    // fires when the server finds errors in the form, and then the
    // validation errors event follows at once. So wait a moment, and
    // only show a message if no validation errors followed.
    wrapper.addEventListener("formulate form: submit: failure", () => {
      hadValidationErrors = false;
      setTimeout(() => {
        if (hadValidationErrors) {
          return;
        }
        removeFailureMessage();
        failureMessage = document.createElement("p");
        failureMessage.setAttribute("role", "alert");
        failureMessage.textContent =
          "Sorry, the form could not be sent. Please try again.";
        wrapper.appendChild(failureMessage);
      }, 0);
    });
  });
});
```

Formulate shows each validation message below its field, and in a summary at the end of the form. To show the messages your own way instead, call `e.preventDefault()` in a listener for `formulate: submit: validation errors`. Formulate then leaves out the summary, and `e.detail.messages` lists the messages.

Next up, you'll want to style the form: [Styles](/plain-javascript/styles), or turn on the optional [basic theme](/pro/basic-theme).

# Formulate 3

The Formulate 3 version of this page used `@Html.Action("Render", "FormulateRendering", ...)` and a script tag for `/App_Plugins/formulate/responsive.plain-javascript.min.js`. For Umbraco 7, see [github.com/.../plain-javascript/render-form.md](https://github.com/Nicholas-Westby/formulate/blob/a0b705a71a6a9034e1041d7c8d08ee4a748a6359/plain-javascript/render-form.md). The AngularJS page, [Render AngularJS Form](/angularjs/render-form), applies to Formulate 3 only.
