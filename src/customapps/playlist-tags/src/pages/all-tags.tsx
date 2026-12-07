import styles from '../styles.module.css';
import { useMemo } from 'react';
import { confirmGlobalRemoval } from './search.tsx';
import { TagChip } from '../components/tag-chip.tsx';
import { compareTags, countTags, useTaggedPlaylists } from '../storage.ts';

export function AllTagsPage({ onSelect }: { onSelect: (tag: string) => void }) {
	const tagged = useTaggedPlaylists();
	const counts = useMemo(() => countTags(tagged ?? []), [tagged]);
	const tags = useMemo(() => [...counts.keys()].sort(compareTags), [counts]);

	if (!tagged) return <p className={styles.message}>Loading…</p>;
	if (tags.length === 0) {
		return (
			<p className={styles.message}>
				No tags yet, add some with the + button on a playlist's page or by right-clicking playlists.
			</p>
		);
	}

	return (
		<div className={styles.chips}>
			{tags.map((tag) => (
				<TagChip
					key={tag}
					title={`${counts.get(tag)} playlists, click to search, right-click to remove from all`}
					onClick={() => onSelect(tag)}
					onContextMenu={() => void confirmGlobalRemoval(tag, counts.get(tag) ?? 0)}>
					{tag}
				</TagChip>
			))}
		</div>
	);
}
