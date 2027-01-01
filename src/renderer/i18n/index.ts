import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import { resolveEffectiveLocale, type SupportedLocale } from '../../shared/i18n';
import appZh from './locales/zh-CN/app.json';
import chatZh from './locales/zh-CN/chat.json';
import commonZh from './locales/zh-CN/common.json';
import launcherZh from './locales/zh-CN/launcher.json';
import settingsZh from './locales/zh-CN/settings.json';
import taskZh from './locales/zh-CN/task.json';

type NamespaceBundle = Record<string, Record<string, unknown>>;

// zh-CN is both the default UI language and the i18next fallback, so it stays
// in the entry chunk. en-US ships as a lazy chunk (see locales/en-US/index.ts):
// bundling both in the entry put ~230KB of unused English copy on every
// Chinese user's startup path. The initial locale is awaited below (top-level
// await) so an English UI never paints raw keys while the chunk loads.
export const zhCNResources = {
  app: appZh,
  chat: chatZh,
  common: commonZh,
  launcher: launcherZh,
  settings: settingsZh,
  task: taskZh,
} as const;

const eagerLocaleResources: Partial<Record<SupportedLocale, NamespaceBundle>> = {
  'zh-CN': zhCNResources,
};

const lazyLocaleLoaders: Partial<Record<SupportedLocale, () => Promise<NamespaceBundle>>> = {
  'en-US': () => import('./locales/en-US').then((mod) => mod.enUSResources),
};

async function fetchLocaleResources(locale: SupportedLocale): Promise<NamespaceBundle | null> {
  const eager = eagerLocaleResources[locale];
  if (eager) return eager;
  const load = lazyLocaleLoaders[locale];
  if (!load) return null;
  try {
    const bundle = await load();
    eagerLocaleResources[locale] = bundle;
    delete lazyLocaleLoaders[locale];
    return bundle;
  } catch (err) {
    // Chunk fetch failed (e.g. stale asset after an in-place update): keep
    // booting with zh-CN fallback rather than rejecting the whole entry.
    console.warn(`[i18n] failed to load ${locale} resources:`, err);
    return null;
  }
}

/**
 * Load a locale's translation chunks (if not already loaded) and register
 * them with i18next. MUST be awaited before `i18n.changeLanguage(locale)` —
 * switching to a lazy locale before its bundle is registered would render
 * fallback strings (or raw keys) until the chunk resolves.
 */
export async function ensureLocaleResources(locale: SupportedLocale): Promise<void> {
  if (eagerLocaleResources[locale]) return;
  const bundle = await fetchLocaleResources(locale);
  if (!bundle) return;
  for (const [namespace, data] of Object.entries(bundle)) {
    i18n.addResourceBundle(locale, namespace, data, true, true);
  }
}

export const DEFAULT_I18N_NAMESPACE = 'common';

export function getBrowserSystemLocale(): string | undefined {
  if (typeof navigator === 'undefined') return undefined;
  return navigator.languages?.[0] ?? navigator.language;
}

export function getInitialLocale(): SupportedLocale {
  const systemLocale = getBrowserSystemLocale();
  return systemLocale ? resolveEffectiveLocale('system', systemLocale) : 'zh-CN';
}

const initialLocale = getInitialLocale();
const initialBundle = eagerLocaleResources[initialLocale] ?? await fetchLocaleResources(initialLocale);

void i18n
  .use(initReactI18next)
  .init({
    resources: {
      ...(initialBundle ? { [initialLocale]: initialBundle } : {}),
      'zh-CN': zhCNResources,
    },
    lng: initialLocale,
    fallbackLng: 'zh-CN',
    defaultNS: DEFAULT_I18N_NAMESPACE,
    ns: ['common', 'app', 'settings', 'chat', 'launcher', 'task'],
    partialBundledLanguages: true,
    interpolation: {
      escapeValue: false,
    },
    react: {
      useSuspense: false,
    },
  });

export { i18n };
