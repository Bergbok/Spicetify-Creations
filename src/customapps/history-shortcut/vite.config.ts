import { defineConfig } from 'vite-plus';
import { customApp } from '../../scripts/spicetify.ts';

export default defineConfig({
	pack: customApp({
		displayName: 'History',
		icon: 'src/icon.svg',
		extension: 'src/extension.ts'
	})
});
