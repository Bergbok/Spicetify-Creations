import styles from '../styles.module.css';
import { cx } from '@/lib/dom.ts';
import { IconButton } from './icon.tsx';
import { Dropdown } from './dropdown.tsx';
import { platform } from '@/lib/platform.ts';
import { useSetting } from '@/lib/settings.tsx';
import { SORT_OPTIONS, sortOrder } from '../settings.ts';
import { type ReactNode, useMemo, useState } from 'react';
import { type PlaylistSummary, playPlaylists, sortPlaylists } from '../playlists.ts';

function toImageUrl(image: string): string {
	const [, type, ...ids] = image.split(':');
	if (type === 'image') return `https://i.scdn.co/image/${ids[0]}`;
	if (type === 'mosaic') return `https://mosaic.scdn.co/640/${ids.join('')}`;
	return image;
}

function PlaylistCard({ playlist }: { playlist: PlaylistSummary }) {
	const { Cards, ContextMenu, PlaylistMenu } = Spicetify.ReactComponent;
	const Card = Cards?.FeatureCard;
	const CardImage = Cards?.CardImage;

	const card =
		Card && CardImage ? (
			<Card
				featureIdentifier='playlist'
				headerText={playlist.name}
				uri={playlist.uri}
				renderCardImage={() => (
					<CardImage images={playlist.image ? [{ url: playlist.image, width: 640, height: 640 }] : []} />
				)}
				renderSubHeaderContent={() => <span className={styles.cardDescription}>{playlist.description}</span>}
			/>
		) : (
			<button
				type='button'
				className={styles.fallbackCard}
				onClick={() => platform().History.push(`/playlist/${playlist.id}`)}>
				{playlist.image ? (
					<img src={toImageUrl(playlist.image)} alt='' loading='lazy' />
				) : (
					<div className={styles.placeholder} />
				)}
				<span className={styles.name}>{playlist.name}</span>
				<span className={styles.cardDescription}>{playlist.description}</span>
			</button>
		);

	const cell = <div className={styles.card}>{card}</div>;
	return ContextMenu && PlaylistMenu ? (
		<ContextMenu menu={<PlaylistMenu uri={playlist.uri} />} trigger='right-click'>
			{cell}
		</ContextMenu>
	) : (
		cell
	);
}

interface PlaylistGridProps {
	playlists: PlaylistSummary[];
	loading: boolean;
	empty: ReactNode;
}

export function PlaylistGrid({ playlists, loading, empty }: PlaylistGridProps) {
	const order = useSetting(sortOrder);
	const sorted = useMemo(() => sortPlaylists(playlists, order), [playlists, order]);

	if (sorted.length === 0) return <p className={styles.message}>{loading ? 'Loading…' : empty}</p>;

	return (
		<div className={cx(styles.grid, loading && styles.loading)}>
			{sorted.map((playlist) => (
				<PlaylistCard key={playlist.id} playlist={playlist} />
			))}
		</div>
	);
}

export function PlayControls({ playlists }: { playlists: PlaylistSummary[] }) {
	const [shuffle, setShuffle] = useState(false);

	return (
		<>
			<IconButton
				icon='play'
				label={`Play ${playlists.length} playlists`}
				className={styles.playButton}
				size={20}
				onClick={() =>
					void playPlaylists(
						playlists.map((playlist) => playlist.id),
						shuffle
					)
				}
			/>
			<IconButton
				icon='shuffle'
				label={shuffle ? 'Disable shuffle' : 'Enable shuffle'}
				active={shuffle}
				size={20}
				onClick={() => setShuffle(!shuffle)}
			/>
		</>
	);
}

export function SortDropdown() {
	const order = useSetting(sortOrder);
	return <Dropdown label='Sort by' value={order} options={SORT_OPTIONS} onChange={(value) => sortOrder.set(value)} />;
}
