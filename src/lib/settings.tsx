import styles from './styles.module.css';
import css from './styles.module.css?inline';
import { injectStyle, cx } from './dom.ts';
import { setLocalStorage, waitFor } from './spicetify.ts';
import { useEffect, useId, useState, useSyncExternalStore } from 'react';

const CHANGE_EVENT = 'spicetify-creations:setting-change';

interface SettingOptions<T> {
	key: string;
	label: string;
	description?: string;
	default: T;
}

interface Setting<T> {
	readonly key: string;
	readonly label: string;
	readonly description?: string;
	readonly default: T;
	get(this: void): T;
	set(this: void, value: T): void;
	subscribe(this: void, listener: () => void): () => void;
}

export interface ToggleSetting extends Setting<boolean> {
	readonly type: 'toggle';
}

export interface NumberSetting extends Setting<number> {
	readonly type: 'number';
	readonly min?: number;
	readonly max?: number;
}

export interface TextSetting extends Setting<string> {
	readonly type: 'text';
	readonly placeholder?: string;
	readonly multiline?: boolean;
}

export interface SelectSetting<T extends string = string> extends Setting<T> {
	readonly type: 'select';
	readonly options: readonly { value: T; label: string }[];
}

export interface Action {
	readonly type: 'action';
	readonly label: string;
	readonly description?: string;
	readonly button: string;
	/** shown after the first click, the action runs on the second */
	readonly confirm?: string;
	readonly danger?: boolean;
	onClick(this: void): unknown;
}

export type SettingsItem = ToggleSetting | NumberSetting | TextSetting | SelectSetting | Action;

export interface SettingsSection {
	title: string;
	items: SettingsItem[];
}

function createSetting<T>(
	{ key, label, description, default: fallback }: SettingOptions<T>,
	parse: (value: unknown) => T | undefined
): Setting<T> {
	return {
		key,
		label,
		description,
		default: fallback,
		get() {
			const raw = Spicetify.LocalStorage.get(key);
			if (raw === null) return fallback;
			try {
				// spcr-settings' `{"value": ...}` format, so settings from older releases carry over
				const stored: unknown = JSON.parse(raw);
				const value =
					stored !== null && typeof stored === 'object' && 'value' in stored ? stored.value : stored;
				return parse(value) ?? fallback;
			} catch {
				return fallback;
			}
		},
		set(value) {
			if (setLocalStorage(key, JSON.stringify({ value }))) {
				// on window, so other bundles see it too
				window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: key }));
			}
		},
		subscribe(listener) {
			const handler = (event: Event) => (event as CustomEvent<string>).detail === key && listener();
			window.addEventListener(CHANGE_EVENT, handler);
			return () => window.removeEventListener(CHANGE_EVENT, handler);
		}
	};
}

export function toggle(options: SettingOptions<boolean>): ToggleSetting {
	return {
		type: 'toggle',
		...createSetting(options, (value) =>
			typeof value === 'boolean' ? value : value === 'true' ? true : value === 'false' ? false : undefined
		)
	};
}

export function number(options: SettingOptions<number> & { min?: number; max?: number }): NumberSetting {
	const { min = -Infinity, max = Infinity } = options;
	return {
		type: 'number',
		min: options.min,
		max: options.max,
		...createSetting(options, (value) => {
			const parsed = typeof value === 'number' ? value : Number.parseFloat(String(value));
			return Number.isFinite(parsed) && parsed >= min && parsed <= max ? parsed : undefined;
		})
	};
}

export function text(options: SettingOptions<string> & { placeholder?: string; multiline?: boolean }): TextSetting {
	return {
		type: 'text',
		placeholder: options.placeholder,
		multiline: options.multiline,
		...createSetting(options, (value) => (typeof value === 'string' ? value : undefined))
	};
}

export function select<const T extends string>(
	options: SettingOptions<NoInfer<T>> & { options: readonly { value: T; label: string }[] }
): SelectSetting<T> {
	return {
		type: 'select',
		options: options.options,
		...createSetting(options, (value) => options.options.find((option) => option.value === value)?.value)
	};
}

export function action(options: Omit<Action, 'type'>): Action {
	return { type: 'action', ...options };
}

export function useSetting<T>(setting: Setting<T>): T {
	return useSyncExternalStore(setting.subscribe, setting.get);
}

function NumberInput({ setting, id }: { setting: NumberSetting; id: string }) {
	const value = useSetting(setting);
	const [draft, setDraft] = useState<string>();

	const commit = () => {
		const parsed = Number(draft);
		const valid =
			!!draft?.trim() &&
			Number.isFinite(parsed) &&
			parsed >= (setting.min ?? -Infinity) &&
			parsed <= (setting.max ?? Infinity);
		if (valid) setting.set(parsed);
		setDraft(undefined);
	};

	return (
		<input
			id={id}
			className={styles.input}
			type='number'
			min={setting.min}
			max={setting.max}
			value={draft ?? String(value)}
			onChange={(event) => setDraft(event.target.value)}
			onBlur={commit}
			onKeyDown={(event) => event.key === 'Enter' && commit()}
		/>
	);
}

function TextInput({ setting, id }: { setting: TextSetting; id: string }) {
	const value = useSetting(setting);
	const props = {
		id,
		value,
		className: styles.input,
		placeholder: setting.placeholder,
		spellCheck: false,
		onChange: (event: { target: { value: string } }) => setting.set(event.target.value)
	};
	return setting.multiline ? <textarea rows={6} {...props} /> : <input type='text' {...props} />;
}

function ToggleInput({ setting, id }: { setting: ToggleSetting; id: string }) {
	const value = useSetting(setting);
	return (
		<input
			id={id}
			className={styles.toggle}
			type='checkbox'
			role='switch'
			checked={value}
			onChange={(event) => setting.set(event.target.checked)}
		/>
	);
}

function SelectInput({ setting, id }: { setting: SelectSetting; id: string }) {
	const value = useSetting(setting);
	return (
		<select id={id} className={styles.input} value={value} onChange={(event) => setting.set(event.target.value)}>
			{setting.options.map((option) => (
				<option key={option.value} value={option.value}>
					{option.label}
				</option>
			))}
		</select>
	);
}

function ActionButton({ action, id }: { action: Action; id: string }) {
	const [armed, setArmed] = useState(false);

	useEffect(() => {
		if (!armed) return;
		const timeout = setTimeout(() => setArmed(false), 4000);
		return () => clearTimeout(timeout);
	}, [armed]);

	const [busy, setBusy] = useState(false);

	const onClick = async () => {
		if (action.confirm && !armed) return setArmed(true);
		setArmed(false);
		setBusy(true);
		try {
			await action.onClick();
		} catch (error) {
			console.error(`[${action.label}]`, error);
			Spicetify.showNotification(
				`${action.label} failed: ${error instanceof Error ? error.message : String(error)}`,
				true,
				6000
			);
		} finally {
			setBusy(false);
		}
	};

	return (
		<button
			id={id}
			type='button'
			className={cx(styles.button, action.danger && styles.danger)}
			disabled={busy}
			onClick={() => void onClick()}>
			{armed ? action.confirm : action.button}
		</button>
	);
}

function Control({ item, id }: { item: SettingsItem; id: string }) {
	switch (item.type) {
		case 'toggle':
			return <ToggleInput setting={item} id={id} />;
		case 'number':
			return <NumberInput setting={item} id={id} />;
		case 'text':
			return <TextInput setting={item} id={id} />;
		case 'select':
			return <SelectInput setting={item} id={id} />;
		case 'action':
			return <ActionButton action={item} id={id} />;
	}
}

function Row({ item }: { item: SettingsItem }) {
	const id = useId();
	const wide = item.type === 'text' && item.multiline;

	return (
		<div className={cx(styles.row, wide && styles.wide)}>
			<label className={styles.label} htmlFor={id}>
				{item.label}
				{item.description && <span className={styles.description}>{item.description}</span>}
			</label>
			<Control item={item} id={id} />
		</div>
	);
}

function SettingsPanel({ sections }: { sections: SettingsSection[] }) {
	return (
		<div className={styles.settings}>
			{sections.map((section) => (
				<section key={section.title}>
					{sections.length > 1 && <h2 className={styles.heading}>{section.title}</h2>}
					{section.items.map((item) => (
						<Row key={item.type === 'action' ? item.label : item.key} item={item} />
					))}
				</section>
			))}
		</div>
	);
}

export function openSettings(title: string, sections: SettingsSection[]): void {
	injectStyle(css);
	Spicetify.PopupModal.display({ title, content: <SettingsPanel sections={sections} />, isLarge: true });
}

/** adds an entry to the profile menu */
export async function registerSettingsMenuItem(title: string, sections: SettingsSection[]): Promise<void> {
	const Menu = await waitFor(() => Spicetify.Menu);
	new Menu.Item(title, false, () => openSettings(title, sections)).register();
}
