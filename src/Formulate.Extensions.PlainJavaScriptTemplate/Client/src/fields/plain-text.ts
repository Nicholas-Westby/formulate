import type { FieldRendererRegistration, FieldValidatorMap, FormulateField } from "../types.js";
import { FieldRendererBase } from "../utils/field.js";

/**
 * The class of a field whose input is a text box, so that a theme can style it
 * as it does a text field's, whatever the field's type. The Basic theme does.
 */
const textInputClass = "formulate__field--text-input";

/** The input types that make a text box (a date, for example, does not). */
const textInputTypes = new Set(["text", "tel", "email", "url", "search", "password", "number"]);

/**
 * Renders a text field. The base class posts and checks its value. A subclass
 * can change the input's type and keep everything else, as RenderDate does:
 *
 *     class RenderPhone extends RenderText { static inputType = "tel"; }
 *
 * When the type makes a text box (text, tel, email, url, search, password or
 * number), the field also gets the class formulate__field--text-input, so the
 * Basic theme styles a phone field as it does a text field.
 */
export class RenderText extends FieldRendererBase<HTMLInputElement> {
  /** The input's type attribute, such as "text", "tel", "email", "url" or "date". */
  static inputType = "text";

  constructor(fieldData: FormulateField, fieldValidators: FieldValidatorMap, cssClasses: string[]) {
    super(fieldData, fieldValidators);
    const { inputType } = this.constructor as typeof RenderText;
    const isTextInput = typeof inputType === "string" && textInputTypes.has(inputType.toLowerCase());
    this.initializeField({ type: inputType, cssClasses: isTextInput ? [...cssClasses, textInputClass] : cssClasses });
  }
}

export default { key: "text", renderer: RenderText } satisfies FieldRendererRegistration;
