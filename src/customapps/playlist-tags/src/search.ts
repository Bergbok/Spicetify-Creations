import MiniSearch from 'minisearch';
import { parse, toMiniSearchQuery, type Operator } from './query.ts';
import type { TaggedPlaylist } from './storage.ts';

export type SearchIndex = MiniSearch<{ id: string; tags: string }>;

export function createSearchIndex(playlists: TaggedPlaylist[]): SearchIndex {
	const index: SearchIndex = new MiniSearch({
		fields: ['tags'],
		// the default also splits on punctuation, breaking up tags like "[year:2020]"
		tokenize: (text) => text.split(/\s+/),
		processTerm: (term) => term.toLowerCase() || null
	});
	index.addAll(playlists.map(({ id, tags }) => ({ id, tags: tags.join(' ') })));
	return index;
}

/** see query.ts for the syntax */
export function searchPlaylists(index: SearchIndex, query: string, defaultOperator: Operator): string[] {
	const parsed = parse(query, defaultOperator);
	return parsed ? index.search(toMiniSearchQuery(parsed)).map((result) => String(result.id)) : [];
}
