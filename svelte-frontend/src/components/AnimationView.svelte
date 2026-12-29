<script lang="ts">
    import Modal from "./Modal.svelte";
    import { locale, t } from "../i18n";
    import { AnimationController } from '../animationcontroller';
    import { onMount } from "svelte";
    import type { SpriteFrameData } from "../spriteframedata";
    import { spriteframes } from '../stores';

    let tr = (key: string): string => t(key, $locale);
    $: tr = (key: string): string => t(key, $locale);

    export let showView = false;

    let canvasElement: HTMLCanvasElement = null;
    let selectedOption = "";
    let prefixes = new Map<string, SpriteFrameData[]>();
    let prefixArray: string[] = [];
    let animController: AnimationController = null;
    let loading = false;
    let playbackRequest = 0;

    onMount(()=>{
        animController = new AnimationController(canvasElement.getContext('2d'));
    });

    function handleClose()
    {
        playbackRequest++;
        loading = false;
        animController?.stopAnimation();
        animController = animController;
    }

    $: if(showView)
    {
        const nextPrefixes = new Map<string, SpriteFrameData[]>();
        for(const frame of $spriteframes)
        {
            const frames = nextPrefixes.get(frame.animationPrefix) || [];
            nextPrefixes.set(frame.animationPrefix, [...frames, frame]);
        }
        prefixes = nextPrefixes;
        prefixArray = [...prefixes.keys()];
        if(!prefixes.has(selectedOption)) selectedOption = prefixArray[0] || "";
    }

    function onPrefixChange()
    {
        playbackRequest++;
        animController?.stopAnimation();
        animController = animController;
    }

    async function playAnimation()
    {
        if(!animController || loading) return;

        if(animController.isPlaying)
        {
            animController.stopAnimation();
            animController = animController;
            return;
        }

        const frames = prefixes.get(selectedOption) || [];
        if(frames.length === 0) return;

        loading = true;
        const requestId = ++playbackRequest;
        try
        {
            animController.stopAnimation();
            canvasElement.width = Math.max(1, Math.floor(window.innerWidth * 0.9));
            canvasElement.height = Math.max(1, Math.floor(window.innerHeight * 0.55));
            await animController.initFrames(frames);
            if(requestId !== playbackRequest || !showView) return;
            animController.play();
        }
        catch(error)
        {
            console.error("Could not prepare animation:", error);
            alert("Could not load this animation. Please check the selected frames.");
            animController.stopAnimation();
        }
        finally
        {
            loading = false;
            animController = animController;
        }
    }

    function updateFps(event: Event)
    {
        const input = event.currentTarget as HTMLInputElement;
        const value = Number(input.value);
        if(!Number.isFinite(value)) return;
        animController.fps = Math.min(120, Math.max(1, value));
        input.value = String(animController.fps);
    }

    function updateScale(event: Event)
    {
        const input = event.currentTarget as HTMLInputElement;
        const value = Number(input.value);
        if(!Number.isFinite(value) || value <= 0) return;
        animController.animationScale = Math.min(4, Math.max(0.01, value));
        input.value = String(animController.animationScale);
        if(animController.isPlaying)
        {
            const index = animController.curFrameIndex;
            animController.clearCanvas();
            animController.drawImage(animController.curImgs[index], animController.curFrames[index]);
        }
    }
</script>

<Modal bind:showModal={showView} onClose={handleClose}>
    <h4 slot="header">{tr("viewAnimation")}</h4>
    <div class="anim-view-container">
        <select disabled={prefixArray.length === 0 || loading} on:change={onPrefixChange} name="anim-prefix" id="anim-prefix" bind:value={selectedOption}>
            {#each prefixArray as prefix (prefix)}
                <option value={prefix}>{prefix || "(empty prefix)"}</option>
            {/each}
        </select>
        <button disabled={!prefixes.has(selectedOption) || loading || prefixArray.length === 0} on:click={playAnimation}>
            {loading ? "..." : tr(animController?.isPlaying ? "stop" : "play")} {tr("animation")}
        </button>
        {#if animController}
            <label for="fps">
                <input type="number" name="fps" id="fps" min="1" max="120" step="1" value={animController.fps} on:change={updateFps} />
                FPS
            </label>
            <label for="anim-scale">
                <input type="number" name="anim-scale" id="anim-scale" min="0.01" max="4" value={animController.animationScale} step="0.01" on:change={updateScale} />
                {tr("animationScale")}
            </label>
        {/if}
    </div>
    <canvas bind:this={canvasElement}></canvas>
</Modal>

<style>
    .anim-view-container {
        width: 90vw;
        min-height: 20vh;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem;
    }

    select, button, input {
        min-height: 2.5rem;
    }

    canvas {
        display: block;
        max-width: 90vw;
        max-height: 55vh;
        border: 2px solid var(--text-color);
    }
</style>
