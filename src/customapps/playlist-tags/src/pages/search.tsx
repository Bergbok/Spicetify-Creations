import styles from '../styles.module.css';
import { cx } from '@/lib/dom.ts';
import { matchMode } from '../settings.ts';
import { useEffect, useMemo } from 'react';
import { getQueryRoute } from '../route.ts';
import { confirm } from '@/lib/confirm.tsx';
import { platform } from '@/lib/platform.ts';
import { Icon } from '../components/icon.tsx';
import { usePlaylists } from '../playlists.ts';
import { useSetting } from '@/lib/settings.tsx';
import { useHorizontalWheel } from '@/lib/react.ts';
import { TagChip } from '../components/tag-chip.tsx';
import { Dropdown } from '../components/dropdown.tsx';
import { createSearchIndex, searchPlaylists } from '../search.ts';
import { PlayControls, PlaylistGrid, SortDropdown } from '../components/playlist-grid.tsx';
import { completeTag, getPartialTag, getQueryTags, removeTagFromQuery } from '../query.ts';
import { compareTags, countTags, removeTagsEverywhere, useTaggedPlaylists } from '../storage.ts';

/** rendering thousands of chips is slow */
const MAX_CHIPS = 150;

export async function confirmGlobalRemoval(tag: string, count: number): Promise<boolean> {
	const confirmed = await confirm({
		title: 'Remove tag',
		message: `Remove "${tag}" from ${count === 1 ? '1 playlist' : `all ${count} playlists`}?`,
		confirmText: 'Remove',
		danger: true
	});
	if (confirmed) await removeTagsEverywhere((existing) => existing === tag);
	return confirmed;
}

interface SearchPageProps {
	query: string;
	onQueryChange: (query: string) => void;
}

export function SearchPage({ query, onQueryChange }: SearchPageProps) {
	const operator = useSetting(matchMode);
	const chipRow = useHorizontalWheel<HTMLDivElement>();
	const tagged = useTaggedPlaylists();
	const counts = useMemo(() => countTags(tagged ?? []), [tagged]);
	const index = useMemo(() => tagged && createSearchIndex(tagged), [tagged]);
	const ids = useMemo(() => index && searchPlaylists(index, query, operator), [index, query, operator]);
	const { playlists, loading } = usePlaylists(ids);

	// debounced, as every replace updates the history entry
	useEffect(() => {
		const timeout = setTimeout(() => platform().History.replace(getQueryRoute(query.trim())), 300);
		return () => clearTimeout(timeout);
	}, [query]);

	const { included, excluded } = useMemo(() => getQueryTags(query), [query]);
	const inQuery = (tag: string) => included.has(tag.toLowerCase()) || excluded.has(tag.toLowerCase());
	const partial = getPartialTag(query).toLowerCase();
	const tags = [...counts.keys()]
		.filter((tag) => inQuery(tag) || tag.toLowerCase().includes(partial))
		.sort((a, b) => Number(inQuery(b)) - Number(inQuery(a)) || compareTags(a, b))
		.slice(0, MAX_CHIPS);

	return (
		<>
			<div className={styles.toolbar}>
				<PlayControls playlists={playlists} />
				<label className={styles.search}>
					<Icon name='search' size={20} />
					<input
						type='search'
						className={styles.input}
						placeholder='Search tags, e.g. (rock OR metal) !live'
						aria-label='Search tags'
						spellCheck={false}
						value={query}
						onChange={(event) => onQueryChange(event.target.value)}
					/>
				</label>
				<Dropdown
					label='Space separated tags'
					value={operator}
					options={matchMode.options}
					onChange={(value) => matchMode.set(value)}
				/>
				<SortDropdown />
			</div>

			<div ref={chipRow} className={cx(styles.chips, styles.scrollable)}>
				{tags.map((tag) => (
					<TagChip
						key={tag}
						selected={inQuery(tag)}
						excluded={excluded.has(tag.toLowerCase())}
						title={`${counts.get(tag)} playlists, right-click to remove from all`}
						onClick={() =>
							onQueryChange(inQuery(tag) ? removeTagFromQuery(query, tag) : completeTag(query, tag))
						}
						onContextMenu={async () => {
							if (await confirmGlobalRemoval(tag, counts.get(tag) ?? 0))
								onQueryChange(removeTagFromQuery(query, tag));
						}}>
						{tag}
					</TagChip>
				))}
			</div>

			{query.trim() ? (
				<PlaylistGrid playlists={playlists} loading={loading} empty='No playlists match this search' />
			) : (
				<div className={styles.message}>
					<p>
						Click tags above or type a search. Tags separated by spaces are combined with the operator
						chosen on the right.
					</p>
					<ul>
						<li>
							<code>!live</code> or <code>NOT live</code> excludes a tag
						</li>
						<li>
							<code>rock AND [year:2020]</code>, <code>rock OR metal</code> and parentheses combine tags
							explicitly
						</li>
						<li>
							<code>[artist:*</code> matches tags starting with <code>[artist:</code>, a lone{' '}
							<code>*</code> matches all tagged playlists
						</li>
					</ul>
				</div>
			)}
		</>
	);
}
