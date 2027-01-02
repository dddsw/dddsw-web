import { describe, expect, it } from 'vitest';
import { fitPostText, parsePostText, postFileName, textAreas } from './postText.ts';
import { socialAssets } from './socialAssets.ts';

const posts = socialAssets.filter((a) => a.kind === 'post');
const portrait = posts.find((a) => a.id === 'portrait-post')!;
const landscape = posts.find((a) => a.id === 'landscape-post')!;
/** Every character is about half as wide as it is tall. */
const measure = (text: string) => text.length * 0.55;
const sample = parsePostText('Call for\nspeakers\nopens\n*Tomorrow!!!*');

const summary = (text: string) => parsePostText(text).map((line) => [line.text, line.wide]);

describe('parsePostText', () => {
	it('splits lines, drops empty ones and marks the wide ones', () => {
		expect(summary(' Hello \n\n*Big one*\r\n**Bigger**\n2 * 3')).toEqual([
			['Hello', false],
			['Big one', true],
			['Bigger', true],
			['2 * 3', false]
		]);
	});

	it('leaves asterisks that are not around a whole line as they are', () => {
		for (const line of ['*', '**', '****', '**odd*', 'some *words*', '*one* and *two*']) {
			expect(summary(line)).toEqual([[line, false]]);
		}
	});

	it('finds accented words, in wide lines too', () => {
		expect(parsePostText('Call for _our speakers_!\n*Opens _today_*')).toEqual([
			{
				text: 'Call for our speakers!',
				wide: false,
				runs: [
					{ text: 'Call for ', accent: false },
					{ text: 'our speakers', accent: true },
					{ text: '!', accent: false }
				]
			},
			{
				text: 'Opens today',
				wide: true,
				runs: [
					{ text: 'Opens ', accent: false },
					{ text: 'today', accent: true }
				]
			}
		]);
		expect(parsePostText('_one_ _two_')[0].runs.map((run) => run.accent)).toEqual([
			true,
			false,
			true
		]);
	});

	it('leaves other underscores as they are', () => {
		for (const line of ['snake_case_name', '_', '__', '_ spaced _', '_open', '#ddd_sw_2027']) {
			expect(parsePostText(line)[0].runs).toEqual([{ text: line, accent: false }]);
		}
	});
});

describe('fitPostText', () => {
	const texts = {
		sample,
		'one word': parsePostText('Hi'),
		'one wide word': parsePostText('*Hi*'),
		'one long line': parsePostText('A very long line that somebody forgot to break up at all'),
		'many lines': parsePostText(Array(14).fill('Some words').join('\n'))
	};

	for (const asset of posts) {
		for (const [name, lines] of Object.entries(texts)) {
			it(`keeps ${name} inside one of the free areas of a ${asset.label.toLowerCase()}`, () => {
				const placed = fitPostText(lines, asset, measure).lines;
				expect(placed).toHaveLength(lines.length);
				const inside = textAreas(asset).some((area) =>
					placed.every(
						(line) =>
							line.x >= area.x &&
							line.y - line.size * 0.7 >= area.y - 0.1 &&
							line.x + measure(line.text) * line.size <= area.x + area.width + 0.1 &&
							line.y + line.size * 0.2 <= area.y + area.height + 0.1
					)
				);
				expect(inside).toBe(true);
			});
		}
	}

	it('makes a wide line fill the width', () => {
		const { lines } = fitPostText(sample, portrait, measure);
		const last = lines.at(-1)!;
		expect(measure(last.text) * last.size).toBeCloseTo(textAreas(portrait)[0].width);
		expect(last.size).toBeGreaterThan(lines[0].size);
	});

	it('uses the space beside the cow on a landscape post', () => {
		const { lines } = fitPostText(sample, landscape, measure);
		const above = textAreas(landscape)[0];
		expect(lines.at(-1)!.y).toBeGreaterThan(above.y + above.height);
	});

	it('says when the words are too small to read', () => {
		expect(fitPostText(sample, portrait, measure).tooSmall).toBe(false);
		expect(fitPostText(texts['one long line'], portrait, measure).tooSmall).toBe(true);
		expect(fitPostText([], portrait, measure)).toEqual({ lines: [], tooSmall: false });
	});
});

describe('postFileName', () => {
	it('is made from the words, size and colour', () => {
		expect(postFileName(sample, portrait, 'orange')).toBe(
			'dddsw-call-for-speakers-opens-tomorrow-portrait-post-orange.png'
		);
		expect(postFileName(parsePostText('🎉'), portrait, 'ink')).toBe('dddsw-portrait-post-ink.png');
	});
});
