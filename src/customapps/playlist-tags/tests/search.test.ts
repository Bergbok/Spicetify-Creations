import { describe, expect, test } from 'vite-plus/test';
import { createSearchIndex, searchPlaylists } from '../src/search.ts';
import { completeTag, getPartialTag, getQueryTags, removeTagFromQuery } from '../src/query.ts';

const index = createSearchIndex([
	{ id: 'folk-happy', tags: ['folk', 'happy'] },
	{ id: 'folk-happy-exciting', tags: ['folk', 'happy', 'exciting'] },
	{ id: 'jazz-calm', tags: ['jazz', 'calm'] },
	{ id: 'jazz-calm-2020', tags: ['jazz', 'calm', '[year:2020]'] },
	{ id: 'rock-2019', tags: ['Rock', '[year:2019]'] },
	{ id: 'and', tags: ['AND'] }
]);

function search(query: string, operator: 'AND' | 'OR' = 'OR') {
	return searchPlaylists(index, query, operator).sort();
}

describe('search', () => {
	test('empty queries match nothing', () => {
		expect(search('')).toEqual([]);
		expect(search('   ')).toEqual([]);
		expect(search('AND OR')).toEqual([]);
	});

	test('space separated tags use the default operator', () => {
		expect(search('folk jazz', 'OR')).toEqual(['folk-happy', 'folk-happy-exciting', 'jazz-calm', 'jazz-calm-2020']);
		expect(search('folk exciting', 'AND')).toEqual(['folk-happy-exciting']);
	});

	test('tags are matched exactly and case insensitively', () => {
		expect(search('rock')).toEqual(['rock-2019']);
		expect(search('[YEAR:2020]')).toEqual(['jazz-calm-2020']);
		expect(search('[year:')).toEqual([]);
	});

	test('explicit operators', () => {
		expect(search('folk AND exciting')).toEqual(['folk-happy-exciting']);
		expect(search('folk && exciting')).toEqual(['folk-happy-exciting']);
		expect(search('rock OR exciting', 'AND')).toEqual(['folk-happy-exciting', 'rock-2019']);
		expect(search('rock || exciting', 'AND')).toEqual(['folk-happy-exciting', 'rock-2019']);
	});

	test('exclusions narrow space separated groups like before operators existed', () => {
		expect(search('folk jazz !exciting', 'OR')).toEqual(['folk-happy', 'jazz-calm', 'jazz-calm-2020']);
		expect(search('jazz ![year:2020]', 'OR')).toEqual(['jazz-calm']);
		expect(search('folk NOT exciting')).toEqual(['folk-happy']);
	});

	test('exclusions on their own match every other tagged playlist', () => {
		expect(search('!folk')).toEqual(['and', 'jazz-calm', 'jazz-calm-2020', 'rock-2019']);
		expect(search('* !jazz !folk')).toEqual(['and', 'rock-2019']);
	});

	// https://github.com/Bergbok/Spicetify-Creations/issues/4
	test('grouping', () => {
		expect(search('(folk AND happy) OR (jazz AND calm)')).toEqual([
			'folk-happy',
			'folk-happy-exciting',
			'jazz-calm',
			'jazz-calm-2020'
		]);
		expect(search('((folk AND happy) OR (jazz AND calm)) AND (NOT exciting)')).toEqual([
			'folk-happy',
			'jazz-calm',
			'jazz-calm-2020'
		]);
		expect(search('!(folk OR jazz)')).toEqual(['and', 'rock-2019']);
	});

	test('AND binds tighter than OR', () => {
		expect(search('rock OR folk AND exciting')).toEqual(['folk-happy-exciting', 'rock-2019']);
	});

	test('spaces bind loosest, so exclusions apply to everything', () => {
		expect(search('folk OR jazz !exciting')).toEqual(['folk-happy', 'jazz-calm', 'jazz-calm-2020']);
		expect(search('(folk AND happy) OR (jazz AND calm) !exciting')).toEqual([
			'folk-happy',
			'jazz-calm',
			'jazz-calm-2020'
		]);
		expect(search('happy folk OR rock', 'AND')).toEqual(['folk-happy', 'folk-happy-exciting']);
		expect(search('(folk exciting) OR rock', 'AND')).toEqual(['folk-happy-exciting', 'rock-2019']);
	});

	test('prefix and wildcard', () => {
		expect(search('[year:*')).toEqual(['jazz-calm-2020', 'rock-2019']);
		expect(search('*')).toHaveLength(6);
		expect(search('* ![year:*')).toEqual(['and', 'folk-happy', 'folk-happy-exciting', 'jazz-calm']);
	});

	test('quotes match syntax literally', () => {
		expect(search('"AND"')).toEqual(['and']);
	});

	test('incomplete queries still produce results while typing', () => {
		expect(search('(folk AND exciting')).toEqual(['folk-happy-exciting']);
		expect(search('folk AND')).toEqual(['folk-happy', 'folk-happy-exciting']);
		expect(search('rock )')).toEqual(['rock-2019']);
		expect(search('rock !')).toEqual(['rock-2019']);
		expect(search('constructor toString')).toEqual([]);
	});
});

describe('query editing', () => {
	test('getQueryTags', () => {
		expect(getQueryTags('Folk !jazz (rock OR !!pop) [year:*')).toEqual({
			included: new Set(['folk', 'rock', 'pop']),
			excluded: new Set(['jazz'])
		});
	});

	test('removeTagFromQuery removes the tag and its exclamation mark', () => {
		expect(removeTagFromQuery('folk !jazz rock', 'jazz')).toBe('folk rock');
		expect(removeTagFromQuery('(folk AND Jazz) OR jazz', 'jazz')).toBe('(folk AND ) OR ');
		expect(removeTagFromQuery('folk', 'folk')).toBe('');
	});

	test('getPartialTag', () => {
		expect(getPartialTag('folk ja')).toBe('ja');
		expect(getPartialTag('folk !(ja')).toBe('ja');
		expect(getPartialTag('folk ')).toBe('');
		expect(getPartialTag('')).toBe('');
	});

	test('completeTag', () => {
		expect(completeTag('folk ja', 'jazz')).toBe('folk jazz ');
		expect(completeTag('folk !ja', 'jazz')).toBe('folk !jazz ');
		expect(completeTag('folk ', 'jazz')).toBe('folk jazz ');
		expect(completeTag('folk ja', 'jazz')).toBe('folk jazz ');
		expect(completeTag('folk', 'jazz')).toBe('jazz ');
		expect(completeTag('folk !', 'jazz')).toBe('folk !jazz ');
		expect(completeTag('', 'AND')).toBe('"AND" ');
	});
});
