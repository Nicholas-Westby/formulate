// Writes the notes of a GitHub release from its version's section of CHANGELOG.md (.github/workflows/release.yml).
//
//   node .github/scripts/release-notes.mjs <version> <tag> <owner/repository>
//
// Prints the notes, or explains on standard error and exits with 1, so the release stops before anything is
// published, when CHANGELOG.md has no section for the version, when a release's section still says
// "Not released yet.", or when the section has no notes. A prerelease (such as 5.1.0-rc.1) takes its own section,
// or else its version's (5.1.0), whose "Not released yet." line it leaves out. The "Released <date>." line is left
// out too, since the release page shows its date. Relative links become links to the tagged files on GitHub (images
// to the files themselves, so they show), since a release's notes are not shown beside the repository's files.
// Code is left as it is.
import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const NOT_RELEASED = 'Not released yet.';

// The lines that say a version is not out yet, and when it came out, such as "Released 2026-11-26.". Each is found
// with or without its full stop, in any letter case.
const NOT_RELEASED_LINE = /^not released yet\.?$/i;
const RELEASED_LINE = /^released \d{4}-\d{2}-\d{2}\.?$/i;

/**
 * Returns the release notes for a version.
 * @param {string} changelog The text of CHANGELOG.md.
 * @param {{ version: string, tag: string, repository: string }} options The version (such as 5.1.0), its git tag
 *   (v5.1.0) and the GitHub repository ("owner/name") the notes link to.
 * @returns {string} The notes, in Markdown.
 */
export function releaseNotes(changelog, { version, tag, repository }) {
	if (!/^[^/\s]+\/[^/\s]+$/.test(repository ?? '')) {
		throw new Error(`The repository must be given as owner/name, not "${repository}".`);
	}

	const prerelease = version.includes('-');
	const candidates = prerelease ? [version, version.split('-')[0]] : [version];
	const lines = changelog.replace(/\r\n/g, '\n').split('\n');
	const found = candidates.map((x) => ({ heading: `## ${x}`, start: lines.indexOf(`## ${x}`) })).find((x) => x.start >= 0);

	if (!found) {
		throw new Error(`CHANGELOG.md has no "## ${version}" section. Add the notes for ${version} before tagging it.`);
	}

	// The section ends at the next "## " heading, which a line in a code block is not.
	let end = lines.length;
	for (let index = found.start + 1, inCode = false; index < lines.length; index++) {
		if (isFence(lines[index])) {
			inCode = !inCode;
		} else if (!inCode && lines[index].startsWith('## ')) {
			end = index;
			break;
		}
	}

	let section = lines.slice(found.start + 1, end);

	if (section.some((x) => NOT_RELEASED_LINE.test(x.trim()))) {
		if (!prerelease) {
			throw new Error(
				`CHANGELOG.md's "${found.heading}" section still says "${NOT_RELEASED}" Replace that line with the release date, ` +
					`such as "Released ${new Date().toISOString().slice(0, 10)}.", before tagging ${version}.`,
			);
		}

		section = section.filter((x) => !NOT_RELEASED_LINE.test(x.trim()));
	}

	// The release page shows its own date.
	section = section.filter((x) => !RELEASED_LINE.test(x.trim()));

	const bases = {
		blob: `https://github.com/${repository}/blob/${tag}/`,
		raw: `https://github.com/${repository}/raw/${tag}/`,
	};
	let inCode = false;
	const notes = section
		.map((line) => {
			if (isFence(line)) {
				inCode = !inCode;
				return line;
			}

			return inCode ? line : absoluteLinks(line, bases);
		})
		.join('\n')
		.trim();

	if (!notes) {
		throw new Error(`CHANGELOG.md's "${found.heading}" section has no notes. Add them before tagging ${version}.`);
	}

	return `${notes}\n`;
}

/** Whether a line opens or closes a fenced code block. */
function isFence(line) {
	return /^\s*(```|~~~)/.test(line);
}

/**
 * Makes the relative links of a Markdown line absolute, outside its code spans: inline links and images, with or
 * without a title or angle brackets, and reference definitions. Footnotes ([^1]: ...) are not links.
 */
function absoluteLinks(line, bases) {
	return line
		.split(/(`+[^`]*`+)/)
		.map((part, index) =>
			index % 2 === 1
				? part
				: part
						.replace(/\]\((<[^>]*>|[^)\s]+)/g, (_, target) => `](${absoluteTarget(target, bases)}`)
						.replace(/^(\s*\[(?!\^)[^\]]+\]:\s*)(<[^>]*>|\S+)/, (_, label, target) => `${label}${absoluteTarget(target, bases)}`),
		)
		.join('');
}

/** Makes one link target absolute, keeping its angle brackets. */
function absoluteTarget(target, bases) {
	const bracketed = target.startsWith('<') && target.endsWith('>');
	const url = bracketed ? target.slice(1, -1) : target;
	const absolute = absoluteUrl(url, bases);

	return bracketed ? `<${absolute}>` : absolute;
}

function absoluteUrl(url, { blob, raw }) {
	if (/^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith('//')) {
		return url;
	}

	if (url.startsWith('#')) {
		return `${blob}CHANGELOG.md${url}`;
	}

	// An image links to the file itself, since a blob link is a page, which an image cannot show.
	const path = url.replace(/^(\.\/|\/)/, '');
	return (/\.(png|jpe?g|gif|svg|webp|avif)([?#]|$)/i.test(path) ? raw : blob) + path;
}

/** Whether this file was run with node (also through a symbolic link), not imported. */
function isMain() {
	try {
		return Boolean(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
	} catch {
		return false;
	}
}

if (isMain()) {
	const [version, tag, repository] = process.argv.slice(2);

	if (!version || !tag) {
		console.error('Usage: node .github/scripts/release-notes.mjs <version> <tag> <owner/repository>');
		process.exit(1);
	}

	try {
		const changelog = readFileSync(new URL('../../CHANGELOG.md', import.meta.url), 'utf8');
		process.stdout.write(releaseNotes(changelog, { version, tag, repository }));
	} catch (error) {
		console.error(error instanceof Error ? error.message : error);
		process.exit(1);
	}
}
