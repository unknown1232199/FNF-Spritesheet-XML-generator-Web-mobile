import { spawn } from 'child_process';
import svelte from 'rollup-plugin-svelte';
import commonjs from '@rollup/plugin-commonjs';
import terser from '@rollup/plugin-terser';
import resolve from '@rollup/plugin-node-resolve';
import livereload from 'rollup-plugin-livereload';
import css from 'rollup-plugin-css-only';
import sveltePreprocess from 'svelte-preprocess';
import typescript from '@rollup/plugin-typescript';
import rust from '@wasm-tool/rollup-plugin-rust';

const production = !process.env.ROLLUP_WATCH;
const diagnostics = process.env.SVELTE_DIAGNOSTICS === '1';
const devBuild = !production || diagnostics;

function serve() {
	let server;

	function toExit() {
		if (server) server.kill(0);
	}

	return {
		writeBundle() {
			if (server) return;
			server = spawn('npm', ['run', 'start', '--', '--dev'], {
				stdio: ['ignore', 'inherit', 'inherit'],
				shell: true
			});

			process.on('SIGTERM', toExit);
			process.on('exit', toExit);
		}
	};
}

export default {
	input: 'src/main.ts',
	output: {
		sourcemap: true,
		format: 'iife',
		name: 'app',
		file: 'public/build/bundle.js'
	},
	plugins: [
		svelte({
			preprocess: sveltePreprocess({ sourceMap: devBuild }),
			compilerOptions: {
				// Keep component names and useful runtime checks in diagnostic builds.
				dev: devBuild
			}
		}),
		css({ output: 'bundle.css' }),
		rust({
			verbose: true,
			serverPath: "/build/",
			debug: devBuild
		}),
		resolve({
			browser: true,
			dedupe: ['svelte'],
			exportConditions: ['svelte']
		}),
		commonjs(),
		typescript({
			sourceMap: devBuild,
			inlineSources: devBuild
		}),
		!production && serve(),
		!production && livereload('public'),
		production && !diagnostics && terser()
	],
	watch: {
		clearScreen: false
	}
};
