import { waitFor } from '@/lib/spicetify.ts';
import { number, registerSettingsMenuItem, toggle } from '@/lib/settings.tsx';

const minDuration = number({
	key: 'auto-skip-tracks-by-length.min-track-length',
	label: 'Minimum duration',
	description: 'Tracks shorter than this many seconds are skipped',
	default: 10,
	min: 0
});
const skipLongTracks = toggle({
	key: 'auto-skip-tracks-by-length.skip-tracks-over-max-length',
	label: 'Skip long tracks',
	default: true
});
const maxDuration = number({
	key: 'auto-skip-tracks-by-length.max-track-length',
	label: 'Maximum duration',
	description: 'Tracks longer than this many seconds are skipped, if enabled above',
	default: 720,
	min: 0
});

function shouldSkip({ item, duration }: Spicetify.PlayerState): boolean {
	// only music, skipping podcast episodes for being long isn't useful
	if (!item || item.type === 'episode' || item.type === 'ad') return false;

	const seconds = (item.duration?.milliseconds ?? duration) / 1000;
	if (!seconds) return false;

	return seconds < minDuration.get() || (skipLongTracks.get() && seconds > maxDuration.get());
}

async function main() {
	void registerSettingsMenuItem('Auto Skip Tracks by Duration', [
		{ title: 'Auto Skip', items: [minDuration, skipLongTracks, maxDuration] }
	]);

	const Player = await waitFor(() => typeof Spicetify.Player?.addEventListener === 'function' && Spicetify.Player);
	Player.addEventListener('songchange', (event) => {
		if (event?.data && shouldSkip(event.data)) Player.next();
	});
}

void main();
