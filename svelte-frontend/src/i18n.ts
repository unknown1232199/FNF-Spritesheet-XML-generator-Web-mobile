import { writable } from 'svelte/store';
import { en } from './locales/en';
import { es } from './locales/es';
import { id } from './locales/id';

export type Language = 'en' | 'es' | 'id';

const messages: Record<Language, Record<string, string>> = { en, es, id };
const LANGUAGE_STORAGE_KEY = 'fnf-sprite-maker-language';

function readSavedLanguage(): Language | null {
	try {
		const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
		return saved === 'en' || saved === 'es' || saved === 'id' ? saved : null;
	} catch (error) {
		console.warn('[FNF Sprite Maker] Language preference could not be read:', error);
		return null;
	}
}

function detectLanguage(): Language {
	const saved = readSavedLanguage();
	if (saved) return saved;

	const preferred = typeof navigator !== 'undefined'
		? (navigator.language || navigator.languages?.[0] || '').toLowerCase()
		: '';

	if (preferred.startsWith('es')) return 'es';
	if (preferred.startsWith('id')) return 'id';
	return 'en';
}

export const locale = writable<Language>(detectLanguage());

locale.subscribe((language) => {
	try {
		if (typeof window !== 'undefined') {
			window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
		}
	} catch (error) {
		console.warn('[FNF Sprite Maker] Language preference could not be saved:', error);
	}

	if (typeof document !== 'undefined') {
		document.documentElement.lang = language;
	}
});

export function t(key: string, language: Language = 'en'): string {
	return messages[language]?.[key] || messages.en[key] || key;
}
