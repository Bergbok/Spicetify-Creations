import styles from './styles.module.css';
import css from './styles.module.css?inline';
import { completeTag } from './query.ts';
import { getRouteQuery } from './route.ts';
import { injectStyle } from '@/lib/dom.ts';
import { useEffect, useState } from 'react';
import { platform } from '@/lib/platform.ts';
import { ReadmePage } from './pages/readme.tsx';
import { SearchPage } from './pages/search.tsx';
import { useSetting } from '@/lib/settings.tsx';
import { IconButton } from './components/icon.tsx';
import { AllTagsPage } from './pages/all-tags.tsx';
import { TagChip } from './components/tag-chip.tsx';
import { ErrorBoundary } from '@/lib/error-boundary.tsx';
import { openPlaylistTagsSettings } from './settings-modal.ts';
import { TaggedPlaylistsPage, UntaggedPlaylistsPage } from './pages/playlists.tsx';
import { showAllTagsTab, showReadmeTab, showTaggedTab, showUntaggedTab } from './settings.ts';

type Tab = 'search' | 'tags' | 'tagged' | 'untagged' | 'readme';

function App() {
	injectStyle(css);
	const { History } = platform();

	const [tab, setTab] = useState<Tab>('search');
	const [query, setQuery] = useState(() => getRouteQuery(History.location.pathname) ?? '');

	// e.g. clicking a tag on a playlist's page. The search page writes its trimmed query to the path too,
	// which mustn't strip spaces while typing
	useEffect(
		() =>
			History.listen(() => {
				const routeQuery = getRouteQuery(History.location.pathname);
				if (routeQuery === undefined) return;
				setQuery((current) => (current.trim() === routeQuery ? current : routeQuery));
				setTab('search');
			}),
		[History]
	);

	const tabs: { id: Tab; label: string; visible: boolean }[] = [
		{ id: 'search', label: 'Search', visible: true },
		{ id: 'tags', label: 'All Tags', visible: useSetting(showAllTagsTab) },
		{ id: 'tagged', label: 'Tagged Playlists', visible: useSetting(showTaggedTab) },
		{ id: 'untagged', label: 'Untagged Playlists', visible: useSetting(showUntaggedTab) },
		{ id: 'readme', label: 'README', visible: useSetting(showReadmeTab) }
	];
	const activeTab = tabs.find(({ id, visible }) => id === tab && visible)?.id ?? 'search';

	return (
		<div className={styles.app}>
			<header className={styles.header}>
				<nav className={styles.chips} aria-label='Playlist Tags pages'>
					{tabs
						.filter(({ visible }) => visible)
						.map(({ id, label }) => (
							<TagChip key={id} selected={id === activeTab} onClick={() => setTab(id)}>
								{label}
							</TagChip>
						))}
				</nav>
				<IconButton icon='more' label='Settings' onClick={openPlaylistTagsSettings} />
			</header>

			<main className={styles.content}>
				{activeTab === 'search' && <SearchPage query={query} onQueryChange={setQuery} />}
				{activeTab === 'tags' && (
					<AllTagsPage
						onSelect={(tag) => {
							setQuery(completeTag(query.trim() ? `${query.trimEnd()} ` : '', tag));
							setTab('search');
						}}
					/>
				)}
				{activeTab === 'tagged' && <TaggedPlaylistsPage />}
				{activeTab === 'untagged' && <UntaggedPlaylistsPage />}
				{activeTab === 'readme' && <ReadmePage />}
			</main>
		</div>
	);
}

export default function Root() {
	return (
		<ErrorBoundary name='Playlist Tags'>
			<App />
		</ErrorBoundary>
	);
}
