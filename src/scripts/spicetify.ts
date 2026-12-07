import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';
import type { PackUserConfig } from 'vite-plus/pack';

const SPICETIFY_GLOBALS = {
	'react': 'Spicetify.React',
	'react-dom': 'Spicetify.ReactDOM',
	'react/jsx-runtime': 'Spicetify.ReactJSX'
};

// extensions can run before Spicetify exposes these, so they wait for them
const WAIT_FOR_GLOBALS_BANNER = `(async()=>{while(${Object.values(SPICETIFY_GLOBALS)
	.map((global) => `!globalThis.${global.replace('.', '?.')}`)
	.join('||')})await new Promise(r=>setTimeout(r,10));`;
const WAIT_FOR_GLOBALS_FOOTER = '})();';

const TSCONFIG = resolve(import.meta.dirname, '../../tsconfig.json');

// `spicetify watch` exits if cleaning removes the files it watches
const CLEAN = !process.argv.includes('--watch');

const CSS_MODULES = { generateScopedName: '[local]_[hash]', localsConvention: 'camelCaseOnly' } as const;

function packageName(): string {
	return JSON.parse(readFileSync('package.json', 'utf8')).name;
}

function base(entry: Record<string, string>, outDir: string, waitForGlobals: boolean): PackUserConfig {
	return {
		entry,
		outDir,
		clean: CLEAN,
		tsconfig: TSCONFIG,
		platform: 'browser',
		format: 'iife',
		target: 'es2022',
		minify: true,
		dts: false,
		css: { minify: true, modules: CSS_MODULES },
		plugins: [
			{
				// styles are injected from `?inline` imports, the class name imports emit unused files
				name: 'drop-css-files',
				generateBundle: {
					order: 'post',
					handler(_, bundle) {
						for (const file of Object.keys(bundle)) if (file.endsWith('.css')) delete bundle[file];
					}
				}
			}
		],
		deps: {
			neverBundle: Object.keys(SPICETIFY_GLOBALS),
			alwaysBundle: [/./],
			onlyBundle: false
		},
		outputOptions: {
			entryFileNames: '[name].js',
			globals: SPICETIFY_GLOBALS,
			...(waitForGlobals && { postBanner: WAIT_FOR_GLOBALS_BANNER, postFooter: WAIT_FOR_GLOBALS_FOOTER })
		}
	};
}

export function extension(entry = 'src/extension.ts'): PackUserConfig {
	return base({ [packageName()]: entry }, 'dist', true);
}

export interface CustomAppOptions {
	displayName: string;
	icon: string;
	activeIcon?: string;
	/** default exports the root component */
	app?: string;
	/** runs on startup, whether or not the app is opened */
	extension?: string;
}

/** Spicetify expects `index.js` to declare a top-level `render`, see https://spicetify.app/docs/development/custom-apps */
export function customApp(options: CustomAppOptions): PackUserConfig[] {
	const outDir = join('dist', packageName());
	const { app = 'src/app.tsx', extension, displayName, icon, activeIcon = icon } = options;

	const appConfig: PackUserConfig = {
		...base({ index: app }, outDir, false),
		globalName: 'render',
		hooks: {
			async 'build:done'() {
				const readSvg = async (path: string) => (await readFile(path, 'utf8')).replace(/>\s+</g, '><').trim();
				const manifest = {
					'name': displayName,
					'icon': await readSvg(icon),
					'active-icon': await readSvg(activeIcon),
					'subfiles': [],
					'subfiles_extension': extension ? ['extension.js'] : []
				};
				await writeFile(join(outDir, 'manifest.json'), `${JSON.stringify(manifest, null, '\t')}\n`);
			}
		}
	};

	return extension ? [appConfig, { ...base({ extension }, outDir, true), clean: false }] : [appConfig];
}
