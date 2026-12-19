<script lang="ts">
    import AppTab from "./components/AppTab.svelte";
    import IcongridGenerator from "./tabs/IcongridGenerator.svelte";
    import SpritesheetGenerator from "./tabs/SpritesheetGenerator.svelte";
	import type { Wasm_T } from './global';

	export let wasm: Wasm_T;
	let characterName: string;

	let curChoice = "spsh";

	// let test = wasm.greet("Friend!!");
</script>

<main>
	<h1 id="title">FNF Spritesheet and XML Generator Web (experimental version)</h1>

	<label for="dark-mode">
		<input type="checkbox" name="dark-mode" id="dark-mode" checked on:change={() => { document.body.classList.toggle('light-mode') }}>
		Dark Mode
	</label>
	
	<div id="character-name-control">
		<label for="char-name">
			Character Name:
		</label>
		<input type="text" name="char-name" id="char-name" bind:value={characterName} />
	</div>

	<div id="app-tabs">
		<AppTab id="spsh" bind:curChoice={curChoice} text="Spritesheet Generation" />
		<AppTab id="icongrid" bind:curChoice={curChoice} text="Icongrid Generation" />
	</div>

	<div id="tab-container">
		{#if curChoice == "spsh"}
			<SpritesheetGenerator charname={characterName} wasm={wasm} />
		{:else if curChoice == "icongrid"}
			<IcongridGenerator bind:charname={characterName} wasm={wasm} />
		{/if}
	</div>
</main>

<style>
	main {
		width: 100%;
		max-width: 1100px;
		margin: 0 auto;
		padding: clamp(8px, 2vw, 20px);
		box-sizing: border-box;
	}

	#title {
		font-size: clamp(1.25rem, 4vw, 2rem);
		text-align: center;
		padding-left: 5px;
		padding-right: 5px;
	}

	#app-tabs {
		display: grid;
		grid-template-columns: 1fr 1fr;
		height: 3rem;
	}

	#tab-container {
		border: 2px solid var(--border-color);
	}

	#character-name-control {
		display: grid;
		grid-template-columns: 9rem minmax(0, 1fr);
		gap: 8px;
		align-items: center;
	}

	#character-name-control input {
		width: 100%;
		min-width: 0;
		box-sizing: border-box;
	}

	#app-tabs > * {
		min-width: 0;
	}

	@media (max-width: 600px) {
		#character-name-control {
			grid-template-columns: 1fr;
			gap: 4px;
			margin: 10px 0;
		}

		#character-name-control > label {
			transform: none;
		}

		#app-tabs {
			height: auto;
			min-height: 3rem;
		}

		#app-tabs button {
			min-height: 48px;
			padding: 6px;
			font-size: 0.88rem;
		}
	}

	#character-name-control > label {
		display: flex;
		align-items: center;
		transform: translateY(-10%);
	}

	@media (max-width: 600px) {
		#character-name-control > label {
			transform: none;
		}
	}
</style>