<script lang="ts">
	import {
		accentColour,
		fitPostText,
		parsePostText,
		plainText,
		postFileName,
		textColour
	} from '#lib/postText.ts';
	import { assetUrl, schemes, socialAssets, type Scheme } from '#lib/socialAssets.ts';
	import { toaster } from '#lib/toaster.ts';

	// Everything happens in the browser: the background and the words are drawn on a <canvas>, which
	// is both the preview and, at its full size, the image that's downloaded.

	const posts = socialAssets.filter((asset) => asset.kind === 'post');
	/** Worked examples of everything `parsePostText` understands, shown in the help panel. */
	const examples = [
		{
			title: 'Break a line',
			typed: 'Call for\nspeakers',
			note: 'Press Enter where you want the break. Lines never wrap by themselves, and blank lines are ignored.'
		},
		{
			title: 'Make a line fill the width',
			typed: 'Tickets\n*out now*',
			note: 'Put asterisks around the whole line, not part of it. Two at each end work too: **out now**. A very short line grows to twice the size of the others at most.'
		},
		{
			title: 'Add an accent colour',
			typed: 'Meet our\n_speakers_',
			note: 'Put underscores around a word, or several words on the same line. The accent is teal on orange and orange on dark.'
		},
		{
			title: 'Use both together',
			typed: 'Voting\n*closes _Friday_*',
			note: 'Asterisks go around the whole line, with underscores inside them.'
		}
	];
	const fontFamily = '"Fredoka Variable"';

	let text = $state('Call for\nspeakers\nopens\n*Tomorrow!!!*');
	let assetId = $state('portrait-post');
	let scheme = $state<Scheme>('orange');

	const asset = $derived(posts.find((post) => post.id === assetId) ?? posts[0]);
	const lines = $derived(parsePostText(text));

	let canvas = $state<HTMLCanvasElement>();
	let status = $state<'drawing' | 'ready' | 'failed'>('drawing');
	let tooSmall = $state(false);

	async function loadBackground(src: string): Promise<HTMLImageElement> {
		const image = new Image();
		image.src = src;
		await image.decode();
		return image;
	}

	$effect(() => {
		const context = canvas?.getContext('2d');
		if (!canvas || !context) return;
		// Read before the first await, so a change to any of them draws again.
		const drawing = { canvas, asset, scheme, lines };
		// A newer change replaces this one while it is still loading.
		let replaced = false;
		status = 'drawing';

		Promise.all([
			loadBackground(assetUrl(asset, scheme)),
			// A canvas doesn't wait for web fonts. Passing the words also loads any accented letters.
			document.fonts.load(`600 100px ${fontFamily}`, plainText(lines))
		])
			.then(([background]) => {
				if (replaced) return;
				tooSmall = draw(context, background, drawing);
				status = 'ready';
			})
			.catch(() => {
				if (!replaced) status = 'failed';
			});

		return () => (replaced = true);
	});

	function draw(
		context: CanvasRenderingContext2D,
		background: HTMLImageElement,
		drawing: {
			canvas: HTMLCanvasElement;
			asset: typeof asset;
			scheme: Scheme;
			lines: typeof lines;
		}
	): boolean {
		const { canvas, asset, scheme, lines } = drawing;
		// Setting the size also clears the canvas.
		canvas.width = asset.width;
		canvas.height = asset.height;
		context.drawImage(background, 0, 0, asset.width, asset.height);

		const font = (size: number) => `600 ${size}px ${fontFamily}, sans-serif`;
		context.font = font(100);
		const fitted = fitPostText(lines, asset, (line) => {
			const { actualBoundingBoxLeft, actualBoundingBoxRight } = context.measureText(line);
			return (actualBoundingBoxLeft + actualBoundingBoxRight) / 100;
		});

		const styles = getComputedStyle(canvas);
		const colour = styles.getPropertyValue(textColour[scheme]).trim();
		const accent = styles.getPropertyValue(accentColour[scheme]).trim();
		for (const line of fitted.lines) {
			context.font = font(line.size);
			// Line up the letters' visible edges, not the small space each has before it.
			const start = line.x + context.measureText(line.text).actualBoundingBoxLeft;
			let drawn = '';
			for (const run of line.runs) {
				context.fillStyle = run.accent ? accent : colour;
				// Measured from the start of the line, so spacing between letters is as in one piece.
				context.fillText(run.text, start + context.measureText(drawn).width, line.y);
				drawn += run.text;
			}
		}
		return fitted.tooSmall;
	}

	function download() {
		const name = postFileName(lines, asset, scheme);
		canvas?.toBlob((blob) => {
			if (!blob) {
				toaster.error({
					title: "Couldn't make the image",
					description: 'Please right-click the preview and save it instead.'
				});
				return;
			}
			const url = URL.createObjectURL(blob);
			const link = document.createElement('a');
			link.href = url;
			link.download = name;
			link.click();
			// Some browsers start the download after the click returns, so let it begin first.
			setTimeout(() => URL.revokeObjectURL(url), 10_000);
		}, 'image/png');
	}
</script>

<!-- A small imitation of the finished image, in the chosen colours. Its text stays at 24px or more: the teal accent only has enough contrast on orange as large text. -->
{#snippet sample(typed: string)}
	<div
		class={[
			'grow rounded-base p-3 text-2xl leading-tight font-semibold',
			scheme === 'orange' ? 'bg-primary-500' : 'bg-surface-950'
		]}
		style:font-family="var(--typo-heading--font-family)"
		style:color="var({textColour[scheme]})">
		{#each parsePostText(typed) as line, i (i)}
			<p class={line.wide ? 'text-4xl leading-tight' : ''}>
				{#each line.runs as run, j (j)}<span
						style:color={run.accent ? `var(${accentColour[scheme]})` : undefined}>
						{run.text}
					</span>{/each}
			</p>
		{/each}
	</div>
{/snippet}

<div class="grid items-start gap-8 lg:grid-cols-2">
	<section aria-labelledby="your-post" class="space-y-6">
		<h2 id="your-post" class="h2">Your post</h2>

		<div class="space-y-2">
			<label for="post-text" class="block font-semibold">Words</label>
			<p id="post-text-help" class="text-sm text-surface-700-300">
				Press Enter for a new line. Use *asterisks* around a line to make it fill the width, and
				_underscores_ around words to colour them. There are examples below the preview.
			</p>
			<textarea
				id="post-text"
				bind:value={text}
				aria-describedby="post-text-help"
				rows="6"
				class="textarea leading-normal ring-surface-600-400"></textarea>
			<p role="status" class="text-sm font-semibold">
				{#if tooSmall}
					The words will be small. Use fewer, or break long lines up.
				{/if}
			</p>
		</div>

		<div class="space-y-2">
			<label for="post-size" class="block font-semibold">Size</label>
			<p id="post-size-help" class="text-sm text-surface-700-300">{asset.use}</p>
			<select
				id="post-size"
				bind:value={assetId}
				aria-describedby="post-size-help"
				class="select ring-surface-600-400">
				{#each posts as post (post.id)}
					<option value={post.id}>{post.label} ({post.width} × {post.height})</option>
				{/each}
			</select>
		</div>

		<div class="space-y-2">
			<label for="post-colour" class="block font-semibold">Colour</label>
			<select id="post-colour" bind:value={scheme} class="select ring-surface-600-400">
				{#each schemes as option (option.id)}
					<option value={option.id}>{option.label}</option>
				{/each}
			</select>
		</div>

		<button
			type="button"
			onclick={download}
			disabled={status !== 'ready'}
			class="btn cursor-pointer preset-filled-primary-500 hover:preset-filled-surface-950-50 focus-visible:preset-filled-surface-950-50">
			Download PNG <span aria-hidden="true">↓</span>
		</button>
	</section>

	<section aria-labelledby="preview" class="space-y-6">
		<h2 id="preview" class="h2">Preview</h2>
		{#if status === 'failed'}
			<p role="alert">The background didn't load. Check your connection and reload the page.</p>
		{/if}
		<div
			role="img"
			aria-label="{asset.label} with the words: {plainText(lines) || 'none yet'}"
			data-status={status}>
			<canvas
				bind:this={canvas}
				width={posts[0].width}
				height={posts[0].height}
				class="mx-auto h-auto max-h-[75vh] max-w-full rounded-base border border-surface-300-700"
			></canvas>
		</div>

		<details class="group disclosure">
			<summary
				class="flex cursor-pointer list-none items-center justify-between gap-3 preset-tonal font-semibold hover:preset-filled-surface-950-50 focus-visible:preset-filled-surface-950-50 [&::-webkit-details-marker]:hidden">
				Formatting help and examples
				<span aria-hidden="true" class="group-open:rotate-180">▾</span>
			</summary>
			<div class="mt-3 space-y-6 card preset-filled-surface-100-900 p-4 text-sm">
				{#each examples as example (example.title)}
					<section class="space-y-2">
						<h3 class="h5">{example.title}</h3>
						<div class="grid gap-3 sm:grid-cols-2">
							<div class="flex flex-col gap-1">
								<p class="font-semibold">You type</p>
								<pre
									class="grow rounded-base border border-surface-300-700 bg-surface-50-950 p-3 font-mono text-sm whitespace-pre-wrap text-surface-950-50">{example.typed}</pre>
							</div>
							<div class="flex flex-col gap-1">
								<p class="font-semibold">You get</p>
								{@render sample(example.typed)}
							</div>
						</div>
						<p>{example.note}</p>
					</section>
				{/each}
				<section class="space-y-2">
					<h3 class="h5">Good to know</h3>
					<ul class="list-disc space-y-1 pl-5">
						<li>
							Three to five short lines work best. More lines, or longer ones, make all the words
							smaller.
						</li>
						<li>Other Markdown, such as headings, lists and links, appears as you typed it.</li>
						<li>Nobody can click a link in an image, so put links in the post itself.</li>
						<li>Emoji work, but look different depending on the device you make the image on.</li>
						<li>
							When you post the image, add the words as its alt text so everyone can read them.
						</li>
					</ul>
				</section>
			</div>
		</details>
	</section>
</div>
