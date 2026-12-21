import type { CopyOptions, CopyStore, CopyTree } from './types.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function cloneTree(tree: CopyTree): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(tree)) {
    result[key] = typeof value === 'string' ? value : cloneTree(value);
  }
  return result;
}

function mergeTree(
  base: Record<string, unknown>,
  overlay: CopyTree | undefined,
): Record<string, unknown> {
  if (overlay === undefined) return base;
  for (const [key, value] of Object.entries(overlay)) {
    if (typeof value === 'string') {
      base[key] = value;
    } else {
      const next = isRecord(base[key]) ? (base[key] as Record<string, unknown>) : {};
      base[key] = mergeTree(next, value);
    }
  }
  return base;
}

function setByPath(tree: Record<string, unknown>, path: string, text: string): void {
  const parts = path.split('.').filter((part) => part.length > 0);
  if (parts.length === 0) return;
  let current: Record<string, unknown> = tree;
  for (const part of parts.slice(0, -1)) {
    if (!isRecord(current[part])) current[part] = {};
    current = current[part] as Record<string, unknown>;
  }
  const lastPart = parts[parts.length - 1];
  if (lastPart === undefined) return;
  current[lastPart] = text;
}

// es-MX -> [es-MX, es]; fr -> [fr]
function localeChain(locale: string): string[] {
  const normalized = locale.replace('_', '-');
  const language = normalized.split('-')[0] ?? normalized;
  return language === normalized ? [normalized] : [normalized, language];
}

export function createCopy<const L extends Record<string, CopyTree>>(
  locales: L,
  options?: CopyOptions<L>,
): CopyStore<L[keyof L]> {
  const defaultLocale =
    options?.defaultLocale ?? ('en' in locales ? 'en' : (Object.keys(locales)[0] ?? 'en'));
  let locale: string = defaultLocale;
  // Overrides remotos por idioma: { es: { 'home.title': '...' } }
  let overrides: Record<string, Record<string, string>> = {};
  const listeners = new Set<() => void>();

  function build(): L[keyof L] {
    const tree = cloneTree(locales[defaultLocale] ?? {});
    // De menos a mas especifico: default, idioma, region.
    for (const candidate of [...localeChain(locale)].reverse()) {
      if (candidate !== defaultLocale) mergeTree(tree, locales[candidate]);
    }
    for (const candidate of [...localeChain(locale)].reverse()) {
      const localeOverrides = overrides[candidate];
      if (localeOverrides !== undefined) {
        for (const [path, text] of Object.entries(localeOverrides)) {
          setByPath(tree, path, text);
        }
      }
    }
    return tree as L[keyof L];
  }

  let current = build();

  function refresh(): void {
    current = build();
    for (const listener of listeners) listener();
  }

  return {
    get(): L[keyof L] {
      return current;
    },
    getLocale(): string {
      return locale;
    },
    setLocale(next: string): void {
      if (next === locale) return;
      locale = next;
      refresh();
    },
    applyOverrides(next: Readonly<Record<string, string>>): void {
      const grouped: Record<string, Record<string, string>> = {};
      for (const [key, text] of Object.entries(next)) {
        const dot = key.indexOf('.');
        if (dot <= 0) continue;
        const overrideLocale = key.slice(0, dot);
        const path = key.slice(dot + 1);
        grouped[overrideLocale] ??= {};
        grouped[overrideLocale][path] = text;
      }
      overrides = grouped;
      refresh();
    },
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
