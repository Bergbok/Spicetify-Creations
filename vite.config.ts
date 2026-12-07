import oxfmtConfig from '@bergbok/oxfmt-config';
import { defineConfig } from 'vite-plus';

export default defineConfig({
	// https://oxc.rs/docs/guide/usage/formatter/config-file-reference.html
	fmt: {
		...oxfmtConfig,
		ignorePatterns: ['artifacts/**', '**/dist/**', 'LICENSE.md', 'src/lib/types/spicetify.d.ts']
	},
	// https://oxc.rs/docs/guide/usage/linter/config-file-reference.html
	lint: {
		plugins: ['typescript', 'react', 'oxc', 'unicorn'],
		jsPlugins: [
			{ name: 'perfectionist', specifier: 'eslint-plugin-perfectionist' },
			{ name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' }
		],
		rules: {
			'vite-plus/prefer-vite-plus-imports': 'error',
			'perfectionist/sort-imports': [
				'error',
				{
					type: 'line-length',
					order: 'asc',
					fallbackSort: { type: 'alphabetical' },
					groups: [
						'side-effect-import',
						['default-import', 'wildcard-import'],
						'named-import',
						'type-import'
					],
					newlinesBetween: 0
				}
			],
			'react/self-closing-comp': 'error'
		},
		options: { typeAware: true, typeCheck: true },
		ignorePatterns: ['artifacts/**', '**/dist/**', 'src/lib/types/spicetify.d.ts']
	},
	resolve: { tsconfigPaths: true },
	staged: {
		'*': 'vp check --fix'
	},
	test: {
		include: ['src/*/*/tests/**/*.test.ts'],
		watch: false
	}
});
