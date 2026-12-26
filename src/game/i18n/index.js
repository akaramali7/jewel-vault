/**
 * Built-in offline i18n manager for Jewel Vault.
 * Zero external translation APIs or widgets.
 * Supports: English (default), Arabic (RTL), French, Chinese, Vietnamese.
 */
import en from './en.js';
import ar from './ar.js';
import fr from './fr.js';
import zh from './zh.js';
import vi from './vi.js';

const LANG_STORAGE_KEY = 'jewel_vault_lang_v1';

export const SUPPORTED_LANGS = [
  { code: 'en', name: 'English', nativeLabel: 'English', dir: 'ltr' },
  { code: 'ar', name: 'Arabic', nativeLabel: 'العربية', dir: 'rtl' },
  { code: 'fr', name: 'French', nativeLabel: 'Français', dir: 'ltr' },
  { code: 'zh', name: 'Chinese', nativeLabel: '中文', dir: 'ltr' },
  { code: 'vi', name: 'Vietnamese', nativeLabel: 'Tiếng Việt', dir: 'ltr' },
];

const TABLES = { en, ar, fr, zh, vi };
const VALID_CODES = new Set(Object.keys(TABLES));

const ARABIC_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

export function hasArabic(str) {
  return typeof str === 'string' && ARABIC_RE.test(str);
}

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) return globalThis.localStorage;
  } catch {
    return null;
  }
  return null;
}

function normalizeLangTag(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const lower = raw.trim().toLowerCase().replace(/_/g, '-');
  const base = lower.split('-')[0];
  if (VALID_CODES.has(base)) return base;
  return null;
}

export function detectDeviceLang() {
  if (typeof navigator === 'undefined') return 'en';
  const candidates = [];
  if (Array.isArray(navigator.languages)) {
    candidates.push(...navigator.languages);
  }
  if (navigator.language) candidates.push(navigator.language);
  if (navigator.userLanguage) candidates.push(navigator.userLanguage);

  for (let i = 0; i < candidates.length; i += 1) {
    const matched = normalizeLangTag(candidates[i]);
    if (matched) return matched;
  }
  return 'en';
}

function loadInitialLang() {
  const storage = getStorage();
  if (storage) {
    try {
      const saved = normalizeLangTag(storage.getItem(LANG_STORAGE_KEY));
      if (saved) return saved;
    } catch {
      // Ignore storage read errors.
    }
  }
  return detectDeviceLang();
}

let currentLang = loadInitialLang();
const listeners = new Set();

export function getLang() {
  return currentLang;
}

export function isRtl(lang = currentLang) {
  return lang === 'ar';
}

export function getFontFamily(role = 'ui', lang = currentLang) {
  if (lang === 'ar') {
    return '"Cairo", "Noto Sans Arabic", system-ui, sans-serif';
  }
  if (lang === 'zh') {
    return '"Noto Sans SC", "Plus Jakarta Sans", system-ui, sans-serif';
  }
  if (role === 'display') {
    return '"Fraunces", Georgia, serif';
  }
  return '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
}

export function ensureLangFontsLoaded(lang = currentLang) {
  if (typeof document === 'undefined' || !document.fonts || !document.fonts.load) {
    return Promise.resolve();
  }
  const loads = [];
  if (lang === 'ar') {
    loads.push(document.fonts.load('700 24px "Cairo"'));
    loads.push(document.fonts.load('800 24px "Cairo"'));
  } else if (lang === 'zh') {
    loads.push(document.fonts.load('700 24px "Noto Sans SC"'));
    loads.push(document.fonts.load('900 24px "Noto Sans SC"'));
  } else {
    loads.push(document.fonts.load('700 24px "Plus Jakarta Sans"'));
    loads.push(document.fonts.load('800 24px "Plus Jakarta Sans"'));
  }
  return Promise.race([
    Promise.allSettled(loads),
    new Promise((resolve) => setTimeout(resolve, 650)),
  ]);
}

export function applyDocumentLang(lang = currentLang) {
  if (typeof document === 'undefined') return;
  const html = document.documentElement;
  if (html) {
    html.lang = lang;
    html.dir = isRtl(lang) ? 'rtl' : 'ltr';
    html.setAttribute('translate', 'no');
    html.classList.add('notranslate');
  }
  const canvas = document.querySelector('#game-stage canvas');
  if (canvas) {
    canvas.setAttribute('dir', isRtl(lang) ? 'rtl' : 'ltr');
    canvas.setAttribute('lang', lang);
  }
}

export function setLang(code) {
  const normalized = normalizeLangTag(code) || 'en';
  const changed = normalized !== currentLang;
  currentLang = normalized;
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(LANG_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage write errors.
    }
  }
  applyDocumentLang(normalized);
  if (changed) {
    listeners.forEach((fn) => {
      try {
        fn(normalized);
      } catch {
        // Ignore subscriber errors.
      }
    });
  }
  return normalized;
}

export function subscribeLang(fn) {
  if (typeof fn !== 'function') return () => {};
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function getByPath(obj, path) {
  const parts = String(path).split('.');
  let cur = obj;
  for (let i = 0; i < parts.length; i += 1) {
    if (cur == null || typeof cur !== 'object') return undefined;
    cur = cur[parts[i]];
  }
  return cur;
}

function interpolate(str, vars) {
  if (!vars || typeof str !== 'string') return str;
  return str.replace(/\{(\w+)\}/g, (_match, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
}

export function t(key, vars = null, lang = currentLang) {
  const table = TABLES[lang] || en;
  let val = getByPath(table, key);
  if (val === undefined) {
    val = getByPath(en, key);
  }
  if (typeof val !== 'string') {
    return val === undefined ? String(key) : String(val);
  }
  return interpolate(val, vars);
}

export function tList(key, lang = currentLang) {
  const table = TABLES[lang] || en;
  let val = getByPath(table, key);
  if (!Array.isArray(val)) {
    val = getByPath(en, key);
  }
  return Array.isArray(val) ? val : [];
}

/**
 * Ensures Phaser text fits cleanly inside `maxWidth` without overflowing buttons or badges.
 * Scales horizontally/uniformly or steps fontSize down slightly when needed.
 */
export function fitText(textObj, maxWidth, minFontSize = 11) {
  if (!textObj || !maxWidth || maxWidth <= 0) return textObj;
  // Reset any previous fit scale
  textObj.setScale(1);
  if (textObj.width <= maxWidth) return textObj;

  const currentPx = parseFloat(textObj.style && textObj.style.fontSize) || 18;
  const ratio = maxWidth / Math.max(1, textObj.width);
  const targetPx = Math.max(minFontSize, Math.floor(currentPx * ratio));
  if (targetPx < currentPx) {
    textObj.setFontSize(`${targetPx}px`);
  }
  if (textObj.width > maxWidth) {
    const scale = Math.max(0.55, maxWidth / Math.max(1, textObj.width));
    textObj.setScale(scale);
  }
  return textObj;
}

export function getBoosterLabel(key) {
  return t(`common.boosters.${key}`) || t('common.booster');
}

export function getChapterTitle(chapterNum) {
  return t(`chapters.${chapterNum}.title`);
}

export function getChapterBadge(chapterNum) {
  return t(`chapters.${chapterNum}.badge`);
}

export function getVillageGiftLabel(villageId) {
  return t(`village.giftLabels.${villageId}`);
}

export function getVillageField(villageId, field, fallback = '') {
  const key = `village.realms.${villageId}.${field}`;
  const val = t(key);
  return val === key ? fallback : val;
}

export function getBuildingField(villageId, buildingId, field, fallback = '') {
  const key = `village.realms.${villageId}.buildings.${buildingId}.${field}`;
  const val = t(key);
  return val === key ? fallback : val;
}

export function getBuildingStep(villageId, buildingId, stepIndex, fallback = {}) {
  const base = `village.realms.${villageId}.buildings.${buildingId}.steps`;
  const list = tList(base);
  const entry = list && list[stepIndex];
  if (entry && typeof entry === 'object') {
    return {
      title: entry.title || fallback.title || '',
      preview: entry.preview || fallback.preview || '',
      reaction: entry.reaction || fallback.luluReaction || '',
    };
  }
  return {
    title: fallback.title || '',
    preview: fallback.preview || '',
    reaction: fallback.luluReaction || '',
  };
}

export function getBombLabel(rawLabel) {
  const map = {
    'Blast!': 'game.bombs.blast',
    'VAULT WIPE!': 'game.bombs.vaultWipe',
    'PRISM BOOM!': 'game.bombs.prismBoom',
    'PRISM STORM!': 'game.bombs.prismStorm',
    'COLOR ZAP!': 'game.bombs.colorZap',
    'Color Zap!': 'game.bombs.colorZapTitle',
    'SUPERNOVA!': 'game.bombs.supernova',
    'MEGA CROSS!': 'game.bombs.megaCross',
    'CROSS BLAST!': 'game.bombs.crossBlast',
    'Line Blast!': 'game.bombs.lineBlast',
    'Boom!': 'game.bombs.boom',
    'Smash!': 'game.bombs.smash',
  };
  const key = map[rawLabel];
  return key ? t(key) : rawLabel;
}

// Keep document attributes synced immediately on import
applyDocumentLang(currentLang);
