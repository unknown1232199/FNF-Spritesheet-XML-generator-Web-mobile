import { writable } from 'svelte/store';
import { en } from './locales/en';
import { es } from './locales/es';
import { id } from './locales/id';

export type Language = 'en' | 'es' | 'id';

const messages: Record<Language, Record<string, string>> = { en, es, id };

function detectLanguage(): Language {
  if (typeof localStorage !== 'undefined') {
    const saved = localStorage.getItem('fnf-sprite-maker-language');
    if (saved === 'en' || saved === 'es' || saved === 'id') return saved;
  }
  if (typeof navigator !== 'undefined') {
    const preferred = navigator.language.toLowerCase();
    if (preferred.startsWith('es')) return 'es';
    if (preferred.startsWith('id')) return 'id';
  }
  return 'en';
}

export const locale = writable<Language>(detectLanguage());

if (typeof localStorage !== 'undefined') {
  locale.subscribe((language) => {
    localStorage.setItem('fnf-sprite-maker-language', language);
    if (typeof document !== 'undefined') document.documentElement.lang = language;
  });
}

export function t(key: string, language: Language = 'en'): string {
  return messages[language][key] || messages.en[key] || key;
}
