import type {
  CopyCatalog,
  CopyLocales,
  CopyOptions,
  CopyStore,
} from './types.js';

// es-MX -> [es-MX, es]; fr -> [fr]
function localeChain(locale: string): string[] {
  const normalized = locale.replace('_', '-');
  const language = normalized.split('-')[0] ?? normalized;
  return language === normalized ? [normalized] : [normalized, language];
}

export function createCopy<
  const Id extends string,
  const Locale extends string,
>(
  locales: CopyLocales<Id, Locale>,
  options?: CopyOptions<Locale>,
): CopyStore<Id> {
  const localeNames = Object.keys(locales) as Locale[];
  const defaultLocale: string =
    options?.defaultLocale ??
    (localeNames.includes('en' as Locale)
      ? 'en'
      : (localeNames[0] ?? 'en'));

  let locale: string = defaultLocale;

  // Overrides remotos por idioma: { es: { HOME_SALUDO: '...' } }
  let overrides: Record<string, Record<string, string>> = {};
  const listeners = new Set<() => void>();

  function localCatalog(name: string): CopyCatalog<Id> | undefined {
    return (locales as Record<string, CopyCatalog<Id>>)[name];
  }

  function build(): CopyCatalog<Id> {
    const result: Record<string, string> = {
      ...localCatalog(defaultLocale),
    };

    // De menos a mas especifico: idioma, region.
    for (const candidate of [...localeChain(locale)].reverse()) {
      if (candidate !== defaultLocale) {
        Object.assign(result, localCatalog(candidate));
      }
    }

    // El remoto pisa a lo local. Si un ID no existe en admin,
    // simplemente se queda el texto local.
    for (const candidate of [...localeChain(locale)].reverse()) {
      const localeOverrides = overrides[candidate];
      if (localeOverrides !== undefined) {
        Object.assign(result, localeOverrides);
      }
    }

    return result as CopyCatalog<Id>;
  }

  let current = build();

  function refresh(): void {
    current = build();
    for (const listener of listeners) listener();
  }

  return {
    get(): CopyCatalog<Id> {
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
        const id = key.slice(dot + 1);
        if (id.length === 0 || id.includes('.')) continue;
        grouped[overrideLocale] ??= {};
        grouped[overrideLocale][id] = text;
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
