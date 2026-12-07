import type { Platform } from './platform.ts';

export function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function waitFor<T>(get: () => T | null | undefined | false, interval = 50): Promise<T> {
	while (true) {
		const value = get();
		if (value) return value;
		await sleep(interval);
	}
}

export function waitForPlatform<K extends keyof Platform>(api: K): Promise<Platform[K]> {
	return waitFor<Platform[K]>(() => (Spicetify.Platform as Partial<Platform> | undefined)?.[api]);
}

/** Spotify's local storage quota is ~10MB, writes throw once it's exceeded */
export function setLocalStorage(key: string, value: string): boolean {
	try {
		Spicetify.LocalStorage.set(key, value);
		return true;
	} catch (error) {
		console.error(`Failed to write "${key}" to local storage`, error);
		Spicetify.showNotification('Local storage quota exceeded, try clearing caches in settings', true);
		return false;
	}
}
