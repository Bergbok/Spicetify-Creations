import styles from '../styles.module.css';
import { marked } from 'marked';
import { useEffect, useState } from 'react';

const REPOSITORY_URL = 'https://github.com/Bergbok/Spicetify-Creations/tree/main/src/customapps/playlist-tags';
const README_URL =
	'https://raw.githubusercontent.com/Bergbok/Spicetify-Creations/main/src/customapps/playlist-tags/README.md';

async function loadReadme(): Promise<string> {
	const response = await fetch(README_URL);
	if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);

	const markdown = (await response.text())
		// links would navigate Spotify's window away, so only their text is kept
		.replace(/(?<!!)\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/^## Installation$[\s\S]*?(?=^## |(?![\s\S]))/m, '');
	return marked.parse(markdown, { async: false });
}

export function ReadmePage() {
	const [html, setHtml] = useState<string>();
	const [error, setError] = useState(false);

	useEffect(() => {
		loadReadme().then(setHtml, (reason) => {
			console.error('[playlist-tags] Loading the README failed', reason);
			setError(true);
		});
	}, []);

	return (
		<>
			<div className={styles.toolbar}>
				<span className={styles.spacer} />
				<button type='button' className={styles.button} onClick={() => window.open(REPOSITORY_URL)}>
					View on GitHub
				</button>
			</div>
			{html ? (
				<article className={styles.readme} dangerouslySetInnerHTML={{ __html: html }} />
			) : (
				<p className={styles.message}>{error ? "Couldn't load the README" : 'Loading…'}</p>
			)}
		</>
	);
}
