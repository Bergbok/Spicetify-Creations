import styles from '../styles.module.css';
import { cx } from '@/lib/dom.ts';
import type { MouseEventHandler } from 'react';

export function Icon({ name, size = 16 }: { name: Spicetify.Icon; size?: number }) {
	return (
		<svg
			aria-hidden='true'
			width={size}
			height={size}
			viewBox='0 0 16 16'
			fill='currentColor'
			dangerouslySetInnerHTML={{ __html: Spicetify.SVGIcons[name] ?? '' }}
		/>
	);
}

export function CaretIcon() {
	return (
		<svg aria-hidden='true' width={16} height={16} viewBox='0 0 16 16' fill='currentColor'>
			<path d='m14 6-6 6-6-6h12z' />
		</svg>
	);
}

interface IconButtonProps {
	icon: Spicetify.Icon;
	label: string;
	onClick: MouseEventHandler<HTMLButtonElement>;
	active?: boolean;
	className?: string;
	size?: number;
}

export function IconButton({ icon, label, onClick, active = false, className, size }: IconButtonProps) {
	const { TooltipWrapper } = Spicetify.ReactComponent;
	const button = (
		<button
			type='button'
			aria-label={label}
			aria-pressed={active}
			title={TooltipWrapper ? undefined : label}
			className={cx(styles.iconButton, active && styles.active, className)}
			onClick={onClick}>
			<Icon name={icon} size={size} />
		</button>
	);

	return TooltipWrapper ? (
		<TooltipWrapper label={label} showDelay={200}>
			{button}
		</TooltipWrapper>
	) : (
		button
	);
}
