import {
	cowHeightAt,
	firstFaintCow,
	postCow,
	type Scheme,
	type SocialAsset
} from './socialAssets.ts';

/**
 * Fits words onto a post background for the post builder. It only does the sums: the caller
 * measures the text and draws it, so this can be tested without a browser.
 */

export interface Area {
	x: number;
	y: number;
	width: number;
	height: number;
}

/** Part of a line, in the main or the accent colour. */
export interface TextRun {
	text: string;
	accent: boolean;
}

export interface PostLine {
	/** The words without any markup. */
	text: string;
	runs: TextRun[];
	/** Typed between asterisks: drawn as wide as the space allows. */
	wide: boolean;
}

export interface PlacedLine {
	text: string;
	runs: TextRun[];
	size: number;
	x: number;
	/** The baseline. */
	y: number;
}

/** The width of a line of text at a font size of 1px. */
export type MeasureText = (text: string) => number;

/** The theme colour of the words: the strongest contrast with each background. */
export const textColour: Record<Scheme, string> = {
	orange: '--color-surface-950',
	ink: '--color-surface-50'
};

/** The theme colour of accented words: readable on the background, and not like the other words. */
export const accentColour: Record<Scheme, string> = {
	orange: '--color-secondary-800',
	ink: '--color-primary-500'
};

// Fredoka's proportions, as a share of the font size.
const capHeight = 0.7;
const descender = 0.2;
const lineGap = 0.35;

/** A wide line is at most this many times the size of the others, so "*Hi*" isn't enormous. */
const widestRatio = 2;

/** Splits `Call for _speakers_` into plain and accented runs. Underscores inside a word stay. */
function parseRuns(text: string): TextRun[] {
	const accented = /(?<![\p{L}\p{N}_])_(?![\s_])([^_]*[^\s_])_(?![\p{L}\p{N}_])/gu;
	// Splitting on a pattern with a group puts what the group matched at every odd position.
	return text
		.split(accented)
		.map((part, i) => ({ text: part, accent: i % 2 === 1 }))
		.filter((run) => run.text !== '');
}

/**
 * One entry per line with something on it. The markup is a few pieces borrowed from Markdown:
 * `*Tomorrow*` or `**Tomorrow**` around a whole line makes it wide, and `_speakers_` puts words in
 * the accent colour. Anything else is drawn as it was typed.
 */
export function parsePostText(text: string): PostLine[] {
	return text
		.split('\n')
		.map((line) => {
			const trimmed = line.trim();
			const wide = /^(\*{1,2})([^*]+)\1$/.exec(trimmed);
			const runs = parseRuns(wide ? wide[2].trim() : trimmed);
			return { text: runs.map((run) => run.text).join(''), runs, wide: wide !== null };
		})
		.filter((line) => line.text !== '');
}

/**
 * The places words can go without touching the main cow or the herd: above the main cow across the
 * full width, or beside it above the fainter cows, which has more room on a landscape post.
 */
export function textAreas(asset: SocialAsset): Area[] {
	const { width, height, coveredTop = 0 } = asset;
	const cow = postCow(asset);
	const short = Math.min(width, height);
	const margin = short * 0.075;
	const gap = short * 0.04;
	const y = Math.max(margin, coveredTop);
	const feet = height - cow.margin;
	const above = feet - cowHeightAt(cow.width) - gap;
	const aboveHerd = feet - cowHeightAt(cow.width * firstFaintCow) - gap;
	const cowLeft = width - cow.margin - cow.width;
	return [
		{ x: margin, y, width: width - margin * 2, height: above - y },
		{ x: margin, y, width: cowLeft - margin, height: aboveHerd - y }
	];
}

function place(lines: PostLine[], widths: number[], size: number, area: Area) {
	const placed: PlacedLine[] = [];
	let y = area.y;
	let fits = true;
	lines.forEach((line, i) => {
		const lineSize = line.wide ? Math.min(area.width / widths[i], size * widestRatio) : size;
		if (i > 0) y += placed[i - 1].size * lineGap;
		y += lineSize * capHeight;
		placed.push({ text: line.text, runs: line.runs, size: lineSize, x: area.x, y });
		// A hair's tolerance, as a wide line is exactly the width of the area.
		if (widths[i] * lineSize > area.width + 0.01) fits = false;
	});
	const bottom = y + (placed.at(-1)?.size ?? 0) * descender;
	return { placed, fits: fits && bottom <= area.y + area.height };
}

/** Places the lines as large as they go, in whichever area lets them be largest. */
export function fitPostText(
	lines: PostLine[],
	asset: SocialAsset,
	measure: MeasureText
): { lines: PlacedLine[]; tooSmall: boolean } {
	if (lines.length === 0) return { lines: [], tooSmall: false };
	const widths = lines.map((line) => measure(line.text));
	const short = Math.min(asset.width, asset.height);

	let best = { size: 0, placed: [] as PlacedLine[] };
	for (const area of textAreas(asset)) {
		let low = 0;
		let high = short * 0.14;
		if (place(lines, widths, high, area).fits) low = high;
		else {
			for (let i = 0; i < 24; i++) {
				const middle = (low + high) / 2;
				if (place(lines, widths, middle, area).fits) low = middle;
				else high = middle;
			}
		}
		if (low > best.size) best = { size: low, placed: place(lines, widths, low, area).placed };
	}
	const smallest = Math.min(...best.placed.map((line) => line.size));
	return { lines: best.placed, tooSmall: smallest < short * 0.045 };
}

/** The words as one plain sentence, for the preview's description. */
export const plainText = (lines: PostLine[]) => lines.map((line) => line.text).join(' ');

/** A file name from the first few words, e.g. `dddsw-call-for-speakers-portrait-post-orange.png`. */
export function postFileName(lines: PostLine[], asset: SocialAsset, scheme: Scheme): string {
	const words = plainText(lines)
		.normalize('NFKD')
		.replace(/[\u0300-\u036f'’]/g, '')
		.toLowerCase()
		.split(/[^a-z0-9]+/)
		.filter(Boolean)
		.slice(0, 6);
	return `${['dddsw', ...words, asset.id, scheme].join('-')}.png`;
}
