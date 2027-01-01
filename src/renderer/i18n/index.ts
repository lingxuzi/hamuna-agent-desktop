import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import { resolveEffectiveLocale, type SupportedLocale } from '../../shared/i18n';
import appZh from './locales/zh-CN/app.json';
import commonZh from './locales/zh-CN/common.json';
import launcherZh from './locales/zh-CN/launcher.json';

type NamespaceBundle = Record<string, Record<string, unknown>>;

// zh-CN core namespaces are the default UI language and the i18next fallback, so
// they stay in the entry chunk. en-US ships as a lazy chunk (see
// locales/en-US/index.ts); bundling both in the entry put ~230KB of unused
// English copy on every Chinese user's startup path. The initial locale is
// awaited below (top-level await) so an English UI never paints raw keys while
// the chunk loads.
//
// zh-CN settings, task and chat are also deferred: settings/task are ~127KB and
// chat ~93KB of JSON only needed once a conversation or settings surface mounts.
// Pages and lazily-mounted dialogs await preloadNamespaces() with their component
// chunk (loadWithNamespaces) so the namespace is registered before first render —
// no raw-key flash.
export const zhCNResources: NamespaceBundle = {
  app: appZh,
  common: commonZh,
  launcher: launcherZh,
};

const eagerLocaleResources: Partial<Record<SupportedLocale, NamespaceBundle>> = {
  'zh-CN': zhCNResources,
};

const lazyLocaleLoaders: Partial<Record<SupportedLocale, () => Promise<NamespaceBundle>>> = {
  'en-US': () => import('./locales/en-US').then((mod) => mod.enUSResources),
};

const deferredNamespaceLoaders: Partial<Record<SupportedLocale, Record<string, () => Promise<Record<string, unknown>>>>> = {
  'zh-CN': {
    chat: () => import('./locales/zh-CN/chat.json').then((mod) => mod.default),
    settings: () => import('./locales/zh-CN/settings.json').then((mod) => mod.default),
    task: () => import('./locales/zh-CN/task.json').then((mod) => mod.default),
  },
};

const namespaceLoadPromises = new Map<string, Promise<void>>();

// Tests import i18next and call t() synchronously, so make the deferred namespaces
// part of the initial bundle under Vitest. Production builds fold this branch away.
if (import.meta.env.MODE === 'test') {
  const [chat, settings, task] = await Promise.all([
    import('./locales/zh-CN/chat.json'),
    import('./locales/zh-CN/settings.json'),
    import('./locales/zh-CN/task.json'),
  ]);
  zhCNResources.chat = chat.default;
  zhCNResources.settings = settings.default;
  zhCNResources.task = task.default;
}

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
  const eager = eagerLocaleResources[locale];
  if (eager) {
    const deferred = Object.keys(deferredNamespaceLoaders[locale] ?? {});
    if (deferred.length > 0) {
      await Promise.all(deferred.map((namespace) => ensureNamespace(locale, namespace)));
    }
    return;
  }
  const bundle = await fetchLocaleResources(locale);
  if (!bundle) return;
  for (const [namespace, data] of Object.entries(bundle)) {
    i18n.addResourceBundle(locale, namespace, data, true, true);
  }
}

/**
 * Load one deferred namespace for a locale (idempotent, in-flight deduped).
 * Used by preloadNamespaces/loadWithNamespaces before rendering a page or
 * lazily-mounted dialog that translates in a deferred namespace.
 */
export async function ensureNamespace(locale: SupportedLocale, namespace: string): Promise<void> {
  if (i18n.hasResourceBundle(locale, namespace)) return;
  const key = `${locale}:${namespace}`;
  const inFlight = namespaceLoadPromises.get(key);
  if (inFlight) return inFlight;
  const loader = deferredNamespaceLoaders[locale]?.[namespace];
  if (!loader) {
    if (lazyLocaleLoaders[locale]) await ensureLocaleResources(locale);
    return;
  }
  const promise = loader()
    .then((data) => {
      i18n.addResourceBundle(locale, namespace, data, true, true);
    })
    .catch((err) => {
      console.warn(`[i18n] failed to load ${locale}/${namespace} resources:`, err);
    })
    .finally(() => {
      namespaceLoadPromises.delete(key);
    });
  namespaceLoadPromises.set(key, promise);
  return promise;
}

/** Load deferred namespaces for the active locale (plus the zh-CN fallback). */
export async function preloadNamespaces(namespaces: string[]): Promise<void> {
  const active = i18n.language === 'en-US' || i18n.language === 'zh-CN' ? i18n.language : 'zh-CN';
  const locales = active === 'zh-CN' ? (['zh-CN'] as const) : (['zh-CN', 'en-US'] as const);
  await Promise.all(locales.map((locale) => Promise.all(namespaces.map((ns) => ensureNamespace(locale, ns)))));
}

/** Await a lazy component chunk together with the namespaces it renders with. */
export async function loadWithNamespaces<T>(loader: () => Promise<T>, namespaces: string[]): Promise<T> {
  const [mod] = await Promise.all([loader(), preloadNamespaces(namespaces)]);
  return mod;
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
