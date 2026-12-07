import { defineConfig } from 'vite-plus';
import { customApp } from '../../scripts/spicetify.ts';

export default defineConfig({
	pack: customApp({
		displayName: 'Tags',
		icon: 'src/icon.svg',
		activeIcon: 'src/icon-active.svg',
		extension: 'src/extension.tsx'
	})
});
