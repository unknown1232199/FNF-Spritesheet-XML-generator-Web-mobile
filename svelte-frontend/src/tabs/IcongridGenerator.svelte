<script lang="ts">
    import { openFileDialog, saveFile } from '../utils'
    import { locale, t } from '../i18n';
    let tr = (key: string): string => t(key, $locale);
    $: tr = (key: string): string => t(key, $locale);
    import { arrayBufferToBase64, base64EncArr } from '../b64utils';
    import { onDestroy } from 'svelte';
    import type { Wasm_T } from '../global';
    export let wasm: Wasm_T;
    export let charname: string; // name of character

    let isLegacy = false;
    let selectedFiles: File[] = [];
    let isGenerating = false;
    let displayImg: HTMLImageElement = null;
    let loadingDlg: HTMLDialogElement = null;

    let controlsDiv: HTMLDivElement = null;

    // for legacy version
    let curIcongrid: File = null;

    $: {
        if(controlsDiv)
        {
            if(isLegacy)
            {
                controlsDiv.classList.add('layout-legacy');
                controlsDiv.classList.remove('layout-normal');
            }
            else
            {
                controlsDiv.classList.remove('layout-legacy');
                controlsDiv.classList.add('layout-normal');
            }
        }
    }

    async function makeIcongrid()
    {
        if(isGenerating) return;
        if(selectedFiles.length === 0)
        {
            alert(tr("noIcons"));
            return;
        }
        if(isLegacy && !curIcongrid)
        {
            alert(tr("noIcongrid"));
            return;
        }

        isGenerating = true;
        loadingDlg?.showModal();
        try
        {
            let finalBytes: Uint8Array;
            let filename: string;
            if(!isLegacy)
            {
                const { IconPacker } = wasm;
                const packer = IconPacker.new();
                for(const file of selectedFiles) packer.add_image(await file.arrayBuffer());
                finalBytes = packer.make_packed_image();
                filename = `icon-${charname?.trim() || 'character'}.png`;
            }
            else
            {
                const gridBytes = new Uint8Array(await curIcongrid.arrayBuffer());
                const imageBytes = [];
                for(const file of selectedFiles) imageBytes.push(arrayBufferToBase64(await file.arrayBuffer()));
                finalBytes = wasm.make_icongrid_legacy(gridBytes, imageBytes);
                filename = 'iconGrid.png';
            }
            displayImg?.setAttribute('src', 'data:image/png;base64,' + base64EncArr(finalBytes));
            await saveFile(finalBytes, filename);
        }
        catch(error)
        {
            console.error("Could not generate icon grid:", error);
            alert("Could not generate the icon grid. Check the selected PNG files and try again.");
        }
        finally
        {
            if(loadingDlg?.open) loadingDlg.close();
            isGenerating = false;
        }
    }

    async function onIcongridAdd(e: Event)
    {
        const file = (e.currentTarget as HTMLInputElement).files?.[0];
        if(!file) return;
        curIcongrid = file;
        displayImg?.setAttribute('src', 'data:image/png;base64,' + arrayBufferToBase64(await file.arrayBuffer()));
    }

    function clearFiles(_:any)
    {
        selectedFiles = [];
        displayImg?.removeAttribute('src');
    }

    function clearIcongrid()
    {
        curIcongrid = null;
        displayImg?.removeAttribute('src');
    }

    onDestroy(()=>{
        document.removeEventListener('clearIcons', clearFiles);
    });

    document.addEventListener('clearIcons', clearFiles);


    function onFileSelection(e:Event)
    {
        selectedFiles = [ ...(e.target as HTMLInputElement).files ];
    }
</script>

<dialog bind:this={loadingDlg}>
    <p>{tr("creatingIcongrid")}</p>
</dialog>

<div id="preview-div">
    <img bind:this={displayImg} src="" alt={"The " + ((isLegacy) ? "" : "final") + " icongrid will be displayed here."}>
</div>

<div bind:this={controlsDiv} id="controls" class="layout-normal layout-legacy">
    <label for="legacy-mode" id="legacy-mode-label">
        <input type="checkbox" bind:checked={isLegacy} name="legacy-mode" id="legacy-mode" />
        {tr("legacyMode")}
    </label>
    <p>{tr("iconsSelected")} {selectedFiles.length}</p>
    <button disabled={selectedFiles.length === 0 || isGenerating} on:click={clearFiles}>{tr("clearIcons")}</button>
    {#if isLegacy}
        <button id="add-icongrid" on:click={(_) => openFileDialog(onIcongridAdd, 'image/png', false) }>{tr("addIcongrid")}</button>
        <button id="clear-icongrid" disabled={!curIcongrid || isGenerating} on:click={clearIcongrid}>{tr("clearIcongrid")}</button>
    {/if}
    <button id="add-icons" on:click={(_)=>openFileDialog(onFileSelection, 'image/png')}>{tr("addIcons")}</button>
    <button id="generate-grid" disabled={selectedFiles.length === 0 || isGenerating || (isLegacy && !curIcongrid)} on:click={makeIcongrid}>{tr("generateIcongrid")}</button>
</div>

<style>
    #preview-div {
        border: 2px solid grey;
        margin: 2px;
        height: 60vh;
        overflow: scroll;
    }

    #controls {
        display: grid;
        border: 2px solid grey;
        margin: 2px;
        position: sticky;
        z-index: 5;
        bottom: 0;
    }

    .layout-normal {
        grid-template-columns: repeat(5, 1fr);
    }

    .layout-legacy {
        grid-template-columns: repeat(7, 1fr);
    }

    @media screen and (max-width: 530px)
    {
        .layout-legacy {
            grid-template-columns: repeat(4, 1fr);
        }
    }

    #controls > * {
        display: flex;
        align-items: center;
    }

    #legacy-mode {
        transform: translateY(35%) translateX(-3px);
        z-index: -1;
    }

    #legacy-mode-label {
        padding: 0 5px;
    }
</style>