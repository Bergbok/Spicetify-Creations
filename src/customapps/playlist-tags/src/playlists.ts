import { useEffect, useState } from 'react';
import { getFolderPlaylists, getPlaylistItems, platform } from '@/lib/platform.ts';
import { type SortOrder, useMetadataCache, useTracklistCache } from './settings.ts';
import {
	cachePlaylist,
	cacheTracklist,
	getCachedPlaylist,
	getCachedTracklist,
	toPlaylistId,
	toPlaylistUri
} from './storage.ts';

export interface PlaylistSummary {
	id: string;
	uri: string;
	name: string;
	description: string;
	image?: string;
}

/** drops the in-memory cache of every bundle */
export const CACHE_CLEARED_EVENT = 'playlist-tags:cache-cleared';

const loaded = new Map<string, Promise<PlaylistSummary | undefined>>();
window.addEventListener(CACHE_CLEARED_EVENT, () => loaded.clear());

function toPlainText(html: string): string {
	return new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '';
}

async function loadPlaylist(id: string): Promise<PlaylistSummary | undefined> {
	const uri = toPlaylistUri(id);
	const cached = useMetadataCache.get() ? await getCachedPlaylist(id) : undefined;
	if (cached) return { uri, ...cached };

	try {
		const metadata = await platform().PlaylistAPI.getMetadata(uri);
		const summary = {
			id,
			name: metadata.name,
			description: toPlainText(metadata.description ?? ''),
			image: metadata.images?.[0]?.url
		};
		if (useMetadataCache.get()) await cachePlaylist(summary);
		return { uri, ...summary };
	} catch (error) {
		// e.g. deleted or private playlists
		console.warn(`[playlist-tags] Couldn't load ${uri}`, error);
		loaded.delete(id);
		return undefined;
	}
}

async function getPlaylists(ids: string[]): Promise<PlaylistSummary[]> {
	const playlists = await Promise.all(
		ids.map((id) => {
			let playlist = loaded.get(id);
			if (!playlist) loaded.set(id, (playlist = loadPlaylist(id)));
			return playlist;
		})
	);
	return playlists.filter((playlist) => playlist !== undefined);
}

/** `undefined` ids are still loading */
export function usePlaylists(ids: string[] | undefined): { playlists: PlaylistSummary[]; loading: boolean } {
	const [state, setState] = useState<{ ids: string[]; playlists: PlaylistSummary[] }>();

	useEffect(() => {
		if (!ids) return;
		let cancelled = false;
		void getPlaylists(ids).then((playlists) => !cancelled && setState({ ids, playlists }));
		return () => {
			cancelled = true;
		};
	}, [ids]);

	return { playlists: state?.playlists ?? [], loading: !ids || state?.ids !== ids };
}

export async function getUntaggedPlaylistIds(tagged: Set<string>): Promise<string[]> {
	const library = getFolderPlaylists(await platform().RootlistAPI.getContents());
	return library.map((playlist) => toPlaylistId(playlist.uri)).filter((id) => !tagged.has(id));
}

/** descriptions starting with a year come first, chronologically */
function compareDescriptions(a: PlaylistSummary, b: PlaylistSummary): number {
	const year = (playlist: PlaylistSummary) =>
		/^\d{4}/.test(playlist.description) ? Number(playlist.description.slice(0, 4)) : Infinity;
	return year(a) - year(b) || a.description.localeCompare(b.description);
}

function hasCover(playlist: PlaylistSummary): boolean {
	return !!playlist.image && !playlist.image.startsWith('spotify:mosaic:');
}

export function sortPlaylists(playlists: PlaylistSummary[], order: SortOrder): PlaylistSummary[] {
	const byName = (a: PlaylistSummary, b: PlaylistSummary) => a.name.localeCompare(b.name);
	const sorted = [...playlists];

	switch (order) {
		case 'title-asc':
			return sorted.sort(byName);
		case 'title-desc':
			return sorted.sort((a, b) => byName(b, a));
		case 'description-asc':
			return sorted.sort(compareDescriptions);
		case 'description-desc':
			return sorted.sort((a, b) => compareDescriptions(b, a));
		case 'no-cover-first':
			return sorted.sort((a, b) => Number(hasCover(a)) - Number(hasCover(b)) || byName(a, b));
	}
}

async function getTrackUris(id: string): Promise<string[]> {
	const cached = useTracklistCache.get() ? await getCachedTracklist(id) : undefined;
	if (cached) return cached;

	const items = await getPlaylistItems(toPlaylistUri(id));
	const uris = items.filter((item) => item.isPlayable !== false).map((item) => item.uri);
	if (useTracklistCache.get()) await cacheTracklist(id, uris);
	return uris;
}

export async function playPlaylists(ids: string[], shuffle: boolean): Promise<void> {
	if (ids.length === 0) return;
	Spicetify.showNotification(`Loading tracks from ${ids.length} playlist${ids.length === 1 ? '' : 's'}…`);

	const results = await Promise.allSettled(ids.map(getTrackUris));
	const uris = [...new Set(results.flatMap((result) => (result.status === 'fulfilled' ? result.value : [])))];
	if (uris.length === 0) return Spicetify.showNotification('No playable tracks found', true);

	if (shuffle) {
		for (let i = uris.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[uris[i], uris[j]] = [uris[j]!, uris[i]!];
		}
	}

	await platform().PlayerAPI.clearQueue();
	await Spicetify.addToQueue(uris.map((uri) => ({ uri })));
	Spicetify.Player.next();
	Spicetify.Player.play();
	Spicetify.showNotification(`Queued ${uris.length} tracks`);
}
