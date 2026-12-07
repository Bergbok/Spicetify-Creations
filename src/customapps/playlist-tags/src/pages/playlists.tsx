import styles from '../styles.module.css';
import { useTaggedPlaylists } from '../storage.ts';
import { useEffect, useMemo, useState } from 'react';
import { getUntaggedPlaylistIds, usePlaylists } from '../playlists.ts';
import { PlayControls, PlaylistGrid, SortDropdown } from '../components/playlist-grid.tsx';

function PlaylistsPage({ ids, empty }: { ids: string[] | undefined; empty: string }) {
	const { playlists, loading } = usePlaylists(ids);

	return (
		<>
			<div className={styles.toolbar}>
				<PlayControls playlists={playlists} />
				<span className={styles.spacer} />
				<SortDropdown />
			</div>
			<PlaylistGrid playlists={playlists} loading={loading} empty={empty} />
		</>
	);
}

export function TaggedPlaylistsPage() {
	const tagged = useTaggedPlaylists();
	const ids = useMemo(() => tagged?.map(({ id }) => id), [tagged]);
	return <PlaylistsPage ids={ids} empty="You haven't tagged any playlists yet" />;
}

export function UntaggedPlaylistsPage() {
	const tagged = useTaggedPlaylists();
	const [ids, setIds] = useState<string[]>();

	useEffect(() => {
		if (!tagged) return;
		let cancelled = false;
		getUntaggedPlaylistIds(new Set(tagged.map(({ id }) => id))).then(
			(untagged) => !cancelled && setIds(untagged),
			(error) => {
				console.error('[playlist-tags] Loading your library failed', error);
				if (!cancelled) setIds([]);
			}
		);
		return () => {
			cancelled = true;
		};
	}, [tagged]);

	return <PlaylistsPage ids={ids} empty='Every playlist in your library is tagged' />;
}
