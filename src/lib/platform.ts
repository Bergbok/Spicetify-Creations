// Spotify doesn't document these, they only cover what's used here

export interface HistoryLocation {
	pathname: string;
	search: string;
	hash: string;
	state: unknown;
}

export interface History {
	location: HistoryLocation;
	entries: HistoryLocation[];
	index?: number;
	push(to: string | Partial<HistoryLocation>, state?: unknown): void;
	replace(to: string | Partial<HistoryLocation>, state?: unknown): void;
	goBack(): void;
	/** read {@link location} in the listener, its arguments differ between Spotify versions */
	listen(listener: () => void): () => void;
}

export interface LocalStorageAPI {
	getItem(key: string): unknown;
	setItem(key: string, value: unknown): void;
}

export interface PlayerAPI {
	clearQueue(): Promise<void>;
}

export interface Image {
	url: string;
}

export interface User {
	uri: string;
	displayName: string;
	images: Image[];
}

export interface PlaylistMetadata {
	type: 'playlist';
	uri: string;
	name: string;
	description: string;
	images: Image[];
	owner: User;
	totalLength: number;
	canPlay: boolean;
}

export interface PlaylistItem {
	type: string;
	uri: string;
	name: string;
	isLocal: boolean;
	isPlayable: boolean;
	artists?: { uri: string; name: string }[];
}

export interface PlaylistContents {
	items: (PlaylistItem | null)[];
	offset: number;
	limit: number;
	totalLength: number;
}

export interface PlaylistAPI {
	getMetadata(uri: string): Promise<PlaylistMetadata>;
	getContents(uri: string, options?: { offset?: number; limit?: number }): Promise<PlaylistContents>;
}

export interface RootlistPlaylist {
	type: 'playlist';
	uri: string;
	name: string;
}

export interface RootlistFolder {
	type: 'folder';
	uri: string;
	name: string;
	items: (RootlistPlaylist | RootlistFolder | { type: string; uri: string })[];
}

export interface RootlistAPI {
	getContents(): Promise<RootlistFolder>;
}

export interface Platform {
	History: History;
	LocalStorageAPI: LocalStorageAPI;
	PlayerAPI: PlayerAPI;
	PlaylistAPI: PlaylistAPI;
	RootlistAPI: RootlistAPI;
}

export function platform(): Platform {
	return Spicetify.Platform;
}

/** `getContents` doesn't reliably return everything without paging */
export async function getPlaylistItems(uri: string): Promise<PlaylistItem[]> {
	const items: PlaylistItem[] = [];

	for (let offset = 0; ;) {
		const page = await platform().PlaylistAPI.getContents(uri, { offset, limit: 500 });
		for (const item of page.items) if (item) items.push(item);
		offset += page.items.length;
		if (page.items.length === 0 || offset >= page.totalLength) return items;
	}
}

export function getFolderPlaylists(folder: RootlistFolder): RootlistPlaylist[] {
	return folder.items.flatMap((item) => {
		if (item.type === 'playlist') return [item as RootlistPlaylist];
		if (item.type === 'folder') return getFolderPlaylists(item as RootlistFolder);
		return [];
	});
}
