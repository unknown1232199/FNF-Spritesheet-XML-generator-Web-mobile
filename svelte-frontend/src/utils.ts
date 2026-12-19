import { Capacitor, registerPlugin } from '@capacitor/core';
import { arrayBufferToBase64, base64EncArr } from './b64utils'

interface DownloadsPlugin {
    save(options: { fileName: string; mimeType: string; dataBase64: string }): Promise<{ uri: string }>;
}

const AndroidDownloads = registerPlugin<DownloadsPlugin>('Downloads');
import type { SpriteFrameData } from './spriteframedata';
import { get as getFromStore } from 'svelte/store';
import { spritesheet_map } from './stores';

/**
 * 
 * @param {(e: Event)=>void} onSelectFile 
 * @param {string} fileFilter 
 * @param {boolean} multpl 
 */
export function openFileDialog(onSelectFile: (e: Event)=>void, fileFilter: string, multpl:boolean = true):void
{
    let felem = document.createElement('input');
    felem.setAttribute('type', 'file');
    if(multpl)
    {
        felem.setAttribute('multiple', 'true');
    }
    felem.setAttribute('style', 'display: none');
    felem.setAttribute('accept', fileFilter);

    document.body.append(felem);

    felem.onchange = (e)=>{
        onSelectFile(e);
        document.body.removeChild(felem);
    };

    felem.click();

}

/**
 * 
 * @param {Uint8Array} content 
 * @param {string} name 
 */
export async function saveFile(content: Uint8Array, name: string): Promise<void>
{
    const lowerName = name.toLowerCase();
    const mimeType = lowerName.endsWith('.png')
        ? 'image/png'
        : lowerName.endsWith('.zip')
            ? 'application/zip'
            : 'application/octet-stream';

    try {
        if (Capacitor.isNativePlatform()) {
            await AndroidDownloads.save({
                fileName: name,
                mimeType,
                dataBase64: base64EncArr(content)
            });
            return;
        }

        const contentBlob = new Blob([content], { type: mimeType });
        const objUrl = URL.createObjectURL(contentBlob);
        const aElem = document.createElement('a');
        aElem.href = objUrl;
        aElem.download = name;
        document.body.appendChild(aElem);
        aElem.click();
        aElem.remove();
        window.setTimeout(() => URL.revokeObjectURL(objUrl), 1500);
    } catch (error) {
        console.error('Could not save export:', error);
        alert('Could not save the file. Please try again.');
    }
}

/**
 * Removes a contiguous sequence of digits from the end of the string, upto a limit
 * @param str The string to be processed
 * @param limit The maximum number of digits that need to be trimmed from the end of the string (a value of `-1` means to remove as many digits from the end as possible)
 */
export function removeNumericSuffix(str: string, limit:number)
{
    if(limit === -1)
    {
        let endIndex = str.length - 1;
        for(let i = str.length - 1; i >= 0; i--)
        {
            const ch = str[i];
            if(!(ch >= '0' && ch <= '9'))
            {
                endIndex = i;
                break;
            }
        }
        const result = str.substring(0, endIndex+1);
        return result;
    }
    else
    {
        let endIndex = str.length - 1;
        let nCharsChecked = 0;
        for(let i = str.length - 1; i >= 0; i--)
        {
            if(nCharsChecked >= limit)
            {
                endIndex = i;
                break;
            }
            const ch = str[i];
            if(!(ch >= '0' && ch <= '9'))
            {
                endIndex = i;
                break;
            }
            nCharsChecked++;
        }
        const result = str.substring(0, endIndex+1);
        return result;
    }
}

/**
 * 
 * @param {SpriteFrameData} frameInfo 
 * @returns {Promise<HTMLImageElement>}
 */
// A spritesheet can contain hundreds of frames. Decode its source PNG only
// once and share the same HTMLImageElement between all of those previews.
const spritesheetImageCache = new Map<string, Promise<HTMLImageElement>>();
const singleFrameImageCache = new WeakMap<File, Promise<HTMLImageElement>>();

async function decodeImageData(imgdata: string): Promise<HTMLImageElement>
{
    const imgelem = new Image();
    imgelem.decoding = 'async';
    imgelem.src = imgdata;
    await imgelem.decode();
    return imgelem;
}

export async function makeImage(frameInfo: SpriteFrameData): Promise<HTMLImageElement>
{
    if (frameInfo.type === 'single_frame')
    {
        const file = frameInfo.imgfileref;
        let imagePromise = singleFrameImageCache.get(file);
        if (!imagePromise)
        {
            imagePromise = (async () => {
                const bytes = new Uint8Array(await file.arrayBuffer());
                return decodeImageData('data:image/png;base64,' + base64EncArr(bytes));
            })();
            singleFrameImageCache.set(file, imagePromise);
            imagePromise.catch(() => singleFrameImageCache.delete(file));
        }
        return imagePromise;
    }

    const cacheKey = frameInfo.spritesheetId;
    if (!cacheKey)
        throw new Error('Spritesheet frame is missing its image cache key.');

    let imagePromise = spritesheetImageCache.get(cacheKey);
    if (!imagePromise)
    {
        const storedImage = getFromStore(spritesheet_map).get(cacheKey);
        if (!storedImage)
            throw new Error('Spritesheet image is no longer available.');

        imagePromise = decodeImageData('data:image/png;base64,' + storedImage[0]);
        spritesheetImageCache.set(cacheKey, imagePromise);
        imagePromise.catch(() => spritesheetImageCache.delete(cacheKey));
    }

    return imagePromise;
}

/**
 * 
 * @param {File} imgfileref 
 * @returns {Promise<number[]>}
 */
export async function getImageDimensions(imgfileref: File): Promise<number[]>
{
    const imgdata = 'data:image/png;base64,' + arrayBufferToBase64(await imgfileref.arrayBuffer());
    const imgelem = new Image();
    imgelem.src = imgdata;
    await imgelem.decode();
    return [ imgelem.naturalWidth, imgelem.naturalHeight ];
}

// Don't use this function for cryptography! This is only to generate image hashes for the hashmaps
export async function hashImage(imgdata: Uint8Array): Promise<string>
{
    const digest = await crypto.subtle.digest('SHA-1', imgdata)
    return base64EncArr(new Uint8Array(digest));
}


function filenameReservedRegex() {
	return /[<>:"/\\|?*\u0000-\u001F]/g;
}

function windowsReservedNameRegex() {
	return /^(con|prn|aux|nul|com\d|lpt\d)$/i;
}

// @see https://github.com/sindresorhus/valid-filename
export function isValidFilename(filename: string)
{
    if (!filename || filename.length > 255) {
		return false;
	}

	if (filenameReservedRegex().test(filename) || windowsReservedNameRegex().test(filename)) {
		return false;
	}

	if (filename === '.' || filename === '..') {
		return false;
	}

	return true;
}

export function deferTask(taskFunc: Function, delay:number = 0) {
    setTimeout(taskFunc, delay);
}

export class UIdGen{
    _val: number

    constructor()
    {
        this._val = -1;
    }

    getNewId()
    {
        this._val++;
        return this._val;
    }
}

export const uidgen = new UIdGen();