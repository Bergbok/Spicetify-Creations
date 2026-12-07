import styles from '../styles.module.css';
import { cx } from '@/lib/dom.ts';
import type { ReactNode } from 'react';

interface TagChipProps {
	children: ReactNode;
	selected?: boolean;
	/** struck through */
	excluded?: boolean;
	title?: string;
	onClick: () => void;
	onContextMenu?: () => void;
}

export function TagChip({ children, selected = false, excluded = false, title, onClick, onContextMenu }: TagChipProps) {
	const SpotifyChip = Spicetify.ReactComponent.Chip;
	const className = cx(styles.chip, excluded && styles.excluded);

	return (
		// Spotify's chip doesn't pass through every prop
		<span
			className={styles.chipWrapper}
			title={title}
			onContextMenu={
				onContextMenu &&
				((event) => {
					event.preventDefault();
					onContextMenu();
				})
			}>
			{SpotifyChip ? (
				<SpotifyChip
					className={className}
					selected={selected}
					selectedColorSet='invertedLight'
					onClick={onClick}>
					{children}
				</SpotifyChip>
			) : (
				<button
					type='button'
					className={cx(className, styles.fallback, selected && styles.selected)}
					aria-pressed={selected}
					onClick={onClick}>
					{children}
				</button>
			)}
		</span>
	);
}
