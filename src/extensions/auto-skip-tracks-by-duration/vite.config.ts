import { defineConfig } from 'vite-plus';
import { extension } from '../../scripts/spicetify.ts';

export default defineConfig({
	pack: extension()
});
