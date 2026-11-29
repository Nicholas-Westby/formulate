---
layout: page
title: Formulate Basic Theme
---

# Basic Theme

The basic theme used to be part of Formulate Pro. Formulate Pro is now part of Formulate, so the theme is in the main package, for free.

It's optional CSS that styles your forms, so you don't have to.

By default, Formulate forms have no styles:

![A Formulate form with no styles](/images/v5/form-no-theme.png)

With the basic theme, they look like this:

![The same form with the basic theme turned on](/images/v5/form-basic-theme.png)

# Turning It On

Add this to `appsettings.json`:

```json
{
  "Formulate": {
    "PlainJavaScript": {
      "Theme": "basic"
    }
  }
}
```

Restart your website. Forms now have the basic theme.

If you'd rather write your own CSS, leave the setting out. The class names (BEM, such as `formulate__...`) are the same as in Formulate 3. See [Styles](/plain-javascript/styles) for tips.

# Formulate 3

In Formulate 3, the basic theme came with the separate Formulate Pro package. You added a link to `/App_Plugins/Formulate.Pro/Themes/Basic/basic.css` and could copy its Sass files. In Formulate 5, you turn the theme on with the setting above, and you can still build your own copy from its Sass source. See "Change the look" in [the plain JavaScript theme docs](https://github.com/Nicholas-Westby/formulate/blob/v5/main/docs/plain-javascript-theme.md#change-the-look).
