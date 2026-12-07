// exports are `{ "<playlist id>": ["tag", ...] }`, v1 exported `tags:<playlist id> === ["tag", ...]` lines

const LEGACY_LINE = /^(?:tags:)?(?:spotify:playlist:)?([A-Za-z0-9]+)\s*===\s*(\[.*\])$/;
const PLAYLIST_ID = /^(?:spotify:playlist:)?([A-Za-z0-9]+)$/;

export interface ParsedExport {
	tagsById: Map<string, string[]>;
	skipped: number;
}

export function formatExport(playlists: { id: string; tags: string[] }[]): string {
	return JSON.stringify(Object.fromEntries(playlists.map(({ id, tags }) => [id, tags])), undefined, '\t');
}

function toTags(value: unknown): string[] | undefined {
	if (Array.isArray(value)) return value.filter((tag): tag is string => typeof tag === 'string');
}

export function parseTagArray(json: string): string[] | undefined {
	try {
		return toTags(JSON.parse(json));
	} catch {}
}

function add(tagsById: Map<string, string[]>, id: string, tags: string[]) {
	tagsById.set(id, [...new Set([...(tagsById.get(id) ?? []), ...tags])]);
}

function parseJsonExport(exported: string): ParsedExport {
	let parsed: unknown;
	try {
		parsed = JSON.parse(exported);
	} catch (error) {
		throw new Error(`not valid JSON (${error instanceof Error ? error.message : String(error)})`);
	}
	if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
		throw new Error('expected an object of tags by playlist id');
	}

	const tagsById = new Map<string, string[]>();
	let skipped = 0;
	for (const [key, value] of Object.entries(parsed)) {
		const id = PLAYLIST_ID.exec(key)?.[1];
		const tags = toTags(value);
		if (id && tags?.length) add(tagsById, id, tags);
		else skipped++;
	}
	return { tagsById, skipped };
}

function parseLegacyExport(exported: string): ParsedExport {
	const tagsById = new Map<string, string[]>();
	let skipped = 0;

	for (const line of exported.split(/\r?\n/)) {
		if (!line.trim()) continue;
		const [, id, json] = LEGACY_LINE.exec(line.trim()) ?? [];
		// v1 also stored its index of tagged playlists under tags:taggedPlaylistURIs
		const tags = id && id !== 'taggedPlaylistURIs' && json ? parseTagArray(json) : undefined;
		if (tags?.length) add(tagsById, id!, tags);
		else skipped++;
	}

	return { tagsById, skipped };
}

export function parseExport(exported: string): ParsedExport {
	const text = exported.replace(/^﻿/, '').trim();
	return text.startsWith('{') ? parseJsonExport(text) : parseLegacyExport(text);
}
