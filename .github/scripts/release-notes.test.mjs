// Tests release-notes.mjs, which writes a GitHub release's notes from CHANGELOG.md.
// Run with: node --test .github/scripts/release-notes.test.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { releaseNotes } from './release-notes.mjs';

const repository = 'Owner/formulate';

const changelog = [
	'# Changelog',
	'',
	'All notable changes. Formulate follows [semantic versioning](https://semver.org/).',
	'',
	'## 5.1.0',
	'',
	'Not released yet.',
	'',
	'### Added',
	'',
	'- A thing. See [Extending](docs/extending.md#validations) and the [README](README.md#settings).',
	'',
	'## 5.0.0',
	'',
	'Released 2026-11-26.',
	'',
	'See [Upgrading](docs/upgrading-from-v3.md) and [the top](#changelog). Code: `x[0](y)` stays.',
	'',
	'```',
	'[a](b.md)',
	'```',
	'',
	'### Fixed',
	'',
	'- Something.',
	'',
].join('\n');

test('takes the version section, up to the next version', () => {
	const notes = releaseNotes(changelog, { version: '5.0.0', tag: 'v5.0.0', repository });

	assert.match(notes, /^See \[Upgrading\]/);
	assert.doesNotMatch(notes, /Released 2026-11-26/);
	assert.match(notes, /### Fixed\n\n- Something\.\n$/);
	assert.doesNotMatch(notes, /## 5\.0\.0|5\.1\.0|A thing/);
});

test('points relative links at the tagged files on GitHub', () => {
	const notes = releaseNotes(changelog, { version: '5.0.0', tag: 'v5.0.0', repository });

	assert.match(notes, /\[Upgrading\]\(https:\/\/github\.com\/Owner\/formulate\/blob\/v5\.0\.0\/docs\/upgrading-from-v3\.md\)/);
	assert.match(notes, /\[the top\]\(https:\/\/github\.com\/Owner\/formulate\/blob\/v5\.0\.0\/CHANGELOG\.md#changelog\)/);
});

test('leaves absolute links, inline code and code blocks alone', () => {
	const notes = releaseNotes(changelog, { version: '5.0.0', tag: 'v5.0.0', repository });

	assert.match(notes, /`x\[0\]\(y\)` stays/);
	assert.match(notes, /```\n\[a\]\(b\.md\)\n```/);

	const added = releaseNotes(changelog, { version: '5.1.0-rc.1', tag: 'v5.1.0-rc.1', repository });
	assert.match(added, /\[README\]\(https:\/\/github\.com\/Owner\/formulate\/blob\/v5\.1\.0-rc\.1\/README\.md#settings\)/);
});

test('refuses a release whose section still says it is not released', () => {
	assert.throws(
		() => releaseNotes(changelog, { version: '5.1.0', tag: 'v5.1.0', repository }),
		/5\.1\.0.*Not released yet/s,
	);
});

test('knows the not released and release date lines without their full stops, in any letter case', () => {
	const typed = (notReleased, released) =>
		changelog.replace('Not released yet.', notReleased).replace('Released 2026-11-26.', released);

	for (const line of ['Not released yet', 'not released yet.', '  Not released yet.  ']) {
		assert.throws(
			() => releaseNotes(typed(line, 'Released 2026-11-26.'), { version: '5.1.0', tag: 'v5.1.0', repository }),
			/5\.1\.0.*Not released yet/s,
			line,
		);
		const prerelease = releaseNotes(typed(line, 'Released 2026-11-26.'), { version: '5.1.0-rc.1', tag: 'v5.1.0-rc.1', repository });
		assert.doesNotMatch(prerelease, /not released yet/i, line);
	}

	for (const line of ['Released 2026-11-26', 'released 2026-11-26.']) {
		const notes = releaseNotes(typed('Not released yet.', line), { version: '5.0.0', tag: 'v5.0.0', repository });
		assert.doesNotMatch(notes, /2026-11-26/, line);
	}
});

test('refuses a version with no section', () => {
	assert.throws(() => releaseNotes(changelog, { version: '5.2.0', tag: 'v5.2.0', repository }), /no "## 5\.2\.0" section/);
	assert.throws(() => releaseNotes(changelog, { version: '5.0.0', tag: 'v5.0.0', repository: '' }), /repository/);
});

test("gives a prerelease its own section, or else its version's, without the not released line", () => {
	const notes = releaseNotes(changelog, { version: '5.1.0-rc.1', tag: 'v5.1.0-rc.1', repository });

	assert.match(notes, /^### Added/);
	assert.doesNotMatch(notes, /Not released yet/);

	const own = releaseNotes(`${changelog}\n## 5.2.0-beta.1\n\nTry this.\n`, { version: '5.2.0-beta.1', tag: 'v5.2.0-beta.1', repository });
	assert.equal(own, 'Try this.\n');
});

test('ends the section at the next version heading, not at a ## line in a code block', () => {
	const text = ['## 5.0.0', '', 'Before.', '', '```md', '## Not a heading', '```', '', 'After.', '', '## 4.0.0', '', 'Older.'].join('\n');
	const notes = releaseNotes(text, { version: '5.0.0', tag: 'v5.0.0', repository });

	assert.equal(notes, 'Before.\n\n```md\n## Not a heading\n```\n\nAfter.\n');
});

test('handles link titles, angle brackets, reference links, footnotes and images', () => {
	const text = [
		'## 5.0.0',
		'',
		'See [A](docs/a.md "The A doc") and [B](<docs/b c.md>) and [C][c].[^1]',
		'',
		'![The section](assets/images/v5/formulate-section.png?raw=true "A screenshot")',
		'',
		'[c]: docs/c.md "The C doc"',
		'[d]: <docs/d e.md>',
		'[^1]: A footnote, not a link.',
	].join('\n');
	const notes = releaseNotes(text, { version: '5.0.0', tag: 'v5.0.0', repository });
	const blob = 'https://github.com/Owner/formulate/blob/v5.0.0/';
	const raw = 'https://github.com/Owner/formulate/raw/v5.0.0/';
	const lines = notes.split('\n');

	assert.equal(lines[0], `See [A](${blob}docs/a.md "The A doc") and [B](<${blob}docs/b c.md>) and [C][c].[^1]`);
	assert.equal(lines[2], `![The section](${raw}assets/images/v5/formulate-section.png?raw=true "A screenshot")`);
	assert.equal(lines[4], `[c]: ${blob}docs/c.md "The C doc"`);
	assert.equal(lines[5], `[d]: <${blob}docs/d e.md>`);
	assert.equal(lines[6], '[^1]: A footnote, not a link.');
});

test('refuses a version whose section has no notes', () => {
	const text = ['## 5.0.0', '', 'Released 2026-11-26.', '', '## 4.0.0', '', 'Older.'].join('\n');

	assert.throws(() => releaseNotes(text, { version: '5.0.0', tag: 'v5.0.0', repository }), /5\.0\.0.*no notes/s);
});

test('prints the notes when run through a symbolic link to the script', () => {
	const folder = mkdtempSync(join(tmpdir(), 'release-notes-'));
	try {
		const link = join(folder, 'release-notes.mjs');
		symlinkSync(fileURLToPath(new URL('./release-notes.mjs', import.meta.url)), link);

		// A prerelease of the top section's version: its notes are written whether or not it is released yet.
		const text = readFileSync(new URL('../../CHANGELOG.md', import.meta.url), 'utf8');
		const version = `${text.match(/^## (\d+\.\d+\.\d+)$/m)[1]}-check.1`;
		const output = execFileSync(process.execPath, [link, version, `v${version}`, repository], { encoding: 'utf8' });

		assert.ok(output.trim().length > 0, 'The script printed nothing.');
	} finally {
		rmSync(folder, { recursive: true, force: true });
	}
});

test('every relative link in the top section of the real CHANGELOG.md points at a file that exists', () => {
	const root = new URL('../../', import.meta.url);
	const text = readFileSync(new URL('CHANGELOG.md', root), 'utf8');

	// The top section is the one the next release takes from this tree, so its links must work here. An older
	// section's notes link to its own tag, which has its files. A prerelease of the top section's version gets its
	// notes whether or not it says "Not released yet.".
	const top = text.match(/^## (\d+\.\d+\.\d+)$/m)?.[1];
	assert.ok(top, 'CHANGELOG.md has no version section.');

	const version = `${top}-check.1`;
	const notes = releaseNotes(text, { version, tag: `v${version}`, repository });
	const prefixes = ['blob', 'raw'].map((kind) => `https://github.com/${repository}/${kind}/v${version}/`);
	const targets = [...notes.matchAll(/(?:\]\(<?|^\[[^\]]+\]:\s*<?)(https:\/\/github\.com\/[^)>\s]+(?: [^)>"]+(?=>))?)/gm)]
		.map((x) => x[1])
		.filter((x) => prefixes.some((prefix) => x.startsWith(prefix)));

	for (const target of targets) {
		const prefix = prefixes.find((x) => target.startsWith(x));
		const path = decodeURIComponent(target.slice(prefix.length).split(/[?#]/)[0]);
		assert.ok(existsSync(new URL(path, root)), `${top}'s notes link to ${path}, which does not exist.`);
	}
});
