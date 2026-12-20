import { writable } from 'svelte/store';

const UI_STORAGE_KEY = 'fnf-sprite-maker-new-ui';

function readUiPreference(): boolean {
    try {
        const saved = window.localStorage.getItem(UI_STORAGE_KEY);
        return saved === null ? true : saved === 'true';
    } catch (error) {
        console.warn('[FNF Sprite Maker] Interface preference could not be read:', error);
        return true;
    }
}

export const newUiEnabled = writable<boolean>(readUiPreference());

newUiEnabled.subscribe((enabled) => {
    try {
        if (typeof window !== 'undefined') {
            window.localStorage.setItem(UI_STORAGE_KEY, String(enabled));
        }
    } catch (error) {
        console.warn('[FNF Sprite Maker] Interface preference could not be saved:', error);
    }
});
