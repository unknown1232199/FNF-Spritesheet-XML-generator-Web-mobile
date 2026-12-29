<script lang="ts">
    import Modal from "./Modal.svelte";
    import type { SpriteFrameData } from "../spriteframedata";
    import { AnimationController } from "../animationcontroller";
    import { onMount } from "svelte";
    import { spriteframes } from '../stores';
    import { Parser } from "expr-eval";
    import { locale, t } from "../i18n";
    let tr = (key: string): string => t(key, $locale);
    $: tr = (key: string): string => t(key, $locale);

    export let showView = false;

    let currSelectedRow:number|null = null;
    let curSprFrame:SpriteFrameData = null;

    const frameProperties = [
        'frameX',
        'frameY',
        'frameWidth',
        'frameHeight',
    ];
    const transformProperties = [
        'newWidth',
        'newHeight',
    ];
    const boolProperties = [
        'flipX',
        'flipY',
    ];

    type Controls = {
        frameX: HTMLInputElement
        frameY: HTMLInputElement
        frameWidth: HTMLInputElement
        frameHeight: HTMLInputElement
        newWidth: HTMLInputElement
        newHeight: HTMLInputElement
        flipX: HTMLInputElement
        flipY: HTMLInputElement
    };

    const frameControls: Controls = {
        frameX: null,
        frameY: null,
        frameWidth: null,
        frameHeight: null,
        newWidth: null,
        newHeight: null,
        flipX: null,
        flipY: null
    };
    let _animScaleInput:HTMLInputElement = null;

    let rows:HTMLTableRowElement[] = [];
    let canvasElement:HTMLCanvasElement = null;
    let animController:AnimationController = new AnimationController(null);

    let showGroupChangeModal = false;

    onMount(()=>{
        animController = new AnimationController(canvasElement.getContext('2d'));
        _animScaleInput.value = ''+animController.animationScale;
    });

    $: if(showView && currSelectedRow === null && $spriteframes.length > 0 && animController.context)
    {
        _handleRowClick(0);
        drawFrameWithBox($spriteframes[0]).then(()=>{});
    }

    async function onKeyPressTable(ev: KeyboardEvent)
    {
        if($spriteframes.length === 0 || ev.target instanceof HTMLInputElement || ev.target instanceof HTMLTextAreaElement) return;
        let index: number;
        switch(ev.key)
        {
            case 'ArrowUp':
                ev.preventDefault();
                index = currSelectedRow === null ? 0 : (currSelectedRow - 1 + $spriteframes.length) % $spriteframes.length;
                break;
            case 'ArrowDown':
                ev.preventDefault();
                index = currSelectedRow === null ? 0 : (currSelectedRow + 1) % $spriteframes.length;
                break;
            case 'Home':
                ev.preventDefault();
                index = 0;
                break;
            case 'End':
                ev.preventDefault();
                index = $spriteframes.length - 1;
                break;
            default:
                return;
        }
        _handleRowClick(index);
        await drawFrameWithBox($spriteframes[index]);
        rows[index]?.scrollIntoView(false);
    }

    async function drawFrameWithBox(sprframe: SpriteFrameData)
    {
        if(!canvasElement || !animController || !sprframe) return;
        await animController.initFrames([sprframe]);
        if(animController.curImgs.length === 0) return;
        animController.clearCanvas();
        animController.drawImage(animController.curImgs[0], sprframe, true);
    }

    function _onAnimationScaleChange(e: Event)
    {
        const input = e.currentTarget as HTMLInputElement;
        const value = Number(input.value);
        if(!Number.isFinite(value) || value <= 0)
        {
            input.value = String(animController.animationScale);
            return;
        }
        animController.animationScale = value;
        if(curSprFrame) drawFrameWithBox(curSprFrame).then(()=>{});
    }

    function _handleRowClick(index: number)
    {
        if(index < 0 || index >= $spriteframes.length) return;
        currSelectedRow = index;
        curSprFrame = $spriteframes[index];
        for(const row of rows) row?.classList.remove('cell-selected');
        rows[index]?.classList.add('cell-selected');
        for(const prop of frameProperties)
            if(frameControls[prop]) frameControls[prop].value = String(curSprFrame.frameRect[prop]);
        for(const prop of transformProperties)
            if(frameControls[prop]) frameControls[prop].value = String(curSprFrame.transform[prop]);
        for(const prop of boolProperties)
            if(frameControls[prop]) frameControls[prop].checked = curSprFrame.transform[prop];
    }

    function onValueChange(e: Event)
    {
        if(!curSprFrame) return;
        for(const prop of [...frameProperties, ...transformProperties])
        {
            const raw = frameControls[prop].value.trim();
            if(raw === "") return;
            const value = Number(raw);
            if(!Number.isFinite(value) || (['frameWidth', 'frameHeight', 'newWidth', 'newHeight'].includes(prop) && value < 1))
            {
                frameControls[prop].value = String(frameProperties.includes(prop) ? curSprFrame.frameRect[prop] : curSprFrame.transform[prop]);
                return;
            }
        }
        for(const prop of frameProperties) curSprFrame.frameRect[prop] = Number(frameControls[prop].value);
        for(const prop of transformProperties) curSprFrame.transform[prop] = Number(frameControls[prop].value);
        for(const prop of boolProperties) curSprFrame.transform[prop] = frameControls[prop].checked;
        curSprFrame._changed = true;
        spriteframes.set($spriteframes);
        drawFrameWithBox(curSprFrame).then(()=>{});
    }

    let selectedRows:number[] = [];
    function onRowChecked(e:Event, idx: number)
    {
        const t = e.target as HTMLInputElement;
        if(t.checked)
        {
            selectedRows = [ ...selectedRows, idx ];
        }
        else
        {
            const ind = selectedRows.indexOf(idx);
            if(ind >= 0)
            {
                selectedRows.splice(ind, 1);
            }
            selectedRows = selectedRows;
        }
    }

    let modificationControls: Controls = {
        frameX: null,
        frameY: null,
        frameWidth: null,
        frameHeight: null,
        newWidth: null,
        newHeight: null,
        flipX: null,
        flipY: null,
    };
    function applyModification()
    {
        if(selectedRows.length === 0) return;
        try
        {
            const parser = new Parser({ operators: { logical: true } });
            const expressions = new Map<string, any>();
            for(const prop of [...frameProperties, ...transformProperties, ...boolProperties])
            {
                const raw = modificationControls[prop]?.value?.trim() || "";
                expressions.set(prop, raw ? parser.parse(raw) : null);
            }

            const updates = selectedRows.filter((idx) => idx >= 0 && idx < $spriteframes.length).map((idx) => {
                const frame = $spriteframes[idx].clone();
                for(const prop of frameProperties)
                {
                    const expr = expressions.get(prop);
                    if(expr)
                    {
                        const value = Number(expr.evaluate({ value: frame.frameRect[prop] }));
                        if(!Number.isFinite(value) || (['frameWidth', 'frameHeight'].includes(prop) && value < 1)) throw new Error("Invalid frame value");
                        frame.frameRect[prop] = Math.floor(value);
                    }
                }
                for(const prop of transformProperties)
                {
                    const expr = expressions.get(prop);
                    if(expr)
                    {
                        const value = Number(expr.evaluate({ value: frame.transform[prop] }));
                        if(!Number.isFinite(value) || value < 1) throw new Error("Invalid image size");
                        frame.transform[prop] = Math.floor(value);
                    }
                }
                for(const prop of boolProperties)
                {
                    const expr = expressions.get(prop);
                    if(expr) frame.transform[prop] = !!expr.evaluate({ value: frame.transform[prop] });
                }
                frame._changed = true;
                return [idx, frame] as [number, SpriteFrameData];
            });

            spriteframes.update((prev) => {
                for(const [idx, frame] of updates) prev[idx] = frame;
                return prev;
            });

            const currentIndex = currSelectedRow;
            selectedRows = [];
            for(const row of rows)
            {
                const checkbox = row?.querySelector('input[type="checkbox"]') as HTMLInputElement;
                if(checkbox) checkbox.checked = false;
            }
            showGroupChangeModal = false;
            if(currentIndex !== null && currentIndex < $spriteframes.length)
            {
                _handleRowClick(currentIndex);
                drawFrameWithBox($spriteframes[currentIndex]).then(()=>{});
            }
        }
        catch(error)
        {
            console.error("Could not apply frame modifications:", error);
            alert("The expression is invalid or produces an unsupported value. No changes were applied.");
        }
    }
</script>


<Modal bind:showModal={showView} closeButtonMsg={tr("saveAndClose")}>
    <div slot="header">
        <h4>{tr("xmlView")}</h4>
    </div>
    <div id="view-container">
        <div id="table-div">
            <table class="not-selectable" on:keydown={onKeyPressTable}>
                <thead>
                    <th></th>
                    <th>{tr("prefix")}</th>
                    <th>{tr("width")}</th>
                    <th>{tr("height")}</th>
                    <th>{tr("frameX")}</th>
                    <th>{tr("frameY")}</th>
                    <th>{tr("frameWidth")}</th>
                    <th>{tr("frameHeight")}</th>
                    <th>{tr("newImageWidth")}</th>
                    <th>{tr("newImageHeight")}</th>
                    <th>{tr("flipX")}</th>
                    <th>{tr("flipY")}</th>
                </thead>

                <tbody>
                    {#each $spriteframes as spr,i (spr.sprId)}
                        <tr tabindex="{i}" bind:this={rows[i]} on:click|stopPropagation={async (_)=>{ _handleRowClick(i); await drawFrameWithBox(spr); }}>
                            <td>
                                <input type="checkbox" name="select-{spr.sprId}" id="select-{spr.sprId}" on:change={async (e)=>{ _handleRowClick(i); await drawFrameWithBox(spr); onRowChecked(e, i); }}>
                            </td>
                            <td>{spr.animationPrefix}</td>
                            <td>{spr.rect.width}</td>
                            <td>{spr.rect.height}</td>
                            <td>{spr.frameRect.frameX}</td>
                            <td>{spr.frameRect.frameY}</td>
                            <td>{spr.frameRect.frameWidth}</td>
                            <td>{spr.frameRect.frameHeight}</td>
                            <td>{spr.transform.newWidth}</td>
                            <td>{spr.transform.newHeight}</td>
                            <td>{spr.transform.flipX}</td>
                            <td>{spr.transform.flipY}</td>
                        </tr>
                    {/each}
                </tbody>
            </table>
        </div>
        <div>
            <div id="mini-table-view">
                <div class="mini-controls-horizontal">
                    <button disabled={$spriteframes.length < 1} on:click={async () => { const index = currSelectedRow === null ? 0 : (currSelectedRow - 1 + $spriteframes.length) % $spriteframes.length; _handleRowClick(index); await drawFrameWithBox($spriteframes[index]); }}>&lt; Previous</button>
                    <table class="not-selectable">
                        <thead>
                            <th></th>
                            <th>{tr("prefix")}</th>
                            <th>{tr("width")}</th>
                            <th>{tr("height")}</th>
                        </thead>
                        <tbody>
                            <tr>
                                <td><input disabled={$spriteframes.length < 1 || currSelectedRow === null} type="checkbox" name="test" id="test" checked={currSelectedRow !== null && selectedRows.indexOf(currSelectedRow) >= 0} on:change={(e)=>{ if(currSelectedRow !== null) onRowChecked(e, currSelectedRow); }}></td>
                                <td>{curSprFrame && curSprFrame.animationPrefix}</td>
                                <td>{curSprFrame && curSprFrame.rect.width}</td>
                                <td>{curSprFrame && curSprFrame.rect.height}</td>
                            </tr>
                        </tbody>
                    </table>
                    <button disabled={$spriteframes.length < 1} on:click={async () => { const index = currSelectedRow === null ? 0 : (currSelectedRow + 1) % $spriteframes.length; _handleRowClick(index); await drawFrameWithBox($spriteframes[index]); }}>Next &gt;</button>
                </div>
                <p>{tr("selectedFrames")} {selectedRows.length} {tr("frames")}</p>
                <button disabled={selectedRows.length < 1} on:click={() => showGroupChangeModal = true}>{tr("modifySelection")}</button>
            </div>
            <div class="controls-horizontal">
                <label class="xmlview-input" for="frame-x">
                    Frame X
                    <input type="number" name="frame-x" id="frame-x" on:input={onValueChange} bind:this={frameControls.frameX}>
                </label>
                <label class="xmlview-input" for="frame-y">
                    Frame Y
                    <input type="number" name="frame-y" id="frame-y" on:input={onValueChange} bind:this={frameControls.frameY}>
                </label>
                <label class="xmlview-input" for="frame-width">
                    Frame Width
                    <input type="number" name="frame-width" id="frame-width" on:input={onValueChange} bind:this={frameControls.frameWidth}>
                </label>
                <label class="xmlview-input" for="frame-height">
                    Frame Height
                    <input type="number" name="frame-height" id="frame-height" on:input={onValueChange} bind:this={frameControls.frameHeight}>
                </label>
                <label class="xmlview-input" for="scale-x">
                    Image Width
                    <input type="number" name="scale-x" id="scale-x" min="1" on:input={onValueChange} bind:this={frameControls.newWidth}>
                </label>
                <label class="xmlview-input" for="scale-y">
                    Image Height
                    <input type="number" name="scale-y" id="scale-y" min="1" on:input={onValueChange} bind:this={frameControls.newHeight}>
                </label>
                <label class="xmlview-input" for="flip-x">
                    Flip X
                    <input type="checkbox" name="flip-x" id="flip-x" on:input={onValueChange} bind:this={frameControls.flipX}>
                </label>
                <label class="xmlview-input" for="flip-y">
                    Flip Y
                    <input type="checkbox" name="flip-y" id="flip-y" on:input={onValueChange} bind:this={frameControls.flipY}>
                </label>

                <div class="xml-input-cell-container">
                    <label class="xmlview-input" for="animation-scale">
                        Animation Scale
                        <input bind:this={_animScaleInput} type="number" name="animation-scale" id="animation-scale" min="0.01" step="0.01" on:input={_onAnimationScaleChange}>
                    </label>
                </div>
            </div>
            <div class="canvas-div">
                <canvas bind:this={canvasElement} width="600px" height="500px"></canvas>
            </div>
        </div>
    </div>
    <button class="modify-btn-large-screen" disabled={selectedRows.length === 0} on:click={() => showGroupChangeModal = true}>{tr("modifySelected")}</button>
</Modal>

<Modal bind:showModal={showGroupChangeModal}>
    <div>
        <h3>{tr("modifySelection")}</h3>
        <div class="controls-horizontal">
            <label class="xmlview-input" for="mod-frame-x">
                Frame X
                <input bind:this={modificationControls.frameX} type="text" name="mod-frame-x" id="mod-frame-x">
            </label>
            <label class="xmlview-input" for="mod-frame-y">
                Frame Y
                <input bind:this={modificationControls.frameY} type="text" name="mod-frame-y" id="mod-frame-y">
            </label>
            <label class="xmlview-input" for="mod-frame-width">
                Frame Width
                <input bind:this={modificationControls.frameWidth} type="text" name="mod-frame-width" id="mod-frame-width">
            </label>
            <label class="xmlview-input" for="mod-frame-height">
                Frame Height
                <input bind:this={modificationControls.frameHeight} type="text" name="mod-frame-height" id="mod-frame-height">
            </label>
            <label class="xmlview-input" for="mod-scale-x">
                Image Width
                <input bind:this={modificationControls.newWidth} type="text" name="mod-scale-x" id="mod-scale-x" min="1">
            </label>
            <label class="xmlview-input" for="mod-scale-y">
                Image Height
                <input bind:this={modificationControls.newHeight} type="text" name="mod-scale-y" id="mod-scale-y" min="1">
            </label>
            <label class="xmlview-input" for="mod-flip-x">
                Flip X
                <input bind:this={modificationControls.flipX} type="text" name="mod-flip-x" id="mod-flip-x">
            </label>
            <label class="xmlview-input" for="mod-flip-y">
                Flip Y
                <input bind:this={modificationControls.flipY} type="text" name="mod-flip-y" id="mod-flip-y">
            </label>
        </div>
        <button disabled={selectedRows.length === 0} on:click={applyModification}>{tr("modify")}</button>
        <p>{tr("noteExpression")} <strong><code>value + 3</code></strong></p>
        <p>{tr("expressionCurrent")} '<code>value</code>')</p>
        <p>{tr("expressionBoolean")} '<code><i>not</i> value</code>' (and the only values allowed are <code>true</code> and <code>false</code> )</p>
    </div>
</Modal>

<style>
    tr:global(.cell-selected) {
        background-color: var(--table-row-selected);
    }

    .controls-horizontal {
        display: grid;
        grid-template-columns: repeat(6, 1fr);
        width: 30rem;
    }

    .mini-controls-horizontal {
        display: flex;
        flex-direction: row;
        width: 30rem;
    }
    .xmlview-input {
        width: 20%;
        margin-right: 1rem;
    }
    .xmlview-input > input {
        width: 5rem;
    }
    .canvas-div {
        position: absolute;
        height: 65vh;
        width: 600px;
        overflow-y: scroll;
    }
    #view-container {
        display: grid;
        grid-template-columns: 500px 100%;
        height: 80vh;
        max-width: 50%;
    }
    #table-div {
        height: inherit;
        overflow-y: scroll;
        position: relative;
    }

    #mini-table-view {
        display: none;
    }

    #mini-table-view > * > table {
        width: 60%;
    }

    @media screen and (max-width: 700px) {
        #table-div {
            display: none;
        }

        #mini-table-view {
            display: block;
        }

        .modify-btn-large-screen {
            display: none;
        }

        .controls-horizontal {
            grid-template-columns: repeat(4, 1fr);
        }

        .xmlview-input {
            font-size: small;
        }

        .canvas-div {
            height: 30vh;
        }
    }

    table {
        border: 2px solid black;
    }
    td, th {
        border: 1px solid black;
    }
    canvas {
        border: 2px solid var(--border-color);
    }
    .not-selectable {
        -webkit-touch-callout: none;
        -webkit-user-select: none;
        -khtml-user-select: none;
        -moz-user-select: none;
        -ms-user-select: none;
        user-select: none;
    }
</style>