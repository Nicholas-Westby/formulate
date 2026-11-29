import { describe, expect, it } from 'vitest';
import { SERVER_CONSTANTS } from '../test/server-constants.js';
import en from './en.js';

/**
 * Text that the markdown of a property's description (Umbraco's UFM) does not show as written: an email
 * address or a URL becomes a link, and anything in angle brackets is taken for a link or HTML and loses its
 * brackets. In backticks (code), it shows as written.
 */
const NOT_AS_WRITTEN = /<[^>]*>|[\w.+-]+@[\w-]+\.[\w.-]+|https?:\/\/\S+/g;

describe('Formulate English terms', () => {
	it('show the examples in descriptions as written, in code', () => {
		const descriptions = Object.entries(en.formulate)
			.filter(([key]) => key.endsWith('Description'))
			.map(([key, term]) => [key, typeof term === 'function' ? (term as (path: string) => string)('~/Views/Example.cshtml') : term]);
		const notAsWritten = descriptions
			.map(([key, text]) => [key, text.replace(/`[^`]*`/g, '').match(NOT_AS_WRITTEN)])
			.filter(([, found]) => found !== null);

		expect(descriptions.length).toBeGreaterThan(30);
		expect(notAsWritten).toStrictEqual([]);
	});

	it('say that the placeholders in a validation message are replaced with the field values, in code', () => {
		for (const description of [en.formulate.mandatoryMessageDescription, en.formulate.regexMessageDescription]) {
			expect(description).toContain(
				"`{label}`, `{name}` and `{alias}` in the message are replaced with the field's label, name and alias.",
			);
		}
	});

	it('say that a regular expression tests an empty value too, with example patterns that do what they say', () => {
		// The renderer and the server test an empty value as "" (RegexValidator and RegexValidation), as Formulate 3 did.
		const description = en.formulate.regularExpressionDescription;
		const patterns = [...description.matchAll(/`([^`]+)`/g)].map((match) => match[1]!);

		expect(description).toContain('An empty value is tested too, so a pattern for an optional field must also match an empty value');
		// The zip code pattern takes five digits and refuses an empty value; the one for an optional field takes both.
		expect(patterns.map((pattern) => ['12345', '1234', ''].map((value) => new RegExp(pattern).test(value)))).toStrictEqual([
			[true, false, false],
			[true, false, true],
		]);
	});

	it("say that the whitelist limits the recipient fields' addresses, by the name the server reads it by", () => {
		// EmailRecipientResolver sends to an address from these fields only when Formulate:Email:Whitelist allows it.
		const setting = `${SERVER_CONSTANTS.emailSettings.SectionName}:Whitelist`;

		expect(setting).toBe('Formulate:Email:Whitelist');
		expect(en.formulate.recipientFieldsDescription).toContain(`\`${setting}\``);
	});

	it('name the settings that hold the reCAPTCHA keys by the names the server reads them by', () => {
		// FormulateRecaptchaOptions binds the Formulate:Recaptcha section, and a reCAPTCHA field reads its SiteKey and
		// SecretKey (RecaptchaFieldDefinition).
		const {
			constants: { SectionName },
			properties,
		} = SERVER_CONSTANTS.recaptchaOptions;

		expect([SectionName, properties]).toStrictEqual(['Formulate:Recaptcha', ['SiteKey', 'SecretKey']]);
		for (const property of properties) {
			expect(en.formulate.recaptchaKeysDescription).toContain(`\`${SectionName}:${property}\``);
		}
	});
});
