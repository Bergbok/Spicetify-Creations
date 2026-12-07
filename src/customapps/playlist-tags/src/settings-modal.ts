import * as settings from './settings.ts';
import { massTag } from './mass-tagging.ts';
import { pickTextFile } from '@/lib/dom.ts';
import { CACHE_CLEARED_EVENT } from './playlists.ts';
import { action, openSettings, type SettingsSection } from '@/lib/settings.tsx';
import {
	clearAllTags,
	clearCache,
	countTags,
	describeStorageUsage,
	exportTags,
	getTaggedPlaylists,
	importTags,
	removeTagsEverywhere
} from './storage.ts';

export const SETTINGS_TITLE = 'Playlist Tags';

async function copy(text: string, message: string) {
	await navigator.clipboard.writeText(text);
	Spicetify.showNotification(message);
}

async function importFrom(text: string | undefined) {
	if (text === undefined) return;
	if (!text.trim()) throw new Error('nothing to import');

	const { imported, skipped } = await importTags(text);
	if (imported === 0) throw new Error('no tags found, expected an export like {"<playlist id>": ["tag"]}');
	Spicetify.showNotification(
		`Imported tags for ${imported} playlists${skipped ? `, skipped ${skipped} unreadable entries` : ''}`,
		false,
		5000
	);
}

async function removeMatchingTags() {
	const pattern = settings.removalPattern.get();
	const maxUses = settings.removalMaxUses.get();
	if (!pattern && maxUses === 0) return Spicetify.showNotification('Enter a pattern or usage count first', true);

	let regex: RegExp;
	try {
		regex = new RegExp(pattern);
	} catch {
		return Spicetify.showNotification('Invalid regular expression', true);
	}

	const counts = countTags(await getTaggedPlaylists());
	const affected = await removeTagsEverywhere(
		(tag) => regex.test(tag) && (maxUses === 0 || (counts.get(tag) ?? 0) < maxUses)
	);
	Spicetify.showNotification(`Removed tags from ${affected} playlists`);
}

async function clearPlaylistCache(cache: 'metadata' | 'tracklists') {
	const cleared = await clearCache(cache);
	window.dispatchEvent(new Event(CACHE_CLEARED_EVENT));
	Spicetify.showNotification(`Cleared ${cleared} cached playlists`);
}

export const sections: SettingsSection[] = [
	{
		title: 'Search',
		items: [settings.matchMode, settings.sortOrder]
	},
	{
		title: 'Tabs',
		items: [settings.showAllTagsTab, settings.showTaggedTab, settings.showUntaggedTab, settings.showReadmeTab]
	},
	{
		title: 'Import / Export',
		items: [
			action({
				label: 'Import tags from clipboard',
				description: 'Merged into your existing tags',
				button: 'Import',
				onClick: async () => importFrom(await navigator.clipboard.readText())
			}),
			action({
				label: 'Import tags from a file',
				description: 'e.g. a JSON file of exported tags, or a v1 export',
				button: 'Choose file',
				onClick: async () => importFrom(await pickTextFile())
			}),
			action({
				label: 'Export tags to clipboard',
				button: 'Export',
				onClick: async () =>
					copy(await exportTags(settings.excludeLocalFilesFromExport.get()), 'Tags copied to clipboard')
			}),
			settings.excludeLocalFilesFromExport
		]
	},
	{
		title: 'Cache',
		items: [
			settings.useTracklistCache,
			settings.useMetadataCache,
			action({
				label: 'Clear tracklist cache',
				button: 'Clear',
				onClick: () => clearPlaylistCache('tracklists')
			}),
			action({
				label: 'Clear metadata cache',
				description: 'Needed to see renamed playlists or changed covers',
				button: 'Clear',
				onClick: () => clearPlaylistCache('metadata')
			})
		]
	},
	{
		title: 'Mass Tagging',
		items: [
			action({
				label: 'Add [year:<year>] to playlists whose description starts with a year',
				button: 'Add',
				onClick: () => massTag('year')
			}),
			action({
				label: 'Add [contains-local-files] to playlists with local files',
				button: 'Add',
				onClick: () => massTag('local-files')
			}),
			action({
				label: 'Add [unplayable] to unplayable playlists',
				button: 'Add',
				onClick: () => massTag('unplayable')
			}),
			action({ label: 'Add [by:<creator>] to all playlists', button: 'Add', onClick: () => massTag('creator') }),
			action({
				label: 'Add [artist:<artist>] to all playlists',
				button: 'Add',
				onClick: () => massTag('artists')
			}),
			settings.excludeNonLatinArtists,
			settings.variousArtistsThreshold
		]
	},
	{
		title: 'Mass Removal',
		items: [
			settings.removalPattern,
			settings.removalMaxUses,
			action({
				label: 'Remove matching tags',
				button: 'Remove',
				confirm: 'Are you sure?',
				danger: true,
				onClick: removeMatchingTags
			}),
			action({
				label: 'Remove all tags',
				description: 'Export them first if you might want them back',
				button: 'Remove all',
				confirm: 'Are you sure?',
				danger: true,
				onClick: async () => {
					await clearAllTags();
					Spicetify.showNotification('Removed all tags');
				}
			})
		]
	},
	{
		title: 'Miscellaneous',
		items: [
			action({
				label: 'Copy tag counts',
				button: 'Copy',
				onClick: async () =>
					copy(
						[...countTags(await getTaggedPlaylists())]
							.sort((a, b) => b[1] - a[1])
							.map(([tag, count]) => `${tag}: ${count}`)
							.join('\n'),
						'Tag counts copied to clipboard'
					)
			}),
			action({
				label: 'Copy storage usage',
				button: 'Copy',
				onClick: async () => copy(await describeStorageUsage(), 'Storage usage copied to clipboard')
			})
		]
	}
];

export function openPlaylistTagsSettings(): void {
	openSettings(SETTINGS_TITLE, sections);
}
