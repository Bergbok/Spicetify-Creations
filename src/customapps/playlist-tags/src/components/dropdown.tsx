import styles from '../styles.module.css';
import { CaretIcon, Icon } from './icon.tsx';

interface DropdownProps<T extends string> {
	label: string;
	value: T;
	options: readonly { value: T; label: string }[];
	onChange: (value: T) => void;
}

/** ContextMenu passes props like onClose, which Menu needs */
function OptionsMenu<T extends string>({ value, options, onChange, ...menuProps }: Omit<DropdownProps<T>, 'label'>) {
	const { Menu, MenuItem } = Spicetify.ReactComponent;

	return (
		<Menu {...menuProps}>
			{options.map((option) => (
				<MenuItem
					key={option.value}
					onClick={() => onChange(option.value)}
					trailingIcon={option.value === value ? <Icon name='check' /> : undefined}>
					{option.label}
				</MenuItem>
			))}
		</Menu>
	);
}

export function Dropdown<T extends string>({ label, value, options, onChange }: DropdownProps<T>) {
	const { ContextMenu, Menu, MenuItem } = Spicetify.ReactComponent;

	if (!ContextMenu || !Menu || !MenuItem) {
		return (
			<select
				aria-label={label}
				className={styles.select}
				value={value}
				onChange={(event) => onChange(event.target.value as T)}>
				{options.map((option) => (
					<option key={option.value} value={option.value}>
						{option.label}
					</option>
				))}
			</select>
		);
	}

	return (
		<ContextMenu menu={<OptionsMenu value={value} options={options} onChange={onChange} />} trigger='click'>
			<button type='button' className={styles.dropdown} aria-label={label} title={label}>
				{options.find((option) => option.value === value)?.label}
				<CaretIcon />
			</button>
		</ContextMenu>
	);
}
