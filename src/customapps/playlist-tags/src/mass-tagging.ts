import { getTaggedPlaylists, mergeTags, toPlaylistId } from './storage.ts';
import { excludeNonLatinArtists, variousArtistsThreshold } from './settings.ts';
import { getFolderPlaylists, getPlaylistItems, platform } from '@/lib/platform.ts';

export type MassTagOperation = 'year' | 'local-files' | 'unplayable' | 'creator' | 'artists';

const NON_LATIN = /[^ -׀℀-⅏“”’・€]/u;
const VARIOUS_ARTISTS = new Set(['Various-Artists', 'Various', 'V.A.', 'V-A', 'VA']);

const hasTagStartingWith = (tags: string[], prefix: string) => tags.some((tag) => tag.startsWith(prefix));

/** the tags to add to a playlist */
const operations: Record<MassTagOperation, (uri: string, tags: string[]) => Promise<string[]>> = {
	async 'year'(uri, tags) {
		if (hasTagStartingWith(tags, '[year:')) return [];
		const year = /^\d{4}/.exec((await platform().PlaylistAPI.getMetadata(uri)).description)?.[0];
		return year ? [`[year:${year}]`] : [];
	},

	async 'local-files'(uri, tags) {
		if (tags.includes('[contains-local-files]')) return [];
		const items = await getPlaylistItems(uri);
		return items.some((item) => item.isLocal) ? ['[contains-local-files]'] : [];
	},

	async 'unplayable'(uri, tags) {
		if (tags.includes('[unplayable]')) return [];
		return (await platform().PlaylistAPI.getMetadata(uri)).canPlay ? [] : ['[unplayable]'];
	},

	async 'creator'(uri, tags) {
		if (hasTagStartingWith(tags, '[by:')) return [];
		const { owner } = await platform().PlaylistAPI.getMetadata(uri);
		return owner?.displayName ? [`[by:${owner.displayName.replaceAll(' ', '-')}]`] : [];
	},

	async 'artists'(uri, tags) {
		if (hasTagStartingWith(tags, '[artist:')) return [];

		let names = (await getPlaylistItems(uri))
			.flatMap((item) => item.artists ?? [])
			.flatMap((artist) => artist.name.split(/,|;| - /))
			.map((name) => name.trim())
			.filter(Boolean);
		if (excludeNonLatinArtists.get()) names = names.filter((name) => !NON_LATIN.test(name));

		const artists = new Set(names.map((name) => name.replaceAll(' ', '-')));
		if (artists.size === 0) return [];
		if (artists.size > variousArtistsThreshold.get()) return ['[artist:VA]'];
		return [...new Set([...artists].map((artist) => `[artist:${VARIOUS_ARTISTS.has(artist) ? 'VA' : artist}]`))];
	}
};

let running = false;

export async function massTag(operation: MassTagOperation): Promise<void> {
	if (running) return Spicetify.showNotification('Already tagging playlists, wait for it to finish', true);
	running = true;

	try {
		const playlists = getFolderPlaylists(await platform().RootlistAPI.getContents());
		const existing = new Map((await getTaggedPlaylists()).map(({ id, tags }) => [id, tags]));
		Spicetify.showNotification(`Processing ${playlists.length} playlists…`);

		const tagsById = new Map<string, string[]>();
		for (const { uri } of playlists) {
			const id = toPlaylistId(uri);
			try {
				// one at a time, to not flood Spotify with requests
				const tags = await operations[operation](uri, existing.get(id) ?? []);
				if (tags.length > 0) tagsById.set(id, tags);
			} catch (error) {
				console.warn(`[playlist-tags] Mass tagging skipped ${uri}`, error);
			}
		}

		await mergeTags(tagsById);
		Spicetify.showNotification(`Added tags to ${tagsById.size} playlists`);
	} finally {
		running = false;
	}
}
