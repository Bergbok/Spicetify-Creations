import { describe, expect, test } from 'vite-plus/test';
import { formatExport, parseExport } from '../src/schema.ts';

describe('schema', () => {
	test('round trips', () => {
		const playlists = [
			{ id: '37i9dQZF1DXcBWIGoYBM5M', tags: ['folk', '[year:2020]', 'tag with "quotes"'] },
			{ id: '5ABHKGoOzxkaa28ttQV9sE', tags: ['[artist:Some-Artist]'] }
		];
		const exported = formatExport(playlists);
		expect(JSON.parse(exported)).toEqual({
			'37i9dQZF1DXcBWIGoYBM5M': playlists[0]!.tags,
			'5ABHKGoOzxkaa28ttQV9sE': playlists[1]!.tags
		});
		const { tagsById, skipped } = parseExport(exported);
		expect(skipped).toBe(0);
		expect([...tagsById].map(([id, tags]) => ({ id, tags }))).toEqual(playlists);
	});

	test('reads JSON exports with playlist URIs, skipping unreadable entries', () => {
		const { tagsById, skipped } = parseExport(
			JSON.stringify({ 'spotify:playlist:abc': ['a', 1, 'b'], 'def': [], 'not an id!': ['c'], 'ghi': 'd' })
		);
		expect(tagsById).toEqual(new Map([['abc', ['a', 'b']]]));
		expect(skipped).toBe(3);
	});

	test('rejects malformed JSON exports', () => {
		expect(() => parseExport('{"abc": ["a"')).toThrow(/not valid JSON/);
		expect(() => parseExport('{}')).not.toThrow();
	});

	test('reads v1 exports, including Windows line endings and a byte order mark', () => {
		const exported =
			'﻿tags:37i9dQZF1DXcBWIGoYBM5M === ["folk","happy"]\r\ntags:5ABHKGoOzxkaa28ttQV9sE === ["jazz"]\r\n';
		const { tagsById, skipped } = parseExport(exported);
		expect(skipped).toBe(0);
		expect(tagsById.get('37i9dQZF1DXcBWIGoYBM5M')).toEqual(['folk', 'happy']);
		expect(tagsById.get('5ABHKGoOzxkaa28ttQV9sE')).toEqual(['jazz']);
	});

	test('accepts playlist URIs, loose whitespace and indentation', () => {
		const { tagsById } = parseExport('  spotify:playlist:abc123===["a"]\n\ttags:def456   ===   ["b"]  ');
		expect(tagsById).toEqual(
			new Map([
				['abc123', ['a']],
				['def456', ['b']]
			])
		);
	});

	test('merges duplicate playlists and skips what it can not read', () => {
		const { tagsById, skipped } = parseExport(
			[
				'tags:abc === ["a", "b"]',
				'tags:abc === ["b", "c"]',
				'tags:taggedPlaylistURIs === ["abc"]',
				'tags:cache:metadata:abc === {"name":"x"}',
				'tags:bad === not json',
				'tags:empty === []',
				'random text'
			].join('\n')
		);
		expect(tagsById).toEqual(new Map([['abc', ['a', 'b', 'c']]]));
		expect(skipped).toBe(5);
	});

	test('ignores non-string tags', () => {
		expect(parseExport('tags:abc === ["a", 1, null, "b"]').tagsById.get('abc')).toEqual(['a', 'b']);
	});
});
