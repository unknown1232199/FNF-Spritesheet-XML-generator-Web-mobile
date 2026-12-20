import { get } from 'svelte/store';
import { spriteframes, spritesheet_map } from './stores';
import { SpriteFrameData } from './spriteframedata';

const DB_NAME = 'fnf-sprite-maker';
const DB_VERSION = 1;
const STORE_NAME = 'project';
const PROJECT_KEY = 'active-project';

type SavedProject = {
    id: string;
    spriteframes: Array<Record<string, any>>;
    spritesheetMap: Array<[string, [string, number]]>;
};

let databasePromise: Promise<IDBDatabase> | null = null;
let persistenceStarted = false;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let saveQueue = Promise.resolve();

function openDatabase(): Promise<IDBDatabase> {
    if (databasePromise) return databasePromise;

    databasePromise = new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') {
            reject(new Error('IndexedDB is not available in this browser.'));
            return;
        }

        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, { keyPath: 'id' });
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error('Could not open project storage.'));
        request.onblocked = () => reject(new Error('Project storage upgrade is blocked by another open tab.'));
    });

    return databasePromise;
}

function readSavedProject(db: IDBDatabase): Promise<SavedProject | undefined> {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, 'readonly');
        const request = transaction.objectStore(STORE_NAME).get(PROJECT_KEY);
        request.onsuccess = () => resolve(request.result as SavedProject | undefined);
        request.onerror = () => reject(request.error ?? new Error('Could not read the saved project.'));
        transaction.onabort = () => reject(transaction.error ?? new Error('Project read was aborted.'));
    });
}

function writeSavedProject(db: IDBDatabase, project: SavedProject): Promise<void> {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, 'readwrite');
        transaction.objectStore(STORE_NAME).put(project);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error ?? new Error('Could not save the project.'));
        transaction.onabort = () => reject(transaction.error ?? new Error('Project save was aborted.'));
    });
}

export async function restoreProjectState(): Promise<void> {
    try {
        const db = await openDatabase();
        const saved = await readSavedProject(db);
        if (!saved) return;

        const restoredFrames = (saved.spriteframes ?? []).map((frame) => {
            const restored = new SpriteFrameData(
                frame.sprId,
                frame.type,
                frame.imgfileref as File,
                (frame.xmlfileref ?? null) as File | null,
                frame.spritesheetId ?? null
            );
            restored.selected = Boolean(frame.selected);
            restored.animationPrefix = frame.animationPrefix ?? '';
            restored.rect = { ...restored.rect, ...frame.rect };
            restored.transform = { ...restored.transform, ...frame.transform };
            restored.frameRect = { ...restored.frameRect, ...frame.frameRect };
            restored._changed = true;
            return restored;
        });

        spriteframes.set(restoredFrames);
        spritesheet_map.set(new Map(saved.spritesheetMap ?? []));
        console.info('[FNF Sprite Maker] Previous project restored from local storage.');
    } catch (error) {
        console.warn('[FNF Sprite Maker] Could not restore the previous project:', error);
    }
}

function saveCurrentProject(): Promise<void> {
    const project: SavedProject = {
        id: PROJECT_KEY,
        spriteframes: get(spriteframes) as unknown as Array<Record<string, any>>,
        spritesheetMap: Array.from(get(spritesheet_map).entries())
    };

    saveQueue = saveQueue
        .catch(() => undefined)
        .then(async () => {
            const db = await openDatabase();
            await writeSavedProject(db, project);
        })
        .catch((error) => {
            console.warn('[FNF Sprite Maker] Automatic project save failed:', error);
        });

    return saveQueue;
}

function scheduleSave(): void {
    if (!persistenceStarted) return;
    if (saveTimer !== null) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
        saveTimer = null;
        void saveCurrentProject();
    }, 350);
}

function flushProjectState(): void {
    if (!persistenceStarted) return;
    if (saveTimer !== null) {
        clearTimeout(saveTimer);
        saveTimer = null;
    }
    void saveCurrentProject();
}

export function startProjectPersistence(): void {
    if (persistenceStarted) return;
    persistenceStarted = true;

    spriteframes.subscribe(scheduleSave);
    spritesheet_map.subscribe(scheduleSave);
    window.addEventListener('pagehide', flushProjectState);
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') flushProjectState();
    });
}
