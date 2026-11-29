import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Locator } from '@playwright/test';
import { expandTreeItem } from './tree.ts';

/**
 * A tree item as expandTreeItem sees it: whether it shows its children, and its arrow, which hides them when they
 * are shown and shows them when they are not, as Umbraco's tree items do.
 * @param options.open Whether it shows its children to begin with.
 * @param options.treeOpensItBeforeTheClick The tree shows the children itself just before the first click lands, as
 * Umbraco does for the ancestors of the item a workspace shows, once it has loaded them.
 */
function fakeTreeItem(options: { open?: boolean; treeOpensItBeforeTheClick?: boolean } = {}) {
	const state = { open: options.open ?? false, clicks: 0 };
	let treeOpenedIt = false;
	const arrow = {
		click: async () => {
			if (options.treeOpensItBeforeTheClick && !treeOpenedIt) {
				treeOpenedIt = true;
				state.open = true;
			}

			state.clicks += 1;
			state.open = !state.open;
		},
	};
	const item = {
		evaluate: async <T>(read: (element: { showChildren: boolean }) => T) => read({ showChildren: state.open }),
		locator: (selector: string) => {
			assert.equal(selector, '#caret-button');
			return { first: () => arrow };
		},
	};

	return { state, item: item as unknown as Locator };
}

test('expandTreeItem shows the children of a closed item with one click', async () => {
	const { state, item } = fakeTreeItem();

	await expandTreeItem(item);

	assert.deepEqual(state, { open: true, clicks: 1 });
});

test('expandTreeItem leaves an open item as it is', async () => {
	const { state, item } = fakeTreeItem({ open: true });

	await expandTreeItem(item);

	assert.deepEqual(state, { open: true, clicks: 0 });
});

test('expandTreeItem shows the children when the tree opens the item between the look and the click', async () => {
	// The click closes the item the tree has just opened, so it has to look again and click again.
	const { state, item } = fakeTreeItem({ treeOpensItBeforeTheClick: true });

	await expandTreeItem(item);

	assert.deepEqual(state, { open: true, clicks: 2 });
});
