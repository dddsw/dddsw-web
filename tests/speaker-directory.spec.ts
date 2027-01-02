// The speaker directory and the past events page link to each other's entries.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const speaker = 'Dylan Beattie';

test('search finds speakers by name or talk title', async ({ page }) => {
	await page.goto('/speaker-directory');
	const names = page.getByRole('heading', { level: 3 });
	const search = page.getByRole('searchbox', { name: 'Search by speaker or talk' });
	// Typing before the page is interactive does nothing, so retry until the list responds.
	await expect(async () => {
		await search.fill('');
		await search.fill('beattie');
		await expect(names).toHaveText([speaker], { timeout: 500 });
	}).toPass();

	await search.fill('passkeys in asp.net');
	await expect(
		page.getByRole('link', { name: 'Passkeys in ASP.NET Core 10', exact: true })
	).toBeVisible();

	await search.fill('nobody at all');
	await expect(names).toHaveCount(0);
	await expect(page.getByText('No past speakers or talks match “nobody at all”.')).toBeVisible();
});

test('a talk in the directory opens its details, which link back to the speaker', async ({
	page
}) => {
	await page.goto('/speaker-directory');
	await page.getByRole('link', { name: 'Passkeys in ASP.NET Core 10', exact: true }).click();
	const dialog = page.getByRole('dialog', { name: 'Passkeys in ASP.NET Core 10' });
	await expect(dialog).toBeVisible();

	const back = dialog.getByRole('link', { name: /^All talks by / });
	const id = (await back.getAttribute('href'))!.split('#')[1];
	await back.click();
	await expect(page).toHaveURL(new RegExp(`/speaker-directory#${id}$`));
	await expect(page.locator(`[id="${id}"]`)).toBeInViewport();
	await expect(dialog).toHaveCount(0);
});

test('a talk without details is not a link', async ({ page }) => {
	await page.goto('/speaker-directory');
	// 2011's talks come from the old site's agenda, with no abstracts.
	const title = 'Minimalist Software Development';
	await expect(page.getByText(title, { exact: true })).toBeVisible();
	await expect(page.getByRole('link', { name: title, exact: true })).toHaveCount(0);
});

for (const colourMode of ['light', 'dark'] as const) {
	test(`a talk's details are accessible in ${colourMode} mode`, async ({ page }) => {
		await page.emulateMedia({ colorScheme: colourMode });
		await page.goto('/past-events#2026/passkeys-in-asp-net-core-10');
		await expect(page.getByRole('dialog')).toBeVisible();
		// The page-wide checks only see the page with the details closed.
		const { violations } = await new AxeBuilder({ page })
			.include('[role="dialog"]')
			.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
			.analyze();
		expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' ')}`)).toEqual([]);
	});
}
