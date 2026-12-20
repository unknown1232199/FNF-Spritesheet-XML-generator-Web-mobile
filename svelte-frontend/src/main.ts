import App from './App.svelte';
import wasm from '../../rust-img-lib/Cargo.toml';
import './styles.css';
import { restoreProjectState, startProjectPersistence } from './persistence';

let appMounted = false;
let startupStage = 'Restoring the previous project';

function errorMessage(error: unknown): string {
	if (error instanceof Error) {
		const details = [error.name + ': ' + error.message, error.stack].filter(Boolean);
		const cause = (error as Error & { cause?: unknown }).cause;
		if (cause !== undefined) details.push('Caused by: ' + errorMessage(cause));
		return details.join('\\n\\n');
	}

	if (typeof error === 'string') return error;

	try {
		return JSON.stringify(error, null, 2);
	} catch {
		return String(error);
	}
}

function showStartupError(error: unknown): void {
	console.error('[FNF Sprite Maker] Application startup failed during ' + startupStage + ':', error);

	const panel = document.createElement('section');
	panel.setAttribute('role', 'alert');
	panel.style.cssText = [
		'box-sizing:border-box',
		'min-height:100vh',
		'padding:24px',
		'background:#0b0c10',
		'color:#f2f2f2',
		'font-family:system-ui,sans-serif',
		'display:flex',
		'flex-direction:column',
		'justify-content:center',
		'gap:12px'
	].join(';');

	const heading = document.createElement('h1');
	heading.textContent = 'The app could not start';

	const message = document.createElement('p');
	message.textContent = 'Startup failed during: ' + startupStage + '.';

	const details = document.createElement('pre');
	details.textContent = errorMessage(error);
	details.style.cssText = 'white-space:pre-wrap;overflow-wrap:anywhere;color:#ffb4ab;background:#1b1b1f;padding:12px;border-radius:8px;max-height:45vh;overflow:auto';

	const retry = document.createElement('button');
	retry.type = 'button';
	retry.textContent = 'Try again';
	retry.style.cssText = 'align-self:flex-start;padding:10px 18px;border:0;border-radius:8px;background:#8ab4f8;color:#101114;font-weight:600';
	retry.addEventListener('click', () => window.location.reload());

	panel.append(heading, message, details, retry);
	document.body.replaceChildren(panel);
}

window.addEventListener('error', (event) => {
	console.error('[FNF Sprite Maker] Runtime error:', event.error || event.message);
	if (!appMounted && event.error) showStartupError(event.error);
});

window.addEventListener('unhandledrejection', (event) => {
	console.error('[FNF Sprite Maker] Unhandled promise rejection:', event.reason);
	if (!appMounted) showStartupError(event.reason);
});

async function init(): Promise<void> {
	try {
		startupStage = 'Restoring the previous project';
		await restoreProjectState();
		startProjectPersistence();

		startupStage = 'Loading WebAssembly module';
		const wasmModule = await wasm();

		startupStage = 'Checking WebAssembly exports';
		if (!wasmModule || typeof wasmModule.init_panic_hook !== 'function') {
			throw new Error('The WebAssembly module loaded without the expected init_panic_hook export.');
		}

		startupStage = 'Initializing WebAssembly panic hook';
		wasmModule.init_panic_hook();

		startupStage = 'Creating Svelte application components';
		new App({
			target: document.body,
			props: { wasm: wasmModule }
		});

		appMounted = true;
		startupStage = 'Application mounted';
		console.info('[FNF Sprite Maker] Application started successfully.');
	} catch (error) {
		showStartupError(error);
	}
}

void init();
