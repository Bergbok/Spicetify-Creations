import styles from './styles.module.css';
import css from './styles.module.css?inline';
import { injectStyle, cx } from './dom.ts';

export interface ConfirmOptions {
	title: string;
	message: string;
	confirmText?: string;
	danger?: boolean;
}

/** resolves `false` if the modal is closed without choosing */
export function confirm({ title, message, confirmText = 'Confirm', danger = false }: ConfirmOptions): Promise<boolean> {
	injectStyle(css);

	return new Promise((resolve) => {
		let settled = false;
		const observer = new MutationObserver(() => !Spicetify.PopupModal.isConnected && finish(false));

		function finish(result: boolean) {
			if (settled) return;
			settled = true;
			observer.disconnect();
			if (Spicetify.PopupModal.isConnected) Spicetify.PopupModal.hide();
			resolve(result);
		}

		Spicetify.PopupModal.display({
			title,
			content: (
				<div className={styles.confirm}>
					<p>{message}</p>
					<div className={styles.confirmButtons}>
						<button type='button' className={styles.button} onClick={() => finish(false)}>
							Cancel
						</button>
						<button
							type='button'
							className={cx(styles.button, styles.primary, danger && styles.danger)}
							onClick={() => finish(true)}>
							{confirmText}
						</button>
					</div>
				</div>
			)
		});
		observer.observe(document.body, { childList: true });
	});
}
