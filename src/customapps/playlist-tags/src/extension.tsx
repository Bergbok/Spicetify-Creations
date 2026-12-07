import { version } from '../package.json';
import { openTagDialog } from './tag-dialog.tsx';
import { checkForUpdate } from '@/lib/update-check.ts';
import { watchPlaylistPages } from './playlist-page.tsx';
import { registerSettingsMenuItem } from '@/lib/settings.tsx';
import { waitFor, waitForPlatform } from '@/lib/spicetify.ts';
import { SETTINGS_TITLE, sections } from './settings-modal.ts';
import { migrateLegacyStorage, toPlaylistId } from './storage.ts';
import { getFolderPlaylists, platform, type RootlistFolder } from '@/lib/platform.ts';

function findFolder(folder: RootlistFolder, uri: string): RootlistFolder | undefined {
	if (folder.uri === uri) return folder;
	for (const item of folder.items) {
		const found = item.type === 'folder' ? findFolder(item as RootlistFolder, uri) : undefined;
		if (found) return found;
	}
}

async function tagSelection(uris: string[]) {
	const rootlist = uris.some((uri) => Spicetify.URI.isFolder(uri))
		? await platform().RootlistAPI.getContents()
		: undefined;
	const playlistUris = uris.flatMap((uri) => {
		if (!Spicetify.URI.isFolder(uri)) return [uri];
		const folder = rootlist && findFolder(rootlist, uri);
		return folder ? getFolderPlaylists(folder).map((playlist) => playlist.uri) : [];
	});

	openTagDialog([...new Set(playlistUris.map(toPlaylistId))]);
}

async function registerContextMenuItem() {
	const ContextMenu = await waitFor(() => Spicetify.ContextMenu);
	new ContextMenu.Item(
		'Add tags',
		(uris) => void tagSelection(uris),
		(uris) =>
			uris.length > 0 && uris.every((uri) => Spicetify.URI.isPlaylistV1OrV2(uri) || Spicetify.URI.isFolder(uri)),
		'plus-alt'
	).register();
}

async function main() {
	await migrateLegacyStorage().catch((error) => {
		console.error('[playlist-tags] Moving tags to IndexedDB failed, they were left in localStorage', error);
		Spicetify.showNotification("Playlist Tags couldn't move your tags to its new storage, see DevTools", true);
	});
	watchPlaylistPages(await waitForPlatform('History'));
	void registerContextMenuItem();
	void registerSettingsMenuItem(SETTINGS_TITLE, sections);
	void checkForUpdate('playlist-tags', version, 'Playlist Tags');
}

void main();
