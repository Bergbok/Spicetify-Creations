export function injectStyle(css: string): void {
	const styles = document.head.querySelectorAll('style[data-creations]');
	if ([...styles].some((style) => style.textContent === css)) return;

	const style = document.createElement('style');
	style.dataset.creations = '';
	style.textContent = css;
	document.head.append(style);
}

export function cx(...classNames: (string | false | null | undefined)[]): string {
	return classNames.filter(Boolean).join(' ');
}

/** resolves `undefined` if the user cancels */
export function pickTextFile(accept = '.txt,.json,text/plain,application/json'): Promise<string | undefined> {
	return new Promise((resolve) => {
		const input = document.createElement('input');
		input.type = 'file';
		input.accept = accept;
		input.addEventListener(
			'change',
			() => void (input.files?.[0]?.text() ?? Promise.resolve(undefined)).then(resolve)
		);
		input.addEventListener('cancel', () => resolve(undefined));
		input.click();
	});
}
