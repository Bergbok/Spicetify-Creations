// builds projects, links them into Spicetify and live reloads Spotify on changes. Linux only
//
//   vpr dev                    all projects
//   vpr dev playlist-tags ...  only these projects

import { dirname, join, resolve } from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import { setTimeout as sleep } from 'node:timers/promises';
import { type ChildProcess, execFileSync, spawn } from 'node:child_process';
import { lstatSync, mkdirSync, readdirSync, readlinkSync, rmSync, symlinkSync } from 'node:fs';

interface Project {
	name: string;
	kind: 'custom app' | 'extension';
	installName: string;
	output: string;
}

const ROOT = resolve(import.meta.dirname, '../..');
const DEBUGGER_PORT = 9222;

function findProjects(): Project[] {
	const list = (kind: Project['kind'], directory: string, getOutput: (name: string) => string) =>
		readdirSync(join(ROOT, directory), { withFileTypes: true })
			.filter((entry) => entry.isDirectory())
			.map(({ name }): Project => {
				const installName = kind === 'extension' ? `${name}.js` : name;
				return { name, kind, installName, output: join(ROOT, directory, name, getOutput(name)) };
			});

	return [
		...list('custom app', 'src/customapps', (name) => join('dist', name)),
		...list('extension', 'src/extensions', (name) => join('dist', `${name}.js`))
	];
}

function spicetify(...args: string[]): string {
	return stripVTControlCharacters(execFileSync('spicetify', args, { encoding: 'utf8' })).trim();
}

function run(command: string, args: string[]): void {
	execFileSync(command, args, { cwd: ROOT, stdio: 'inherit' });
}

function link(project: Project, configDirectory: string): void {
	const folder = join(configDirectory, project.kind === 'extension' ? 'Extensions' : 'CustomApps');
	const target = join(folder, project.installName);
	mkdirSync(folder, { recursive: true });

	const existing = lstatSync(target, { throwIfNoEntry: false });
	if (existing?.isSymbolicLink()) {
		if (resolve(folder, readlinkSync(target)) === project.output) return;
		rmSync(target);
	} else if (existing) {
		throw new Error(
			`${target} already exists and isn't a symlink. Remove it (e.g. an installed release) to develop ${project.name}.`
		);
	}

	symlinkSync(project.output, target);
	console.log(`Linked ${target} -> ${project.output}`);
}

function addToConfig(field: 'custom_apps' | 'extensions', names: string[]): void {
	const configured = new Set(
		spicetify('config', field)
			.split('|')
			.map((name) => name.trim())
	);
	const missing = names.filter((name) => !configured.has(name));
	if (missing.length === 0) return;

	spicetify('config', ...missing.flatMap((name) => [field, name]));
	console.log(`Added ${missing.join(', ')} to Spicetify's ${field}`);
}

async function isDebuggerRunning(): Promise<boolean> {
	try {
		const response = await fetch(`http://localhost:${DEBUGGER_PORT}/json/list`, {
			signal: AbortSignal.timeout(1000)
		});
		const targets = (await response.json()) as { url?: string }[];
		return targets.some((target) => target.url?.includes('spotify'));
	} catch {
		return false;
	}
}

// `spicetify watch` would start Spotify outside of its Flatpak sandbox (with a separate profile), unless it's already debuggable
async function startSpotifyWithDebugger(): Promise<void> {
	if (await isDebuggerRunning()) return;

	const spotifyPath = spicetify('config', 'spotify_path');
	const flatpakID = /\/flatpak\/app\/([^/]+)\//.exec(spotifyPath)?.[1];
	const flags = [`--remote-debugging-port=${DEBUGGER_PORT}`, '--remote-allow-origins=*'];

	console.log('Restarting Spotify with its debugger enabled');
	for (const [command, ...args] of [
		['pkill', '-x', 'spotify'],
		...(flatpakID ? [['flatpak', 'kill', flatpakID]] : [])
	]) {
		try {
			execFileSync(command!, args, { stdio: 'ignore' });
		} catch {}
	}
	await sleep(1000);

	const [command, ...args] = flatpakID
		? ['flatpak', 'run', flatpakID, ...flags]
		: [join(spotifyPath, 'spotify'), ...flags];
	spawn(command!, args, { detached: true, stdio: 'ignore' }).unref();

	for (let attempt = 0; attempt < 60; attempt++) {
		if (await isDebuggerRunning()) return;
		await sleep(500);
	}
	throw new Error(`Spotify didn't open its debugger on port ${DEBUGGER_PORT} within 30 seconds`);
}

async function main() {
	const projects = findProjects();
	const requested = process.argv.slice(2);
	const unknown = requested.filter((name) => !projects.some((project) => project.name === name));
	if (unknown.length > 0) {
		throw new Error(
			`Unknown project(s): ${unknown.join(', ')}. Available: ${projects.map((project) => project.name).join(', ')}`
		);
	}

	const selected = requested.length > 0 ? projects.filter((project) => requested.includes(project.name)) : projects;
	const apps = selected.filter((project) => project.kind === 'custom app');
	const extensions = selected.filter((project) => project.kind === 'extension');
	const filters = selected.flatMap((project) => ['--filter', project.name]);

	run('vp', ['run', ...filters, 'build']);

	const configDirectory = dirname(spicetify('-c').split('\n').at(-1)!);
	for (const project of selected) link(project, configDirectory);
	addToConfig(
		'custom_apps',
		apps.map((project) => project.installName)
	);
	addToConfig(
		'extensions',
		extensions.map((project) => project.installName)
	);

	// also needed after Spotify updates
	run('spicetify', ['apply', '--no-restart']);
	await startSpotifyWithDebugger();
	console.log(
		`DevTools: open chrome://inspect in Chrome or Chromium, add localhost:${DEBUGGER_PORT} under "Configure…" and inspect Spotify`
	);

	const children: ChildProcess[] = [
		spawn('vp', ['run', '--parallel', ...filters, 'watch'], { cwd: ROOT, stdio: 'inherit' }),
		// watches everything in the config, as `-e` and `-a` reject each other's names
		spawn(
			'spicetify',
			['watch', '--live-refresh', ...(extensions.length > 0 ? ['-e'] : []), ...(apps.length > 0 ? ['-a'] : [])],
			{
				stdio: 'inherit'
			}
		)
	];

	for (const child of children) {
		child.on('exit', (code) => {
			for (const other of children) if (other !== child && other.exitCode === null) other.kill();
			process.exitCode ||= code ?? 1;
		});
	}
}

try {
	await main();
} catch (error) {
	console.error(error instanceof Error ? error.message : error);
	process.exitCode = 1;
}
