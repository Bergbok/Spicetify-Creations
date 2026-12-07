import { number, select, text, toggle } from '@/lib/settings.tsx';

// keys from v1 (spcr-settings section id + field id) are kept so existing settings carry over

export const SORT_OPTIONS = [
	{ value: 'title-asc', label: 'Title: A-Z' },
	{ value: 'title-desc', label: 'Title: Z-A' },
	{ value: 'description-asc', label: 'Description: A-Z' },
	{ value: 'description-desc', label: 'Description: Z-A' },
	{ value: 'no-cover-first', label: 'No cover first' }
] as const;

export type SortOrder = (typeof SORT_OPTIONS)[number]['value'];

export const sortOrder = select({
	key: 'playlist-tags-search.sort-order',
	label: 'Sort playlists by',
	default: 'title-asc',
	options: SORT_OPTIONS
});

export const matchMode = select({
	key: 'playlist-tags-search.match-mode',
	label: 'Tags separated by spaces',
	description: 'Explicit AND/OR operators and !exclusions work either way',
	default: 'OR',
	options: [
		{ value: 'OR', label: 'Match any tag (OR)' },
		{ value: 'AND', label: 'Match all tags (AND)' }
	]
});

export const showAllTagsTab = toggle({
	key: 'playlist-tags-navbar-settings.navbar-all-tags-page',
	label: 'All Tags',
	default: true
});
export const showTaggedTab = toggle({
	key: 'playlist-tags-navbar-settings.navbar-all-tagged-playlists-page',
	label: 'Tagged Playlists',
	default: true
});
export const showUntaggedTab = toggle({
	key: 'playlist-tags-navbar-settings.navbar-all-untagged-playlists-page',
	label: 'Untagged Playlists',
	default: true
});
export const showReadmeTab = toggle({
	key: 'playlist-tags-navbar-settings.navbar-README',
	label: 'README',
	default: true
});

export const useTracklistCache = toggle({
	key: 'playlist-tags-cache-settings.use-contents-cache',
	label: 'Cache tracklists',
	description: 'Makes playing many playlists at once much faster',
	default: true
});
export const useMetadataCache = toggle({
	key: 'playlist-tags-cache-settings.use-metadata-cache',
	label: 'Cache playlist names and covers',
	description: 'Makes searches much faster',
	default: true
});

export const excludeLocalFilesFromExport = toggle({
	key: 'playlist-tags-import-export-settings.exclude-contains-local-files-tag',
	label: 'Exclude playlists tagged [contains-local-files] from exports',
	default: true
});

export const excludeNonLatinArtists = toggle({
	key: 'playlist-tags-add-settings.ignore-non-english-characters',
	label: 'Skip artists with non-Latin names',
	description: 'Applies to [artist:<name>] tags',
	default: true
});
export const variousArtistsThreshold = number({
	key: 'playlist-tags-add-settings.va-cutoff-count',
	label: 'Various artists threshold',
	description: 'Playlists with more artists than this get [artist:VA] instead',
	default: 5,
	min: 1
});

export const removalPattern = text({
	key: 'playlist-tags-removal-settings.mass-removal-regex',
	label: 'Tags matching',
	description: 'Regular expression, e.g. ^\\[year: for all year tags',
	default: '',
	placeholder: 'Regular expression'
});
export const removalMaxUses = number({
	key: 'playlist-tags-removal-settings.mass-removal-less-than-count',
	label: 'Only if used on fewer than',
	description: 'Number of playlists, 0 removes matching tags regardless of how often they are used',
	default: 0,
	min: 0
});
