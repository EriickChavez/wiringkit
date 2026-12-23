import { fetchWiringConfig } from './fetch.js';
import { parseWiringConfig } from './parse.js';
import type { WiringConfig } from './types.js';

/**
 * Storage for the last good config. Core stays platform agnostic:
 * web passes localStorage, React Native passes AsyncStorage or MMKV.
 */
export type WiringConfigCache = {
  readonly read: () => string | null | Promise<string | null>;
  readonly write: (value: string) => void | Promise<void>;
};

export type WiringConfigSource = 'cache' | 'network';

export type LoadWiringConfigOptions = {
  readonly timeoutMs?: number;
  readonly cache?: WiringConfigCache;
  readonly onConfig?: (
    config: WiringConfig,
    source: WiringConfigSource,
  ) => void;
};

export type LoadedWiringConfig = {
  readonly config: WiringConfig;
  readonly source: WiringConfigSource;
};

async function readCache(
  cache: WiringConfigCache,
): Promise<WiringConfig | undefined> {
  try {
    const raw = await cache.read();
    if (raw === null || raw === '') {
      return undefined;
    }
    return parseWiringConfig(JSON.parse(raw) as unknown);
  } catch {
    return undefined;
  }
}

async function writeCache(
  cache: WiringConfigCache,
  config: WiringConfig,
): Promise<void> {
  try {
    await cache.write(JSON.stringify(config));
  } catch {
    // A full or unavailable storage must never break startup.
  }
}

/**
 * Applies the cached config first so the app starts with the last
 * known overrides, then fetches a fresh one, applies it and caches
 * it. If the network fails, the cached config stays applied.
 */
export async function loadWiringConfig(
  url: string,
  options?: LoadWiringConfigOptions,
): Promise<LoadedWiringConfig | undefined> {
  const cache = options?.cache;
  let loaded: LoadedWiringConfig | undefined;

  if (cache !== undefined) {
    const cached = await readCache(cache);
    if (cached !== undefined) {
      loaded = { config: cached, source: 'cache' };
      options?.onConfig?.(cached, 'cache');
    }
  }

  const fresh = await fetchWiringConfig(
    url,
    options?.timeoutMs === undefined
      ? undefined
      : { timeoutMs: options.timeoutMs },
  );

  if (fresh !== undefined) {
    if (cache !== undefined) {
      await writeCache(cache, fresh);
    }
    loaded = { config: fresh, source: 'network' };
    options?.onConfig?.(fresh, 'network');
  }

  return loaded;
}
