const REPOSITORY = 'Bergbok/Spicetify-Creations';

interface Release {
	tag_name: string;
	draft: boolean;
}

function compareVersions(a: string, b: string): number {
	const parse = (version: string) =>
		version
			.split('-')[0]!
			.split('.')
			.map((part) => Number.parseInt(part, 10) || 0);
	const [left, right] = [parse(a), parse(b)];

	for (let i = 0; i < Math.max(left.length, right.length); i++) {
		const difference = (left[i] ?? 0) - (right[i] ?? 0);
		if (difference !== 0) return Math.sign(difference);
	}

	return 0;
}

export async function checkForUpdate(name: string, version: string, displayName = name): Promise<void> {
	try {
		const response = await fetch(`https://api.github.com/repos/${REPOSITORY}/releases?per_page=100`);
		if (!response.ok) return;

		// every project is released from this repository, so "latest" can belong to another one
		const prefix = `${name}-v`;
		const releases: Release[] = await response.json();
		const latest = releases.find((release) => !release.draft && release.tag_name.startsWith(prefix));
		const latestVersion = latest?.tag_name.slice(prefix.length);

		if (latestVersion && compareVersions(latestVersion, version) > 0) {
			Spicetify.showNotification(
				`${displayName} v${latestVersion} is available (installed: v${version})`,
				false,
				5000
			);
		}
	} catch (error) {
		console.warn(`[${name}] Update check failed`, error);
	}
}
