import { useRef, useEffect } from 'react';
import type { ReactNode, RefObject } from 'react';

/** renders outside of a custom app, e.g. into Spotify's own pages, returns a function that unmounts it */
export function mount(node: ReactNode, container: Element): () => void {
	const root = Spicetify.ReactDOM.createRoot(container);
	root.render(node);
	return () => root.unmount();
}

/** scrolls an element horizontally with a vertical mouse wheel, until it reaches either end */
export function useHorizontalWheel<T extends HTMLElement>(): RefObject<T> {
	const ref = useRef<T>(null);

	useEffect(() => {
		const element = ref.current;
		if (!element) return;

		const onWheel = (event: WheelEvent) => {
			if (Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
			const delta = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * 16 : event.deltaY;
			const max = element.scrollWidth - element.clientWidth;
			if ((delta < 0 && element.scrollLeft <= 0) || (delta > 0 && element.scrollLeft >= max - 1)) return;

			event.preventDefault();
			element.scrollLeft += delta;
		};

		// React's onWheel is passive, so it can't prevent the page from scrolling
		element.addEventListener('wheel', onWheel, { passive: false });
		return () => element.removeEventListener('wheel', onWheel);
	}, []);

	return ref;
}
