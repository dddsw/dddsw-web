import type { PageLoad } from './$types';

/** Heading shown in the banner by the (content) layout. */
export const load: PageLoad = () => ({
	title: 'Post builder',
	lead: 'Put your words on one of our backgrounds and download the image, ready to post.'
});
