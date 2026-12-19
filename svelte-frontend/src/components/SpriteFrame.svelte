<script lang="ts">
    import { onMount } from 'svelte';
    import type { SpriteFrameData } from '../spriteframedata';
    import { AnimationController } from '../animationcontroller';
    import { spriteframes, spritesheet_map } from '../stores';

    let frameCanvas: HTMLCanvasElement;
    let frameDiv: HTMLDivElement;
    export let frameInfo: SpriteFrameData;
    export let onRangeClick: Function;
    export let rangeSelectionMode: boolean;

    let spriteframesize = 120;
    let showImage = false;
    let imageError = false;

    let animController: AnimationController;
    let observer: IntersectionObserver;

    onMount(() => {
        animController = new AnimationController(frameCanvas.getContext('2d'));

        const root = document.getElementById('sprite-frames');
        const loadWhenVisible = async (entries: IntersectionObserverEntry[]) => {
            const entry = entries[0];
            if (!entry) return;

            if (entry.isIntersecting && entry.intersectionRatio >= 0.1) {
                if (!showImage) {
                    await loadImage();
                }
            } else if (showImage) {
                showImage = false;
            }
        };

        if ('IntersectionObserver' in window) {
            observer = new IntersectionObserver(loadWhenVisible, {
                root,
                rootMargin: '80px',
                threshold: [0, 0.1]
            });
            observer.observe(frameDiv);
        } else {
            loadImage();
        }

        return () => {
            observer?.disconnect();
            animController?.stopAnimation();
        };
    });

    $: if (showImage && frameInfo._changed) {
        loadImage();
        frameInfo._changed = false;
    }

    async function loadImage() {
        if (!animController || !frameCanvas) return;

        try {
            imageError = false;
            await animController.initFrames([frameInfo]);
            animController.clearCanvas();

            const frameWidth = Math.max(1, frameInfo.frameRect.frameWidth || frameInfo.rect.width || 1);
            const frameHeight = Math.max(1, frameInfo.frameRect.frameHeight || frameInfo.rect.height || 1);
            animController.animationScale = spriteframesize / Math.max(frameWidth, frameHeight);
            animController.drawImage(animController.curImgs[0], frameInfo, false);
            showImage = true;
        } catch (error) {
            console.error('Could not render PNG frame:', frameInfo.sprId, error);
            imageError = true;
            showImage = false;
        }
    }

    function handleClick() {
        onRangeClick?.();

        if (!rangeSelectionMode) {
            frameInfo.selected = !frameInfo.selected;
            frameInfo = frameInfo;
            spriteframes.update((frames) => frames);
        } else {
            let count = 0;
            const wasSelected = frameInfo.selected;
            const intervalId = window.setInterval(() => {
                frameDiv.classList.toggle('range-highlight');
                count++;
                if (count >= 4) {
                    window.clearInterval(intervalId);
                    frameDiv.classList.remove('range-highlight');
                    if (wasSelected) frameDiv.classList.add('frame-selected');
                    else frameDiv.classList.remove('frame-selected');
                }
            }, 150);
        }
    }

    function onDelete(sprframe: SpriteFrameData) {
        const index = $spriteframes.indexOf(sprframe);
        if (index === -1) {
            console.warn('Could not find frame to delete:', sprframe.sprId);
            return;
        }

        spriteframes.update((frames) => frames.filter((frame) => frame !== sprframe));

        if (sprframe.type === 'spritesheet_frame' && sprframe.spritesheetId) {
            const hash = sprframe.spritesheetId;
            const entry = $spritesheet_map.get(hash);
            if (!entry) return;

            const [data, count] = entry;
            spritesheet_map.update((map) => {
                if (count > 1) map.set(hash, [data, count - 1]);
                else map.delete(hash);
                return map;
            });
        }
    }
</script>

<!-- svelte-ignore a11y-click-events-have-key-events -->
<div
    on:click={handleClick}
    bind:this={frameDiv}
    class="frame-container"
    class:frame-selected={frameInfo.selected}
    style="width: {spriteframesize}px;"
>
    <input type="checkbox" name="selected-chkbox" checked={frameInfo.selected} tabindex="-1" aria-label="Select frame" />
    <canvas
        style="display: {showImage ? 'block' : 'none'};"
        width={spriteframesize}
        height={spriteframesize}
        bind:this={frameCanvas}
    >
        Rendering Error! Please use a browser that supports canvas rendering.
    </canvas>
    {#if !showImage}
        <div class="frame-placeholder" style="width: {spriteframesize}px; height: {spriteframesize}px;">
            {#if imageError}
                <span>PNG preview unavailable</span>
            {/if}
        </div>
    {/if}
    <p>{frameInfo.animationPrefix}</p>
    <button on:click|stopPropagation={() => onDelete(frameInfo)}>Delete</button>
</div>

<style>
    .frame-container {
        border: 4px solid var(--frame-border-color);
        display: inline-block;
        overflow: hidden;
        box-sizing: border-box;
        background: transparent;
    }

    .frame-container:hover {
        border-color: var(--frame-hovered);
    }

    .frame-selected {
        background-color: var(--frame-selected);
    }

    .frame-placeholder {
        display: flex;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        background: transparent;
        color: var(--text-color, currentColor);
        font-size: 11px;
        text-align: center;
        overflow-wrap: anywhere;
    }

    .range-highlight {
        outline: 3px solid var(--frame-hovered);
        outline-offset: -3px;
    }

    canvas {
        display: block;
        max-width: 100%;
        height: auto;
    }

    .frame-container p {
        overflow-wrap: anywhere;
        margin: 4px;
    }

    .frame-container button {
        max-width: 100%;
    }
</style>
