import { type DBSchema, type IDBPDatabase, openDB } from 'idb';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { formatExport, parseExport, parseTagArray } from './schema.ts';

export interface TaggedPlaylist {
	/** without `spotify:playlist:` */
	id: string;
	tags: string[];
}

export interface CachedPlaylist {
	id: string;
	name: string;
	description: string;
	image?: string;
}

interface Schema extends DBSchema {
	playlists: { key: string; value: TaggedPlaylist; indexes: { tags: string } };
	metadataCache: { key: string; value: CachedPlaylist };
	tracklistCache: { key: string; value: { id: string; uris: string[] } };
}

// Dexie, used during development, created `version(1)` as 10
const DATABASE_VERSION = 10;

let database: Promise<IDBPDatabase<Schema>> | undefined;

/** opened on first use, so failures surface where they can be shown */
function getDatabase(): Promise<IDBPDatabase<Schema>> {
	database ??= openDB<Schema>('playlist-tags', DATABASE_VERSION, {
		upgrade(db) {
			if (!db.objectStoreNames.contains('playlists')) {
				db.createObjectStore('playlists', { keyPath: 'id' }).createIndex('tags', 'tags', { multiEntry: true });
			}
			if (!db.objectStoreNames.contains('metadataCache'))
				db.createObjectStore('metadataCache', { keyPath: 'id' });
			if (!db.objectStoreNames.contains('tracklistCache'))
				db.createObjectStore('tracklistCache', { keyPath: 'id' });
		},
		// another bundle wants to upgrade
		blocking() {
			void database?.then((db) => db.close());
			database = undefined;
		}
	});
	return database;
}

// keeps the app and extension bundles in sync, it doesn't deliver to the sender
const channel = new BroadcastChannel('playlist-tags');
const listeners = new Set<() => void>();
let revision = 0;

function onChange() {
	revision++;
	for (const listener of listeners) listener();
}

channel.addEventListener('message', onChange);

function notifyChange() {
	onChange();
	channel.postMessage('changed');
}

function subscribe(listener: () => void): () => void {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

/** re-runs `query` whenever tags change, throws its errors during render for error boundaries */
function useStoredValue<T>(query: () => Promise<T>, key: string): T | undefined {
	const current = useSyncExternalStore(subscribe, () => revision);
	const [result, setResult] = useState<{ key: string; value?: T; error?: unknown }>();

	useEffect(() => {
		let cancelled = false;
		query().then(
			(value) => !cancelled && setResult({ key, value }),
			(error: unknown) => !cancelled && setResult({ key, error })
		);
		return () => {
			cancelled = true;
		};
		// the query is expected to only depend on the key
		// oxlint-disable-next-line react-hooks/exhaustive-deps
	}, [key, current]);

	if (result?.error !== undefined) throw result.error;
	return result?.key === key ? result.value : undefined;
}

export function toPlaylistId(uri: string): string {
	return uri.replace(/^spotify:playlist:/, '');
}

export function toPlaylistUri(id: string): string {
	return `spotify:playlist:${id}`;
}

export function parseTags(input: string): string[] {
	return [...new Set(input.split(/\s+/).filter(Boolean))];
}

/** [bracketed:tags] after regular ones */
export function compareTags(a: string, b: string): number {
	return Number(a.startsWith('[')) - Number(b.startsWith('[')) || a.localeCompare(b);
}

export function countTags(playlists: TaggedPlaylist[]): Map<string, number> {
	const counts = new Map<string, number>();
	for (const { tags } of playlists) for (const tag of tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
	return counts;
}

export async function getTaggedPlaylists(): Promise<TaggedPlaylist[]> {
	return (await getDatabase()).getAll('playlists');
}

export function useTaggedPlaylists(): TaggedPlaylist[] | undefined {
	return useStoredValue(getTaggedPlaylists, '');
}

export function usePlaylistTags(id: string): string[] | undefined {
	return useStoredValue(async () => (await (await getDatabase()).get('playlists', id))?.tags ?? [], id);
}

/** playlists left without tags are deleted */
async function updateTags(ids: Iterable<string>, update: (tags: string[], id: string) => string[]): Promise<void> {
	const db = await getDatabase();
	const tx = db.transaction('playlists', 'readwrite');
	const unique = [...new Set(ids)];
	const existing = await Promise.all(unique.map((id) => tx.store.get(id)));
	const writes: Promise<unknown>[] = [];

	unique.forEach((id, i) => {
		const current = existing[i]?.tags ?? [];
		const tags = update(current, id);
		if (tags.length === current.length && tags.every((tag, j) => tag === current[j])) return;
		writes.push(tags.length > 0 ? tx.store.put({ id, tags }) : tx.store.delete(id));
	});

	await Promise.all([...writes, tx.done]);
	if (writes.length > 0) notifyChange();
}

export function addTags(ids: string[], tags: string[]): Promise<void> {
	return updateTags(ids, (current) => [...new Set([...current, ...tags])]);
}

export function mergeTags(tagsById: Map<string, string[]>): Promise<void> {
	return updateTags(tagsById.keys(), (current, id) => [...new Set([...current, ...(tagsById.get(id) ?? [])])]);
}

export function removeTag(id: string, tag: string): Promise<void> {
	return updateTags([id], (current) => current.filter((existing) => existing !== tag));
}

/** returns how many playlists had tags removed */
export async function removeTagsEverywhere(shouldRemove: (tag: string) => boolean): Promise<number> {
	const affected = (await getTaggedPlaylists()).filter(({ tags }) => tags.some(shouldRemove)).map(({ id }) => id);
	await updateTags(affected, (current) => current.filter((tag) => !shouldRemove(tag)));
	return affected.length;
}

export async function clearAllTags(): Promise<void> {
	await (await getDatabase()).clear('playlists');
	notifyChange();
}

export async function exportTags(excludeLocalFiles: boolean): Promise<string> {
	const playlists = await getTaggedPlaylists();
	return formatExport(
		playlists.filter(({ tags }) => !(excludeLocalFiles && tags.includes('[contains-local-files]')))
	);
}

export async function importTags(exported: string): Promise<{ imported: number; skipped: number }> {
	const { tagsById, skipped } = parseExport(exported);
	await mergeTags(tagsById);
	return { imported: tagsById.size, skipped };
}

/** v1 stored a `tags:<id>` localStorage key per playlist, its caches are dropped */
export async function migrateLegacyStorage(): Promise<void> {
	const keys = Object.keys(localStorage).filter((key) => key.startsWith('tags:'));
	if (keys.length === 0) return;

	const legacy = new Map<string, string[]>();
	for (const key of keys) {
		const id = key.slice('tags:'.length);
		if (id.includes(':') || id === 'taggedPlaylistURIs') continue;
		const tags = parseTagArray(localStorage.getItem(key) ?? '');
		if (tags?.length) legacy.set(id, tags);
	}

	await mergeTags(legacy);
	for (const key of keys) localStorage.removeItem(key);
	console.info(`[playlist-tags] Moved tags of ${legacy.size} playlists from localStorage to IndexedDB`);
}

export async function getCachedPlaylist(id: string): Promise<CachedPlaylist | undefined> {
	return (await getDatabase()).get('metadataCache', id);
}

export async function cachePlaylist(playlist: CachedPlaylist): Promise<void> {
	await (await getDatabase()).put('metadataCache', playlist);
}

export async function getCachedTracklist(id: string): Promise<string[] | undefined> {
	return (await (await getDatabase()).get('tracklistCache', id))?.uris;
}

export async function cacheTracklist(id: string, uris: string[]): Promise<void> {
	await (await getDatabase()).put('tracklistCache', { id, uris });
}

export async function clearCache(cache: 'metadata' | 'tracklists'): Promise<number> {
	const db = await getDatabase();
	const store = cache === 'metadata' ? 'metadataCache' : 'tracklistCache';
	const count = await db.count(store);
	await db.clear(store);
	return count;
}

export async function describeStorageUsage(): Promise<string> {
	const db = await getDatabase();
	const playlists = await db.getAll('playlists');
	const { usage, quota } = (await navigator.storage?.estimate?.()) ?? {};
	const megabytes = (bytes = 0) => `${(bytes / 1024 ** 2).toFixed(2)} MB`;

	return [
		`Tagged playlists: ${playlists.length}`,
		`Unique tags: ${countTags(playlists).size}`,
		`Cached playlists: ${await db.count('metadataCache')}`,
		`Cached tracklists: ${await db.count('tracklistCache')}`,
		`Spotify storage used: ${megabytes(usage)} of ${megabytes(quota)}`
	].join('\n');
}
