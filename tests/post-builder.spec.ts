// The post builder draws the words on a background in the browser and downloads the result.
import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.beforeEach(async ({ page }) => {
	await page.goto('/media-assets/post-builder');
	await expect(page.locator('[data-status]')).toHaveAttribute('data-status', 'ready');
});

test('downloads a PNG at the chosen size', async ({ page }) => {
	await page.getByRole('textbox', { name: 'Words' }).fill('Tickets\n*out now*');
	await page.getByLabel('Size').selectOption('story');
	await page.getByLabel('Colour').selectOption('ink');
	await expect(
		page.getByRole('img', { name: 'Story with the words: Tickets out now' })
	).toHaveAttribute('data-status', 'ready');

	const downloading = page.waitForEvent('download');
	await page.getByRole('button', { name: 'Download PNG' }).click();
	const download = await downloading;
	expect(download.suggestedFilename()).toBe('dddsw-tickets-out-now-story-ink.png');
	const png = await readFile(await download.path());
	expect(png.subarray(1, 4).toString()).toBe('PNG');
	expect(png.readUInt32BE(16)).toBe(1080);
	expect(png.readUInt32BE(20)).toBe(1920);
});

test('redraws the picture when the words change', async ({ page }) => {
	const canvas = page.locator('canvas');
	const pixels = () => canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL());
	const before = await pixels();
	await page.getByRole('textbox', { name: 'Words' }).fill('Something else');
	await expect.poll(pixels).not.toBe(before);
});

test('puts words between underscores in another colour', async ({ page }) => {
	const canvas = page.locator('canvas');
	const pixels = () => canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL());
	const words = page.getByRole('textbox', { name: 'Words' });
	const preview = page.getByRole('img', { name: 'with the words: Hello there' });
	await words.fill('Hello there');
	await expect(preview).toHaveAttribute('data-status', 'ready');
	const plain = await pixels();
	await words.fill('Hello _there_');
	// The description has the words alone, without the underscores.
	await expect(preview).toBeVisible();
	await expect.poll(pixels).not.toBe(plain);
});

test('warns when the words will be small', async ({ page }) => {
	const warning = page.getByText('The words will be small');
	await expect(warning).toHaveCount(0);
	await page
		.getByRole('textbox', { name: 'Words' })
		.fill('A long line of words that nobody has broken up '.repeat(3));
	await expect(warning).toBeVisible();
});

for (const colourMode of ['light', 'dark'] as const) {
	test(`the help panel opens, and is accessible in ${colourMode} mode`, async ({ page }) => {
		await page.emulateMedia({ colorScheme: colourMode });
		const example = page.getByRole('heading', { name: 'Use both together' });
		await expect(example).toBeHidden();
		// By keyboard, as well as the click everyone else gets for free.
		await page.getByText('Formatting help and examples').focus();
		await page.keyboard.press('Enter');
		await expect(example).toBeVisible();

		// The page-wide checks only see the panel closed. Check it on both backgrounds.
		for (const scheme of ['orange', 'ink']) {
			await page.getByLabel('Colour', { exact: true }).selectOption(scheme);
			const { violations } = await new AxeBuilder({ page })
				.include('details')
				.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
				.analyze();
			expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' ')}`)).toEqual([]);
		}
	});
}
