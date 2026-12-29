<script lang="ts">
    import Modal from '../components/Modal.svelte';
    import { locale, t } from '../i18n';
    let tr = (key: string): string => t(key, $locale);
    $: tr = (key: string): string => t(key, $locale);
    import { deferTask, getImageDimensions, hashImage, isValidFilename, openFileDialog, removeNumericSuffix, saveFile, uidgen } from '../utils'
    import AnimationView from './AnimationView.svelte';
    import XmlTableView from './XMLTableView.svelte';
    import { SpriteFrameData } from '../spriteframedata';
    import { spriteframes, spritesheet_map } from '../stores';
    import { arrayBufferToBase64, base64DecToArr } from '../b64utils';
    import type { Wasm_T } from '../global';
    import SettingsModal from './SettingsModal.svelte';
    import DropUpMenu from './DropUpMenu.svelte';
    import type { GrowingPacker } from '../../../rust-img-lib/Cargo.toml';

    export let wasm: Wasm_T;
    export let charname: string;

    export let rangeSelectionMode = false;
    let selectedFrameCount = 0;
    $: selectedFrameCount = $spriteframes.filter((frame) => frame.selected).length;

    let imgSettings = {
        padding: 2,
        packingMode: 'new',
        prefixType: 'no-prefix',
        usePrefixOnXMLFrames: false,
        customPrefix: '',
        uniqueFramesOnly: false,
        clipToBoundingBox: true,
        xmlAnimPrefixTrimChars: -1,
    };

    async function onPNGAdd(e: Event)
    {
        const target = e.target as HTMLInputElement;
        let addedPngs = [];
        for(let f of target.files)
        {
            const [ imgWidth, imgHeight ] = await getImageDimensions(f);
            const newFrame = new SpriteFrameData(f.name + '::' + uidgen.getNewId(), 'single_frame', f, null, null);
            newFrame.rect.width = imgWidth;
            newFrame.rect.height = imgHeight;
            newFrame.transform.newWidth = imgWidth;
            newFrame.transform.newHeight = imgHeight;
            newFrame.frameRect.frameWidth = imgWidth;
            newFrame.frameRect.frameHeight = imgHeight;
            newFrame.animationPrefix = f.name.replace(/\.png$/i, '');

            addedPngs.push(newFrame);
        }
        spriteframes.update((prev) => [...prev, ...addedPngs]);
    }

    async function addSpritesheetAndXML(e: Event, curSpritesheet: File, curXML: File)
    {
        if(!curSpritesheet)
        {
            alert(tr("pleaseSelectSpritesheet"));
            return true;
        }
        if(!curXML)
        {
            alert(tr("pleaseSelectXml"));
            return true;
        }

        try
        {
            const imageBuffer = await curSpritesheet.arrayBuffer();
            const imageHash = await hashImage(new Uint8Array(imageBuffer));
            const imageData = arrayBufferToBase64(imageBuffer);
            const xmlText = await curXML.text();
            const xmlDocument = new DOMParser().parseFromString(xmlText, "text/xml");
            if(xmlDocument.querySelector("parsererror")) throw new Error("Invalid XML");

            const subtextures = Array.from(xmlDocument.getElementsByTagName("SubTexture"));
            if(subtextures.length === 0) throw new Error("No SubTexture entries found");

            const addedTextures = subtextures.map((texture) => {
                const readNumber = (name: string, fallback?: number): number => {
                    const raw = texture.getAttribute(name);
                    const value = raw === null || raw === "" ? fallback : Number(raw);
                    if(value === undefined || !Number.isFinite(value)) throw new Error("Invalid SubTexture " + name);
                    return value;
                };
                const width = readNumber("width");
                const height = readNumber("height");
                const x = readNumber("x");
                const y = readNumber("y");
                if(width <= 0 || height <= 0 || x < 0 || y < 0) throw new Error("Invalid SubTexture bounds");

                const frame = new SpriteFrameData(curSpritesheet.name + '::' + uidgen.getNewId(), 'spritesheet_frame', curSpritesheet, curXML, imageHash);
                frame.animationPrefix = removeNumericSuffix(texture.getAttribute('name') || "frame", imgSettings.xmlAnimPrefixTrimChars);
                frame.rect = { x, y, width, height };
                frame.frameRect = {
                    frameX: readNumber("frameX", 0),
                    frameY: readNumber("frameY", 0),
                    frameWidth: readNumber("frameWidth", width),
                    frameHeight: readNumber("frameHeight", height)
                };
                frame.transform.newWidth = width;
                frame.transform.newHeight = height;
                return frame;
            });

            spritesheet_map.update((prev) => {
                const current = prev.get(imageHash);
                prev.set(imageHash, [imageData, (current?.[1] || 0) + addedTextures.length]);
                return prev;
            });
            spriteframes.update((prev) => [...prev, ...addedTextures]);
            return false;
        }
        catch(error)
        {
            console.error("Could not import spritesheet/XML:", error);
            alert("Could not import these files. Check that the XML is valid and contains usable SubTexture entries.");
            return true;
        }
    }

    function setAnimationPrefix(prefix: string)
    {
        // for each selected, change it's animation prefix
        for(let i = 0; i < $spriteframes.length; i++)
        {
            let spr = $spriteframes[i];
            if(spr.selected)
            {
                spr.animationPrefix = prefix;
                spr.selected = false;
            }
        }
        spriteframes.set($spriteframes);
    }

    $: {
        if(selectAllCheckbox != null)
        {
            selectAllCheckbox.checked = ($spriteframes.length > 0 && $spriteframes.every((sprf) => sprf.selected)) || false;
        }
    }

    let spritesheetXMLModalShown = false;
    let animationPrefixModalShown = false;
    let settingsModalShown = false;
    let animationViewShown = false;
    let xmlViewShown = false;

    let curSpritesheet = null;
    let curXML = null;
    
    let animPrefixInput = null;
    let selectAllCheckbox = null;

    function onSpritesheetAdd(e)
    {
        curSpritesheet = e.target.files[0];
    }

    function onXMLAdd(e)
    {
        curXML = e.target.files[0];
    }

    function onSelectAll(value: boolean)
    {
        spriteframes.update((prev) => prev.map((sprf) => { sprf.selected = value; return sprf }));
    }

    function deleteSelection()
    {
        const removed = $spriteframes.filter((frame) => frame.selected);
        if(removed.length === 0) return;

        spriteframes.update((prev) => prev.filter((frame) => !frame.selected));
        spritesheet_map.update((prev) => {
            for(const frame of removed)
            {
                if(frame.type !== 'spritesheet_frame') continue;
                const stored = prev.get(frame.spritesheetId);
                if(!stored) continue;
                const nextCount = stored[1] - 1;
                if(nextCount > 0) prev.set(frame.spritesheetId, [stored[0], nextCount]);
                else prev.delete(frame.spritesheetId);
            }
            return prev;
        });
    }

    function cloneSelection()
    {
        const selected = $spriteframes.filter((frame) => frame.selected);
        if(selected.length === 0) return;
        const clones = selected.map((frame) => {
            const clone = frame.clone();
            clone.selected = false;
            clone.sprId += '-copy' + uidgen.getNewId();
            frame.selected = false;
            return clone;
        });
        spriteframes.update((prev) => [...prev, ...clones]);
        spritesheet_map.update((prev) => {
            for(const frame of clones)
            {
                if(frame.type !== 'spritesheet_frame') continue;
                const stored = prev.get(frame.spritesheetId);
                if(stored) prev.set(frame.spritesheetId, [stored[0], stored[1] + 1]);
            }
            return prev;
        });
    }

    let isGenerating = false;
    let genPercent = 0;
    let progTxt = tr("addingImages") + ": 0%";
    let progDlg: HTMLDialogElement = null;

    async function addImagesToPacker(postAdd: (gp: GrowingPacker) => Promise<void> | void)
    {
        if(isGenerating) return;
        if(!isValidFilename(charname) || !isValidFilename(charname + '.zip'))
        {
            alert("Please enter a valid filename as the name of your character!");
            return;
        }
        if($spriteframes.length === 0)
        {
            alert(tr("addImages"));
            return;
        }

        isGenerating = true;
        genPercent = 0;
        progTxt = tr("addingImages") + ": 0%";
        if(progDlg && !progDlg.open) progDlg.showModal();

        try
        {
            const { GrowingPacker } = wasm;
            const packer = GrowingPacker.new(charname, imgSettings.padding, imgSettings.packingMode);
            const totalSteps = $spritesheet_map.size + $spriteframes.length;
            let completed = 0;

            for(const [key, stored] of $spritesheet_map)
            {
                packer.add_image_to_store(key, base64DecToArr(stored[0], null));
                completed++;
                genPercent = completed / totalSteps;
                progTxt = `${tr("addingImages")}: ${Math.round(genPercent * 100)}%`;
                await new Promise<void>((resolve) => deferTask(resolve));
            }

            let framePrefix = '';
            if(imgSettings.prefixType === 'character-name') framePrefix = charname + ' ';
            if(imgSettings.prefixType === 'custom-prefix') framePrefix = imgSettings.customPrefix.trim() ? imgSettings.customPrefix.trim() + ' ' : '';

            for(const frame of $spriteframes)
            {
                if(frame.type === 'single_frame')
                {
                    const buffer = await frame.imgfileref.arrayBuffer();
                    packer.add_single_frame(
                        new Uint8Array(buffer),
                        framePrefix + frame.animationPrefix,
                        frame.transform.newWidth,
                        frame.transform.newHeight,
                        frame.transform.flipX,
                        frame.transform.flipY,
                        BigInt(frame.frameRect.frameX),
                        BigInt(frame.frameRect.frameY),
                        BigInt(frame.frameRect.frameWidth),
                        BigInt(frame.frameRect.frameHeight),
                        imgSettings.clipToBoundingBox
                    );
                }
                else if(frame.type === 'spritesheet_frame')
                {
                    packer.add_spritesheet_frame(
                        frame.spritesheetId,
                        (imgSettings.usePrefixOnXMLFrames ? framePrefix : '') + frame.animationPrefix,
                        frame.rect.x,
                        frame.rect.y,
                        frame.rect.width,
                        frame.rect.height,
                        frame.transform.newWidth,
                        frame.transform.newHeight,
                        frame.transform.flipX,
                        frame.transform.flipY,
                        BigInt(frame.frameRect.frameX),
                        BigInt(frame.frameRect.frameY),
                        BigInt(frame.frameRect.frameWidth),
                        BigInt(frame.frameRect.frameHeight),
                        imgSettings.clipToBoundingBox
                    );
                }
                completed++;
                genPercent = completed / totalSteps;
                progTxt = `${tr("addingImages")}: ${Math.round(genPercent * 100)}%`;
                await new Promise<void>((resolve) => deferTask(resolve));
            }

            await postAdd(packer);
            genPercent = 1;
        }
        catch(error)
        {
            console.error("Generation failed:", error);
            alert("Generation failed. Check the selected images and settings, then try again.");
        }
        finally
        {
            if(progDlg?.open) progDlg.close();
            isGenerating = false;
        }
    }

    async function generateSpritesheetXML(packer: GrowingPacker)
    {
        progTxt = tr("generatingSpritesheet");
        await new Promise<void>((resolve) => deferTask(resolve));
        const output = packer.make_packed_image();
        await saveFile(output, charname + '.zip');
    }

    async function generateImageSequence(packer: GrowingPacker)
    {
        progTxt = tr("zippingFrames");
        await new Promise<void>((resolve) => deferTask(resolve));
        const output = packer.make_img_sequence(imgSettings.uniqueFramesOnly);
        await saveFile(output, charname + '.zip');
    }

    function activateSelectRange()
    {
        rangeSelectionMode = !rangeSelectionMode;
        const frames = document.getElementById('sprite-frames');
        if(frames) frames.style.backgroundColor = rangeSelectionMode ? '#333333' : '';
    }
</script>

<dialog bind:this={progDlg}>
	<div>
        <label for="gen-progress">
            {progTxt}
        </label>
        <progress id="gen-progress" value={Math.round(genPercent * 100)} max="100">
        </progress>
	</div>
</dialog>

<Modal bind:showModal={spritesheetXMLModalShown}>
    <p slot="header">{tr("selectSpritesheetOrXml")}</p>
    <button on:click={()=>{ openFileDialog(onSpritesheetAdd, 'image/png', false) }}>{tr("spritesheetPng")}</button>
    <button on:click={()=>{ openFileDialog(onXMLAdd, 'text/xml', false) }}>{tr("xmlFile")}</button>
    <p>{tr("spritesheetSelected")} {(curSpritesheet !== null) ? curSpritesheet.name : ''}</p>
    <p>{tr("xmlSelected")} {(curXML !== null) ? curXML.name : ''}</p>
    <button slot="accept-btn" on:click={async (e)=>{
        let keepModal = await addSpritesheetAndXML(e, curSpritesheet, curXML);
        if(!keepModal)
        {
            spritesheetXMLModalShown = false;
            curSpritesheet = null;
            curXML = null;
        }
    }}>{tr("addSpritesheetXml")}</button>
</Modal>

<Modal bind:showModal={animationPrefixModalShown}>
    <p slot="header">{tr("enterAnimationPrefix")}</p>
    <input bind:this={animPrefixInput} type="text" name="anim-prefix" id="anim-prefix" value="name"/>
    <button slot="accept-btn" on:click={()=>{ if(animPrefixInput?.value.trim()) setAnimationPrefix(animPrefixInput.value.trim()); animationPrefixModalShown=false }}>{tr("setPrefix")}</button>
</Modal>

<SettingsModal bind:showView={settingsModalShown} bind:settings={imgSettings} />
<AnimationView bind:showView={animationViewShown} />
<XmlTableView bind:showView={xmlViewShown} />

<div id="controls">
    <button on:click={()=>{ settingsModalShown = true; }}>{tr("settings")}</button>
    <DropUpMenu buttonText={tr("view")}>
        <button disabled={$spriteframes.length === 0} on:click={()=>{ xmlViewShown = true; }}>{tr("viewXml")}</button>
        <button disabled={$spriteframes.length === 0} on:click={()=>{ animationViewShown = true; }}>{tr("viewAnimation")}</button>
    </DropUpMenu>
    <label for="select-all">
        <input bind:this={selectAllCheckbox} type="checkbox" name="select-all" id="select-all" disabled={$spriteframes.length === 0} on:change={()=>{ onSelectAll(selectAllCheckbox.checked) }} />
        {tr("selectAll")}
    </label>
    <DropUpMenu buttonText={tr("selection")}>
        <button disabled={selectedFrameCount === 0} on:click={()=>{ animationPrefixModalShown = true; }}>{tr("setPrefix")}</button>
        <button disabled={selectedFrameCount === 0} on:click={deleteSelection}>{tr("deleteSelection")}</button>
        <button disabled={selectedFrameCount === 0} on:click={cloneSelection}>{tr("cloneSelection")}</button>
        <button disabled={$spriteframes.length <= 0} on:click={activateSelectRange}>{tr("toggleRange")}</button>
    </DropUpMenu>
    <button on:click={()=>{ openFileDialog(onPNGAdd, 'image/png', true) }}>{tr("addPngs")}</button>
    <button on:click={()=>{ spritesheetXMLModalShown = true }}>{tr("addSpritesheet")}</button>
    <DropUpMenu buttonText={tr("generate")}>
        <button disabled={$spriteframes.length === 0 || isGenerating} on:click={()=>{ addImagesToPacker(generateSpritesheetXML).then(()=>{}) }}>{tr("generateXml")}</button>
        <button disabled={$spriteframes.length === 0 || isGenerating} on:click={()=>{ addImagesToPacker(generateImageSequence).then(()=>{}) }}>{tr("generatePngSequence")}</button>
    </DropUpMenu>
</div>

<style>
    #controls {
        display: grid;
        grid-template-columns: repeat(7, 1fr);
        border: 2px solid grey;
        margin: 2px;
        position: sticky;
        z-index: 5;
        bottom: 0;
    }

    @media screen and (max-width: 530px)
    {
        #controls {
            grid-template-columns: repeat(3, 1fr);
        }
    }

    dialog {
        background-color: var(--background);
    }

    label[for="select-all"]
    {
        padding-left: 10px;
        padding-top: 5px;
    }
</style>