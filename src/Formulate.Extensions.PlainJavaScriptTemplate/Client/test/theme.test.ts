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
      /\.formulate__validation-summary__error\s*\{[^}]*color: #f00;[^}]*margin-top: 5px;[^}]*font-weight: bold;/,
    );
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
