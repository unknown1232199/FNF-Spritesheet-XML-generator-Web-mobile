<script lang="ts">
    import Modal from "./Modal.svelte";
    import { locale, t } from "../i18n";
    import { newUiEnabled } from "../ui";
    let tr = (key: string): string => t(key, $locale);
    $: tr = (key: string): string => t(key, $locale);

    function handleLanguageChange(event: Event) {
        const target = event.currentTarget;
        if (!(target instanceof HTMLSelectElement)) return;

        const value = target.value;
        if (value === "en" || value === "es" || value === "id") {
            locale.set(value);
        }
    }

    function handleNewUiChange(event: Event) {
        const target = event.currentTarget;
        if (!(target instanceof HTMLInputElement)) return;
        newUiEnabled.set(target.checked);
    }

    export let showView = false;

    export let settings = {
        padding: 2,
        packingMode: 'new',
        prefixType: 'no-prefix',
        usePrefixOnXMLFrames: false,
        customPrefix: '',
        uniqueFramesOnly: false,
        clipToBoundingBox: true,
        xmlAnimPrefixTrimChars: -1,
    };
</script>

<Modal bind:showModal={showView}>
    <h2 slot="header">{tr("settings")}</h2>
    <fieldset class="ui-setting">
        <legend>{tr("interface")}</legend>
        <label for="new-ui-enabled">
            <input type="checkbox" id="new-ui-enabled" checked={$newUiEnabled} on:change={handleNewUiChange} />
            {tr("newUi")}
        </label>
        <p>{tr("newUiDescription")}</p>
    </fieldset>
    <fieldset class="language-setting">
        <legend>{tr("language")}</legend>
        <select aria-label={tr("language")} value={$locale} on:change={handleLanguageChange}>
            <option value="en">{tr("languageEnglish")}</option>
            <option value="es">{tr("languageSpanish")}</option>
            <option value="id">{tr("languageIndonesian")}</option>
        </select>
    </fieldset>
    <div id="modal-content">
        <fieldset>
            <legend>{tr("image")}</legend>
            <label for="packing-mode">{tr("packingAlgorithm")}</label>
            <select id="packing-mode" bind:value={settings.packingMode}>
                <option value="original">{tr("packingOriginal")}</option>
                <option value="new">{tr("packingNew")}</option>
            </select>
            <label class="locked-setting" for="optimize-png">
                <input type="checkbox" id="optimize-png" checked disabled />
                {tr("optimizePngAlwaysOn")}
            </label>
            <label for="padding">
                {tr("imagePadding")}
                <input type="number" name="padding" id="padding" bind:value={settings.padding} min="0" max="20" step="1" on:change={(e)=>{ const input=e.currentTarget as HTMLInputElement; settings.padding=Math.min(20,Math.max(0,Math.floor(Number(input.value)||0))); input.value=String(settings.padding); }} />
            </label>
            <label for="clip-to-bb">
                <input type="checkbox" name="clip-to-bb" id="clip-to-bb" bind:checked={settings.clipToBoundingBox} />
                {tr("clipToBoundingBox")}
            </label>
        </fieldset>
        <br />
        <fieldset>
            <legend>
                {tr("animationPrefixing")}
            </legend>
            <label for="prefix-type-character-name">
                <input type="radio" name="prefix-type" id="prefix-type-character-name" value="character-name" bind:group={settings.prefixType}>
                {tr("useCharacterName")}
            </label>
            <label for="prefix-type-custom-prefix">
                <input type="radio" name="prefix-type" id="prefix-type-custom-prefix" value="custom-prefix" bind:group={settings.prefixType}>
                {tr("useCustomName")}
            </label>
            <label for="custom-prefix">{tr("customPrefix")}</label>
            <input type="text" id="custom-prefix" bind:value={settings.customPrefix} disabled={settings.prefixType !== 'custom-prefix'}>
            <label for="prefix-type-no-prefix">
                <input type="radio" name="prefix-type" id="prefix-type-no-prefix" value="no-prefix" bind:group={settings.prefixType}>
                {tr("noPrefix")}
            </label>
    
            <br>
            <label for="use-prefix-on-existing-xmls">
                <input bind:checked={settings.usePrefixOnXMLFrames} type="checkbox" name="use-prefix-on-existing-xmls" id="use-prefix-on-existing-xmls">
                {tr("prefixExistingXml")}
            </label>
            <br>
            <label for="n-trim-chars-xml">
                <input type="number" name="n-trim-chars-xml" id="n-trim-chars-xml" min="-1" max="10" step="1" bind:value={settings.xmlAnimPrefixTrimChars} on:change={(e)=>{ const input=e.currentTarget as HTMLInputElement; settings.xmlAnimPrefixTrimChars=Math.min(10,Math.max(-1,Math.floor(Number(input.value)||0))); input.value=String(settings.xmlAnimPrefixTrimChars); }}>
                {tr("trimDigits")}
            </label>
        </fieldset>
        <br />
        <fieldset>
            <legend>
                {tr("imageSequence")}
            </legend>
            <label for="img-seq-gen">
                <input bind:checked={settings.uniqueFramesOnly} type="checkbox" name="img-seq-gen" id="img-seq-gen">
                {tr("uniqueFrames")}
            </label>
        </fieldset>
    </div>
</Modal>

<style>
    #modal-content select { width: 100%; min-height: 2.5rem; margin: 0.35rem 0 0.65rem; }
    .locked-setting { opacity: 0.85; }
    .language-setting select { width: 100%; min-height: 2.5rem; margin-top: 0.35rem; }
    .ui-setting p { margin: 0.35rem 0 0; opacity: 0.75; font-size: 0.9rem; }
    .ui-setting label { display: flex; align-items: center; gap: 0.55rem; }

    #modal-content {
        width: 60vw;
    }

    h2 {
        text-align: center;
    }
</style>