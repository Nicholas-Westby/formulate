// @vitest-environment node
import * as sass from "sass";
import { describe, expect, it } from "vitest";

// Compiles the theme the way a site would: a Sass file that uses its entry point.
// The url makes the relative path resolve against the Client folder.
const base = new URL("../theme-check.scss", import.meta.url);

function compile(configuration = "") {
  const warnings: string[] = [];
  const logger: sass.Logger = { warn: (message) => warnings.push(message) };
  const { css } = sass.compileString(`@use "themes/basic/app"${configuration};`, {
    url: base,
    logger,
  });
  return { css, warnings };
}

/** The selectors of a rule's selector list, split at the commas that are not inside parentheses (as in :is()). */
function splitSelectors(text: string): string[] {
  const selectors: string[] = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < text.length; index++) {
    const character = text[index];
    if (character === "(") {
      depth++;
    } else if (character === ")") {
      depth--;
    } else if (character === "," && depth === 0) {
      selectors.push(text.slice(start, index));
      start = index + 1;
    }
  }
  selectors.push(text.slice(start));
  return selectors.map((x) => x.replace(/\s+/g, " ").trim()).filter((x) => x !== "");
}

/** The compiled CSS's rules (those inside @media too), each with its selectors and its declarations. */
function rulesOf(css: string): Array<{ selectors: string[]; declarations: string }> {
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((match) => ({
    selectors: splitSelectors(match[1]),
    declarations: match[2].trim(),
  }));
}

/** The contrast ratio of two colors written as #rgb or #rrggbb, as WCAG works it out (from 1:1 to 21:1). */
function contrast(first: string, second: string): number {
  const luminance = (color: string) => {
    const hex = color.length === 4 ? [...color.slice(1)].map((x) => x + x).join("") : color.slice(1);
    const [red, green, blue] = [0, 2, 4].map((index) => {
      const channel = parseInt(hex.slice(index, index + 2), 16) / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

/** The text boxes that the theme styles in a field with the class formulate__field--text-input, by default. */
const textInputs = "input:is([type=text], [type=tel], [type=email], [type=url], [type=search], [type=password], [type=number])";

describe("the Basic theme", () => {
  const { css, warnings } = compile();

  it("compiles without any Sass warnings or deprecations", () => {
    expect(warnings).toEqual([]);
  });

  it("never lets a display rule show an element the renderer hid", () => {
    expect(css).toMatch(
      /\.formulate-wrapper \[hidden\],\s*\.formulate__form \[hidden\]\s*\{\s*display: none !important;/,
    );
  });

  it("styles the main parts of a form", () => {
    for (const selector of [
      ".formulate__form",
      ".formulate__row",
      ".formulate__cell--6-columns",
      ".formulate__field--text input[type=text]",
      ".formulate__field--button button",
      ".formulate__step--active.formulate__step--animating",
      ".formulate__inline-validation-summary__error",
      ".formulate__form-alert__message",
    ]) {
      expect(css, selector).toContain(selector);
    }
    expect(css).toContain("calc(50% - 10px)");
  });

  it("shows the validation summary at the end of the form like the messages below each field", () => {
    expect(css).toMatch(/\.formulate__validation-summary\s*\{[^}]*list-style: none;[^}]*padding: 0;/);
    expect(css).toMatch(
      /\.formulate__validation-summary__error\s*\{[^}]*color: #c00;[^}]*margin-top: 5px;[^}]*font-weight: bold;/,
    );
  });

  it("writes error messages in a color with enough contrast on white and on a focused field's grey (WCAG AA)", () => {
    // AA asks for 4.5:1 for text of a normal size. The messages are on the page (white here), and a text box's label
    // turns the error color inside its box, which is grey while it has focus.
    const colors = new Set(
      rulesOf(css)
        .filter((x) => x.selectors.some((selector) => /validation-summary__error|form-alert__message/.test(selector)))
        .map((x) => /(?:^|;|\s)color: (#[0-9a-f]{3,6});/.exec(x.declarations)?.[1]),
    );
    expect([...colors]).toEqual(["#c00"]);
    expect(contrast("#c00", "#fff")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#c00", "#eee")).toBeGreaterThanOrEqual(4.5);
    // The old red did not pass.
    expect(contrast("#f00", "#fff")).toBeLessThan(4.5);

    const custom = compile(" with ($formulate-color--error: #f00)");
    expect(custom.warnings).toEqual([]);
    expect(custom.css).toMatch(/\.formulate__validation-summary__error\s*\{[^}]*color: #f00;/);
  });

  it("styles a text box in a field marked formulate__field--text-input with every rule a Text field's has", () => {
    // Such as a custom phone field's (a RenderText with the input type "tel"): its box, its label that acts as a
    // placeholder, its focus and its error color, and the width and height every text input has.
    const pairs = [
      [".formulate__field--text input[type=text]", `.formulate__field--text-input ${textInputs}`],
      [
        ".formulate__field--validation-error.formulate__field--text input[type=text]",
        `.formulate__field--validation-error.formulate__field--text-input ${textInputs}`,
      ],
      [".formulate__field input[type=text]", `.formulate__field--text-input ${textInputs}`],
    ];
    const rules = rulesOf(css);
    let checked = 0;
    for (const rule of rules) {
      for (const selector of rule.selectors) {
        for (const [textField, textBox] of pairs) {
          if (selector.startsWith(textField)) {
            expect(rule.selectors, selector).toContain(textBox + selector.slice(textField.length));
            checked++;
          }
        }
      }
    }
    expect(checked, "the Text field's rules: box, placeholder, label, focus, error, width and height").toBeGreaterThan(10);
    expect(rules.find((x) => x.selectors.includes(`.formulate__field--text-input ${textInputs} + label`))?.declarations).toContain(
      "position: absolute;",
    );
  });

  it("leaves a date input to the Date field's own rules", () => {
    const textBoxSelectors = rulesOf(css)
      .flatMap((x) => x.selectors)
      .filter((x) => x.includes("formulate__field--text-input"));
    expect(textBoxSelectors.length).toBeGreaterThan(0);
    for (const selector of textBoxSelectors) {
      expect(selector).not.toContain("date");
    }
    expect(css).toMatch(/\.formulate__field--date\s*\{[^}]*flex-direction: column;/);
  });

  it("lets a site choose which input types count as text boxes", () => {
    const custom = compile(' with ($formulate-text-input-types: ("tel", "email"))');
    expect(custom.warnings).toEqual([]);
    expect(custom.css).toContain(".formulate__field--text-input input:is([type=tel], [type=email]) + label");
    expect(custom.css).not.toContain("[type=url]");
    // The Text field's own rules stay.
    expect(custom.css).toContain(".formulate__field--text input[type=text] + label");

    // With no types, no other field's input is a text box.
    const none = compile(" with ($formulate-text-input-types: ())");
    expect(none.warnings).toEqual([]);
    expect(none.css).not.toContain("input:is(");
    expect(none.css).toContain(".formulate__field--text input[type=text] + label");
  });

  it("gives text boxes, text areas and drop downs the page's font, and leaves buttons their own", () => {
    // A browser's own font for a text area is monospace.
    // The rules that give a font to something in a field (".formulate__field input", or ":where(.formulate__field) ...").
    const fieldFonts = (output: string) =>
      rulesOf(output)
        .filter((x) => /font-family:/.test(x.declarations))
        .filter((x) => x.selectors.some((selector) => /\.formulate__field[ )]/.test(selector)));
    expect(fieldFonts(css)).toEqual([
      {
        selectors: [":where(.formulate__field) :where(input, textarea, select)"],
        declarations: "font-family: inherit;",
      },
    ]);
    expect(rulesOf(css).find((x) => x.selectors.includes(".formulate__field--button button"))?.declarations).toContain(
      "font-family: Arial, sans-serif;",
    );

    const custom = compile(" with ($formulate-font-family--field: (Georgia, serif))");
    expect(custom.warnings).toEqual([]);
    expect(fieldFonts(custom.css)[0]?.declarations).toBe("font-family: Georgia, serif;");
  });

  it("gives the field font rule no specificity, so any font rule of the site's own wins over it", () => {
    // Every part of the selector is in :where(), which counts for nothing. The rule still beats the browser's own
    // styles, which come before every site's (and theme's) styles whatever their specificity.
    const rule = rulesOf(css).find((x) => x.declarations === "font-family: inherit;");
    expect(rule?.selectors).toHaveLength(1);
    expect(rule?.selectors[0]).toMatch(/^(:where\([^()]*\)\s*)+$/);
  });

  it("leaves the fields' fonts to the browser and the site when the field font is false", () => {
    const off = compile(" with ($formulate-font-family--field: false)");
    expect(off.warnings).toEqual([]);
    expect(off.css).not.toMatch(/font-family: (inherit|false)/);
    expect(off.css).not.toContain(":where(.formulate__field)");
    // The buttons keep their font.
    expect(rulesOf(off.css).find((x) => x.selectors.includes(".formulate__field--button button"))?.declarations).toContain(
      "font-family: Arial, sans-serif;",
    );
  });

  it("lays the items of a horizontal radio button list out in a row that wraps, and a vertical list's one to a line", () => {
    for (const field of ["radio-list", "extended-radio-list"]) {
      expect(css).toMatch(
        new RegExp(
          `\\.formulate__field--${field}--horizontal\\s*\\{[^}]*display: flex;[^}]*flex-wrap: wrap;`,
        ),
      );
    }
    expect(css).toMatch(/\.formulate__field--radio-list--vertical label\s*\{\s*display: block;/);
  });

  it("lets a site override a variable when it compiles the theme", () => {
    const custom = compile(" with ($formulate-color--border: #48a)");
    expect(custom.warnings).toEqual([]);
    expect(custom.css).toContain("border: 2px solid #48a;");
  });
});
