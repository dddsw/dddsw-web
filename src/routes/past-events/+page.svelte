<script lang="ts">
	import { flushSync, onMount, tick } from 'svelte';
	import { tabTransition, talkTransition } from '#lib/viewTransitions.ts';
	import { replaceState } from '$app/navigation';
	import { Dialog, Portal, Tabs } from '@skeletonlabs/skeleton-svelte';
	import * as link from '@fortawesome/free-solid-svg-icons/faLink';
	import * as xmark from '@fortawesome/free-solid-svg-icons/faXmark';
	import Cow from '#lib/components/Cow.svelte';
	import { pastEvents, talkSlug, type Talk } from '#lib/content/pastEvents.ts';
	import { pastSpeakers } from '#lib/content/pastSpeakers.ts';
	import {
		directoryHref,
		initials,
		speakerIdFor,
		taglineAt,
		talkSpeakers
	} from '#lib/content/speakerDirectory.ts';
	import { picture } from '#lib/images.ts';
	import { toaster } from '#lib/toaster.ts';

	let year = $state(String(pastEvents[0].year));

	// The talk whose description is open in the talk dialog.
	let openTalk: (Talk & { year: number }) | undefined = $state();
	let openSpeakers = $derived(
		(openTalk?.speakerIds ?? []).map((id) => ({
			id,
			...pastSpeakers[id],
			// What they did when they gave this talk, not necessarily now.
			tagline: taglineAt(openTalk!, id)
		}))
	);

	// Deep links like /past-events#2011 open that year's tab, and /past-events#2025/advanced-debugging
	// also opens that talk's details. The hash is kept in sync as people switch tabs and open talks,
	// so the address bar can always be shared.
	const knownYears = new Set(pastEvents.map((e) => String(e.year)));

	function selectFromHash() {
		const [fromHash, slug] = decodeURIComponent(window.location.hash.slice(1)).split('/');
		if (!knownYears.has(fromHash)) return;
		year = fromHash;
		const event = pastEvents.find((e) => String(e.year) === fromHash)!;
		const talk = slug ? event.talks?.find((t) => talkSlug(t.title) === slug) : undefined;
		openTalk = talk?.description ? { ...talk, year: event.year } : undefined;
	}

	function onTabChange(value: string) {
		const trigger = (y: string) => document.querySelector(`[data-year-tab="${y}"]`);
		tabTransition(trigger(year), trigger(value), () => flushSync(() => (year = value)));
		replaceState(`#${value}`, {});
	}

	/** The card a talk's dialog grows out of, and shrinks back into. */
	const talkCard = (talk: Talk, talkYear: number) =>
		document.querySelector(`[data-talk="${CSS.escape(`${talkYear}/${talkSlug(talk.title)}`)}"]`);

	function showTalk(talk: Talk, talkYear: number) {
		talkTransition(talkCard(talk, talkYear), true, async () => {
			flushSync(() => (openTalk = { ...talk, year: talkYear }));
			// The dialog's contents mount a tick after it is told to open.
			await tick();
		});
		replaceState(`#${talkYear}/${talkSlug(talk.title)}`, {});
	}

	function closeTalk() {
		if (!openTalk) return;
		talkTransition(talkCard(openTalk, openTalk.year), false, async () => {
			flushSync(() => (openTalk = undefined));
			await tick();
		});
		replaceState(`#${year}`, {});
	}

	/** Copies the deep link to a talk, e.g. https://…/past-events#2025/advanced-debugging. */
	async function copyTalkLink(talk: Talk, talkYear: number) {
		const url = new URL(`#${talkYear}/${talkSlug(talk.title)}`, window.location.href);
		try {
			await navigator.clipboard.writeText(url.href);
			toaster.success({
				title: 'Copied',
				description: 'The link to this talk is on your clipboard.'
			});
		} catch {
			toaster.error({ title: "Couldn't copy", description: 'Copy the link from the address bar.' });
		}
	}

	onMount(() => {
		selectFromHash();
		window.addEventListener('hashchange', selectFromHash);
		return () => window.removeEventListener('hashchange', selectFromHash);
	});

	function formatDate(iso: string): string {
		const [y, m, d] = iso.split('-').map(Number);
		const date = new Date(Date.UTC(y, m - 1, d ?? 1));
		return date.toLocaleDateString('en-GB', {
			timeZone: 'UTC',
			month: 'long',
			year: 'numeric',
			...(d ? { day: 'numeric' } : {})
		});
	}
</script>

{#snippet copyLinkButton(talk: Talk, talkYear: number, size = '')}
	<button
		type="button"
		class="btn-icon shrink-0 cursor-pointer rounded-full preset-filled-primary-500 hover:preset-filled-surface-950-50 focus-visible:preset-filled-surface-950-50 {size}"
		aria-label="Copy link to {talk.title}"
		title="Copy link to this talk"
		onclick={() => copyTalkLink(talk, talkYear)}>
		<!-- Font Awesome Free icon (CC BY 4.0), inlined as an SVG path at build time. -->
		<svg
			viewBox="0 0 {link.width} {link.height}"
			fill="currentColor"
			aria-hidden="true"
			focusable="false"
			class="size-3.5"
			xmlns="http://www.w3.org/2000/svg">
			<path d={link.svgPathData} />
		</svg>
	</button>
{/snippet}

<section aria-labelledby="events">
	<h2 id="events" class="sr-only">Previous conferences</h2>
	<Tabs value={year} onValueChange={(d) => onTabChange(d.value)}>
		<Tabs.List class="flex flex-wrap gap-2 border-0">
			{#each pastEvents as e (e.year)}
				<Tabs.Trigger
					value={String(e.year)}
					data-year-tab={e.year}
					class="relative isolate btn cursor-pointer preset-tonal hover:preset-filled-surface-950-50 data-[selected]:cursor-default data-[selected]:preset-filled-primary-500 data-[selected]:bg-transparent! data-[selected]:hover:preset-filled-primary-500">
					<!-- The orange pill is its own element so it can slide between years. -->
					{#if year === String(e.year)}
						<span
							aria-hidden="true"
							class="vt-tab-pill absolute inset-0 -z-10 rounded-base bg-primary-500"></span>
					{/if}
					<span id={String(e.year)}>{e.year}</span>
				</Tabs.Trigger>
			{/each}
		</Tabs.List>
		{#each pastEvents as e (e.year)}
			<Tabs.Content value={String(e.year)} class="vt-tab-panel mt-8 space-y-10">
				<header
					class="space-y-6 card bg-surface-950 p-6 text-surface-50 md:p-10 dark:border dark:border-surface-700 dark:bg-surface-900">
					<div class="flex flex-wrap items-center justify-between gap-6">
						<div class="space-y-2">
							<p class="font-heading text-6xl leading-none text-primary-400 md:text-8xl">
								{e.year}
							</p>
							<h3 class="h3">{e.title}</h3>
						</div>
						{#if e.logo}
							<!-- The box hugs the logo, so the padding is even all round. -->
							<div
								class="flex h-28 w-fit max-w-56 items-center justify-center overflow-hidden rounded-container bg-white p-2">
								<enhanced:img
									src={picture(e.logo)}
									alt="{e.title} logo"
									class="h-full w-auto max-w-full object-contain" />
							</div>
						{:else}
							<Cow class="h-24 w-auto text-primary-500" title="{e.title} logo" />
						{/if}
					</div>
					<dl class="grid gap-6 sm:grid-cols-2">
						{#if e.date}
							<div>
								<dt class="text-sm font-semibold tracking-wide text-primary-400 uppercase">When</dt>
								<dd class="text-lg">{formatDate(e.date)}</dd>
							</div>
						{/if}
						{#if e.venue}
							<div>
								<dt class="text-sm font-semibold tracking-wide text-primary-400 uppercase">
									Where
								</dt>
								<dd class="text-lg">{e.venue}</dd>
							</div>
						{/if}
					</dl>
					<p class="max-w-3xl text-lg">{e.summary}</p>
					{#if e.note}
						<p class="max-w-3xl border-l-4 border-primary-400 pl-4 text-sm text-surface-300 italic">
							{e.note}
						</p>
					{/if}
					{#if e.archiveUrl}
						<a href={e.archiveUrl} rel="noopener" class="underline">
							See the {e.year} website in the Internet Archive
						</a>
					{/if}
					{#if e.url}<a href={e.url} rel="noopener">More about {e.title}</a>{/if}
				</header>

				{#if e.sponsors || e.committee}
					<div class="grid gap-6 md:grid-cols-2">
						{#if e.sponsors}
							<section
								class="space-y-3 card preset-filled-surface-100-900 p-6"
								aria-label="Sponsors">
								<h4 class="h5">Sponsors</h4>
								<ul class="flex flex-wrap gap-2">
									{#each e.sponsors as sponsor (sponsor.name)}
										<li>
											{#if sponsor.url}
												<a
													class="btn preset-filled-primary-500 transition btn-sm hover:preset-filled-surface-950-50 focus-visible:preset-filled-surface-950-50"
													href={sponsor.url}
													rel="noopener">
													{sponsor.name}
												</a>
											{:else}
												<span class="chip preset-outlined-surface-400-600">{sponsor.name}</span>
											{/if}
										</li>
									{/each}
								</ul>
							</section>
						{/if}
						{#if e.committee}
							<section
								class="space-y-3 card preset-filled-surface-100-900 p-6"
								aria-label="Committee">
								<h4 class="h5">Committee</h4>
								<ul class="space-y-1">
									{#each e.committee as member (member.name)}
										<li>
											<span class="font-semibold">{member.name}</span>
											{#if member.role}<span class="text-surface-600-400">
													· {member.role}
												</span>{/if}
										</li>
									{/each}
								</ul>
							</section>
						{/if}
					</div>
				{/if}

				{#if e.speakers}
					<section class="space-y-4" aria-label="Speakers">
						<h4 class="h4">
							Speakers <span class="text-surface-700-300">({e.speakers.length})</span>
						</h4>
						<ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
							{#each e.speakers as speaker (speaker.name)}
								<li
									class="space-y-1 card border-l-4 border-primary-500 preset-filled-surface-100-900 p-5">
									<span class="font-semibold">{speaker.name}</span>
									<p class="text-sm text-secondary-700-300">{speaker.tagline}</p>
								</li>
							{/each}
						</ul>
					</section>
				{/if}

				{#if e.talks}
					<section class="space-y-4" aria-label="Talks and speakers">
						<h4 class="h4">
							Talks and speakers <span class="text-surface-700-300">({e.talks.length})</span>
						</h4>
						<ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
							{#each e.talks as talk (talk.speaker + talk.title)}
								<li
									data-talk="{e.year}/{talkSlug(talk.title)}"
									class="relative flex flex-col justify-between gap-3 card border-l-4 border-primary-500 preset-filled-surface-100-900 p-5 {talk.description
										? 'transition hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0'
										: ''}">
									<div class="flex items-start justify-between gap-3">
										{#if talk.description}
											<a
												href="#{e.year}/{talkSlug(talk.title)}"
												class="font-semibold hover:decoration-[0.1em] after:absolute after:inset-0 after:content-['']"
												onclick={(event) => {
													// Open it with the card's transition rather than via the hash change,
													// unless it's being opened in a new tab or window.
													if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
														return;
													event.preventDefault();
													showTalk(talk, e.year);
												}}>
												{talk.title}
											</a>
										{:else}
											<span class="font-semibold">{talk.title}</span>
										{/if}
										{#if talk.description}
											{@render copyLinkButton(talk, e.year, 'relative z-10 size-8 -mt-1 -mr-1')}
										{/if}
									</div>
									<div class="flex items-end justify-between gap-3">
										{#if talk.speakerIds?.length}
											<ul class="min-w-0 space-y-2">
												{#each talk.speakerIds.map( (id) => ({ id, ...pastSpeakers[id], tagline: taglineAt(talk, id) }) ) as speaker (speaker.id)}
													<li class="flex items-center gap-3">
														{#if speaker.photo}
															<div class="size-10 shrink-0 overflow-hidden rounded-full">
																<enhanced:img
																	src={picture(speaker.photo)}
																	alt=""
																	loading="lazy"
																	class="size-full object-cover" />
															</div>
														{:else}
															<span
																class="flex size-10 shrink-0 items-center justify-center rounded-full preset-tonal-primary text-xs font-semibold"
																aria-hidden="true">
																{initials(speaker.name)}
															</span>
														{/if}
														<div class="min-w-0">
															<a
																href={directoryHref(speaker.id)}
																class="relative z-10 text-sm font-semibold text-secondary-700-300 hover:decoration-[0.1em]"
																title="All talks by {speaker.name}">
																{speaker.name}
															</a>
															{#if speaker.tagline}
																<p
																	class="line-clamp-2 text-xs text-surface-700-300"
																	title={speaker.tagline}>
																	{speaker.tagline}
																</p>
															{/if}
														</div>
													</li>
												{/each}
											</ul>
										{:else if talkSpeakers(talk).length}
											<a
												href={directoryHref(speakerIdFor(talk.speaker))}
												class="relative z-10 text-sm font-semibold text-secondary-700-300 hover:decoration-[0.1em]"
												title="All talks by {talk.speaker}">
												{talk.speaker}
											</a>
										{:else}
											<span class="text-sm font-semibold text-secondary-700-300">
												{talk.speaker}
											</span>
										{/if}
									</div>
								</li>
							{/each}
						</ul>
					</section>
				{/if}

				{#if e.photos?.length}
					<section class="space-y-4" aria-label="Photos from {e.year}">
						<h4 class="h4">Photos</h4>
						<ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
							<!--
								`sizes` follows the grid: one column, then two (the first photo spanning both),
								then three from lg (the first spanning two) within the 72rem container.
							-->
							{#each e.photos as photo, i (photo.src)}
								<li class={i === 0 ? 'sm:col-span-2' : ''}>
									<enhanced:img
										src={picture(photo.src)}
										sizes={i === 0
											? '(min-width: 72rem) 46rem, (min-width: 64rem) 66vw, 100vw'
											: '(min-width: 72rem) 23rem, (min-width: 64rem) 33vw, (min-width: 40rem) 50vw, 100vw'}
										alt={photo.alt}
										loading="lazy"
										class="h-full w-full rounded-container object-cover" />
								</li>
							{/each}
						</ul>
					</section>
				{/if}
			</Tabs.Content>
		{/each}
	</Tabs>
</section>

<Dialog
	open={!!openTalk}
	onOpenChange={(details) => !details.open && closeTalk()}
	initialFocusEl={() => document.querySelector('.vt-talk-dialog [data-part="close-trigger"]')}>
	<Portal>
		<Dialog.Backdrop class="fixed inset-0 z-40 bg-surface-950/60" />
		<Dialog.Positioner class="fixed inset-0 z-50 flex items-center justify-center p-4">
			<Dialog.Content
				class="vt-talk-dialog max-h-full w-full max-w-2xl space-y-4 overflow-y-auto card bg-surface-50-950 p-6 shadow-xl dark:border dark:border-surface-500">
				<div class="flex items-start justify-between gap-4">
					<Dialog.Title class="h3">{openTalk?.title}</Dialog.Title>
					<div class="flex shrink-0 items-center gap-2">
						{#if openTalk}{@render copyLinkButton(openTalk, openTalk.year)}{/if}
						<Dialog.CloseTrigger
							class="btn-icon cursor-pointer rounded-full preset-tonal hover:preset-filled-surface-950-50 focus-visible:preset-filled-surface-950-50"
							aria-label="Close"
							aria-keyshortcuts="Escape"
							title="Close (Esc)">
							<svg
								viewBox="0 0 {xmark.width} {xmark.height}"
								fill="currentColor"
								aria-hidden="true"
								focusable="false"
								class="size-4"
								xmlns="http://www.w3.org/2000/svg">
								<path d={xmark.svgPathData} />
							</svg>
						</Dialog.CloseTrigger>
					</div>
				</div>
				<p class="font-semibold text-secondary-700-300">
					{openTalk?.speaker} · DDD South West {openTalk?.year}
				</p>
				<Dialog.Description class="whitespace-pre-wrap">{openTalk?.description}</Dialog.Description>
				{#each openSpeakers as speaker (speaker.name)}
					<section
						class="space-y-3 border-t border-surface-300-700 pt-4"
						aria-label="About {speaker.name}">
						<div class="flex items-center gap-4">
							{#if speaker.photo}
								<div class="size-20 shrink-0 overflow-hidden rounded-full">
									<enhanced:img
										src={picture(speaker.photo)}
										alt=""
										class="size-full object-cover" />
								</div>
							{/if}
							<div>
								<h4 class="h5">{speaker.name}</h4>
								<a href={directoryHref(speaker.id)} class="anchor text-sm">
									All talks by {speaker.name}
								</a>
								{#if speaker.tagline}
									<p class="text-sm font-semibold text-secondary-700-300">{speaker.tagline}</p>
								{/if}
							</div>
						</div>
						{#if speaker.bio}
							<p class="whitespace-pre-wrap">{speaker.bio}</p>
						{/if}
					</section>
				{/each}
				<!-- Touch screens have no Esc key, and tapping outside is the norm there. -->
				<p class="hidden text-sm text-surface-700-300 pointer-fine:block">
					Press <kbd class="kbd">Esc</kbd> or click outside to close.
				</p>
			</Dialog.Content>
		</Dialog.Positioner>
	</Portal>
</Dialog>
