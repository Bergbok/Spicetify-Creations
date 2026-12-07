import { waitForPlatform } from '@/lib/spicetify.ts';
import { ROUTE, toggleRecentlyPlayed } from './recently-played.ts';

/**
 * Spicetify's navigation button calls `History.push('/history-shortcut')`
 * intercepting it toggles the panel without visiting the app's (empty) page, keeping it out of the back/forward stack
 */
async function main() {
	const History = await waitForPlatform('History');
	const push = History.push.bind(History);

	History.push = (...args) => {
		const [to] = args;
		if ((typeof to === 'string' ? to : to.pathname) === ROUTE) return void toggleRecentlyPlayed();
		return push(...args);
	};
}

void main();
