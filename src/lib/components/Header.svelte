<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { event } from '#lib/eventDetails.ts';
	import { initPreview, preview } from '#lib/featured.svelte.ts';
	import { resolveFeatured } from '#lib/featured.ts';
	import { visibleNav } from '#lib/navigation.ts';
	import { Popover, Portal } from '@skeletonlabs/skeleton-svelte';
	import Container from './Container.svelte';
	import Cow from './Cow.svelte';
	import ThemeToggle from './ThemeToggle.svelte';
	import FeaturedLink from './FeaturedLink.svelte';

	// Nav highlights: the current page is a solid orange pill (like the selected year tab); hovering
	// any other link flips it to the standard contrasting navy (white in dark mode).
	const CURRENT = 'preset-filled-primary-500';
	const HOVER = 'hover:preset-filled-surface-950-50 focus-visible:preset-filled-surface-950-50';

	let menuOpen = $state(false);

	// The featured button follows the current milestone (tickets, session voting or the call for
	// papers) and is absent when none is open. `?preview=tickets|voting|cfp|none|off` overrides it
	// for testing.
	onMount(initPreview);
	const featured = $derived(resolveFeatured(preview.featured));
	const navItems = $derived(visibleNav(preview));
	const isPreview = $derived(preview.featured !== null);

	function isCurrent(href: string) {
		return page.url.pathname === href || page.url.pathname.startsWith(`${href}/`);
	}

	// Shared with app.css's scroll-padding-top, so scrolled-to content clears the header even when
	// the nav wraps onto a second line.
	let headerHeight = $state(0);
	$effect(() => {
		if (headerHeight)
			document.documentElement.style.setProperty('--header-height', `${headerHeight}px`);
	});

	function closeMenu() {
		menuOpen = false;
	}
</script>

<header bind:clientHeight={headerHeight} class="sticky top-0 z-30">
	<!-- The background is its own layer so view transitions can keep it still under the moving pill. -->
	<div
		aria-hidden="true"
		class="vt-header-bg absolute inset-0 -z-10 border-b border-surface-200-800 bg-surface-50-950/90 backdrop-blur">
	</div>
	<!-- max-[359px]: sizes keep the header within the narrowest phones (320px) without scrolling sideways. -->
	<Container class="vt-header flex items-center justify-between gap-2 py-3 sm:gap-4">
		<a
			href="/"
			class="group -mx-2 flex shrink-0 items-center gap-2 rounded-base sm:gap-3 px-2 py-1 no-underline hover:preset-filled-surface-950-50 focus-visible:preset-filled-surface-950-50">
			<Cow class="wobble h-10 w-auto text-primary-500 max-[359px]:h-8" />
			<span
				class="font-heading text-xl font-semibold tracking-tight max-[359px]:text-lg sm:text-2xl text-surface-950-50 group-hover:text-surface-50-950 group-focus-visible:text-surface-50-950">
				{event.shortName}<span class="sr-only">{' '}</span><span
					class="text-secondary-700-300 group-hover:text-inherit group-focus-visible:text-inherit">
					{event.year}
				</span><span class="sr-only"> home</span>
			</span>
		</a>

		<nav aria-label="Main" class="hidden md:block">
			<ul class="flex flex-wrap items-center justify-center gap-1">
				{#each navItems as item (item.href)}
					<li>
						<a
							href={item.href}
							class={[
								'relative isolate block rounded-base px-3 py-2 font-semibold whitespace-nowrap no-underline',
								isCurrent(item.href) ? `${CURRENT} bg-transparent!` : HOVER
							]}
							aria-current={isCurrent(item.href) ? 'page' : undefined}>
							<!-- The orange pill is its own element so it can slide between links. -->
							{#if isCurrent(item.href)}
								<span
									aria-hidden="true"
									class="vt-pill absolute inset-0 -z-10 rounded-base bg-primary-500"></span>
							{/if}
							{item.label}
						</a>
					</li>
				{/each}
				{#if featured}
					<li class="ml-2">
						<FeaturedLink {featured} preview={isPreview} class="px-6 py-3" />
					</li>
				{/if}
			</ul>
		</nav>

		<div class="flex shrink-0 items-center gap-2">
			<ThemeToggle />
			<div class="md:hidden">
				<Popover
					open={menuOpen}
					onOpenChange={(details) => (menuOpen = details.open)}
					positioning={{ placement: 'bottom-end' }}>
					<Popover.Trigger
						class="btn cursor-pointer preset-tonal max-[359px]:btn-sm hover:preset-filled-surface-950-50 focus-visible:preset-filled-surface-950-50">
						Menu
					</Popover.Trigger>
					<Portal>
						<Popover.Positioner class="z-50!">
							<Popover.Content
								class="w-56 rounded-container border border-surface-200-800 bg-surface-50-950 p-3 shadow-xl">
								<nav aria-label="Mobile">
									<ul class="flex flex-col gap-1">
										{#each navItems as item (item.href)}
											<li>
												<a
													href={item.href}
													class={[
														'block rounded-base px-3 py-2 font-semibold no-underline',
														isCurrent(item.href) ? CURRENT : `text-inherit ${HOVER}`
													]}
													aria-current={isCurrent(item.href) ? 'page' : undefined}
													onclick={closeMenu}>
													{item.label}
												</a>
											</li>
										{/each}
										{#if featured}
											<li class="mt-1">
												<FeaturedLink
													{featured}
													preview={isPreview}
													class="w-full px-6 py-3"
													onclick={closeMenu} />
											</li>
										{/if}
									</ul>
								</nav>
							</Popover.Content>
						</Popover.Positioner>
					</Portal>
				</Popover>
			</div>
		</div>
	</Container>
</header>
