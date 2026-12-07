import styles from './styles.module.css';
import css from './styles.module.css?inline';
import { ROUTE } from './route.ts';
import { mount } from '@/lib/react.ts';
import { injectStyle, cx } from '@/lib/dom.ts';
import { openTagDialog } from './tag-dialog.tsx';
import { IconButton } from './components/icon.tsx';
import { TagChip } from './components/tag-chip.tsx';
import { ErrorBoundary } from '@/lib/error-boundary.tsx';
import { compareTags, removeTag, toPlaylistUri, usePlaylistTags } from './storage.ts';
import type { History } from '@/lib/platform.ts';

function PlaylistPageTags({ id, history }: { id: string; history: History }) {
	const tags = [...(usePlaylistTags(id) ?? [])].sort(compareTags);

	return (
		<div className={styles.chips}>
			{tags.map((tag) => (
				<TagChip
					key={tag}
					title='Right-click to remove'
					onClick={() => history.push(`${ROUTE}/${encodeURIComponent(tag)}`)}
					onContextMenu={() => void removeTag(id, tag)}>
					{tag}
				</TagChip>
			))}
			<IconButton icon='plus-alt' label='Add tags' onClick={() => openTagDialog([id])} />
		</div>
	);
}

/** right below the play button row */
function findAnchor(id: string): { element: Element; position: InsertPosition } | undefined {
	const page =
		document.querySelector(`section[data-testid="playlist-page"][data-test-uri="${toPlaylistUri(id)}"]`) ??
		document.querySelector('.playlist-playlist-page');
	const actionBar = page?.querySelector('.main-actionBar-ActionBar');
	const content = page?.querySelector('.playlist-playlist-playlistContent');

	if (actionBar) return { element: actionBar, position: 'afterend' };
	if (content) return { element: content, position: 'afterbegin' };
}

function attach(id: string, history: History): () => void {
	const container = document.createElement('div');
	// Spotify's own class, for the page's horizontal padding
	container.className = cx(styles.playlistPage, 'contentSpacing');
	const unmount = mount(
		<ErrorBoundary name='Playlist Tags'>
			<PlaylistPageTags id={id} history={history} />
		</ErrorBoundary>,
		container
	);

	// Spotify re-renders its pages freely, detaching the tags
	const place = () => {
		if (container.isConnected) return;
		const anchor = findAnchor(id);
		anchor?.element.insertAdjacentElement(anchor.position, container);
	};
	const observer = new MutationObserver(place);
	observer.observe(document.body, { childList: true, subtree: true });
	place();

	return () => {
		observer.disconnect();
		unmount();
		container.remove();
	};
}

export function watchPlaylistPages(history: History): void {
	injectStyle(css);
	let detach: (() => void) | undefined;

	const update = (pathname: string) => {
		detach?.();
		const id = /^\/playlist\/([^/?#]+)/.exec(pathname)?.[1];
		detach = id ? attach(id, history) : undefined;
	};

	update(history.location.pathname);
	history.listen(() => update(history.location.pathname));
}
