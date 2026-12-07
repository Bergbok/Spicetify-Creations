import styles from './styles.module.css';
import css from './styles.module.css?inline';
import { injectStyle } from '@/lib/dom.ts';
import { TagChip } from './components/tag-chip.tsx';
import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { addTags, compareTags, parseTags, useTaggedPlaylists } from './storage.ts';

function TagDialog({ playlistIds }: { playlistIds: string[] }) {
	const [value, setValue] = useState('');
	const input = useRef<HTMLInputElement>(null);

	// autoFocus doesn't work, as the content renders before the modal is attached
	useEffect(() => {
		requestAnimationFrame(() => input.current?.focus());
	}, []);

	const tagged = useTaggedPlaylists();
	const existingTags = useMemo(() => {
		const tagsById = new Map(tagged?.map(({ id, tags }) => [id, new Set(tags)]));
		const all = new Set(tagged?.flatMap(({ tags }) => tags));
		// not already on every selected playlist
		return [...all].filter((tag) => !playlistIds.every((id) => tagsById.get(id)?.has(tag))).sort(compareTags);
	}, [tagged, playlistIds]);

	const entered = new Set(parseTags(value));
	const partial = /\S*$/.exec(value)?.[0].toLowerCase() ?? '';
	const suggestions = existingTags
		.filter((tag) => !entered.has(tag) && tag.toLowerCase().includes(partial))
		.slice(0, 40);

	const save = async (event: FormEvent) => {
		event.preventDefault();
		const tags = parseTags(value);
		if (tags.length > 0) await addTags(playlistIds, tags);
		Spicetify.PopupModal.hide();
	};

	return (
		<form className={styles.dialog} onSubmit={(event) => void save(event)}>
			<div className={styles.dialogRow}>
				<input
					ref={input}
					className={styles.input}
					placeholder='Tags, separated by spaces'
					spellCheck={false}
					value={value}
					onChange={(event) => setValue(event.target.value)}
				/>
				<button type='submit' className={styles.button}>
					Save
				</button>
			</div>
			{suggestions.length > 0 && (
				<div className={styles.chips}>
					{suggestions.map((tag) => (
						<TagChip key={tag} onClick={() => setValue(value.replace(/\S*$/, `${tag} `))}>
							{tag}
						</TagChip>
					))}
				</div>
			)}
		</form>
	);
}

export function openTagDialog(playlistIds: string[]): void {
	if (playlistIds.length === 0) return Spicetify.showNotification('No playlists to tag', true);

	injectStyle(css);
	Spicetify.PopupModal.display({
		title: playlistIds.length === 1 ? 'Add tags' : `Add tags to ${playlistIds.length} playlists`,
		content: <TagDialog playlistIds={playlistIds} />
	});
}
