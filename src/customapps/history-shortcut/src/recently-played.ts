import { sleep } from '@/lib/spicetify.ts';

/** the app's route, matches the folder name in Spicetify's CustomApps folder */
export const ROUTE = '/history-shortcut';

const QUEUE_BUTTON = 'button[data-restore-focus-key="queue"]';

/** the queue panel has "Queue" and "Recently played" tabs, matched by Spotify's own (localized) label */
function findRecentlyPlayedTab(): HTMLElement | undefined {
	const translated = Spicetify.Locale?.get('view.recently-played');
	const label = typeof translated === 'string' ? translated : 'Recently played';
	return [...document.querySelectorAll<HTMLElement>('[role="tab"]')].find((tab) => tab.textContent?.trim() === label);
}

/** opens the queue panel on its "Recently played" tab, or closes the panel if that's already showing */
export async function toggleRecentlyPlayed(): Promise<void> {
	const queueButton = document.querySelector<HTMLElement>(QUEUE_BUTTON);
	if (!queueButton) return Spicetify.showNotification("History Shortcut: couldn't find the queue button", true);

	const queueOpen = queueButton.dataset.active === 'true';
	if (queueOpen && findRecentlyPlayedTab()?.getAttribute('aria-selected') === 'true') return queueButton.click();
	if (!queueOpen) queueButton.click();

	for (let waited = 0; waited < 3000; waited += 50) {
		const tab = findRecentlyPlayedTab();
		if (tab) {
			if (tab.getAttribute('aria-selected') !== 'true') tab.click();
			return;
		}
		await sleep(50);
	}

	Spicetify.showNotification("History Shortcut: couldn't find the Recently played tab", true);
}
