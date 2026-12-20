import { parseWiringConfig } from './parse.js';
import type { WiringConfig } from './types.js';

export type FetchWiringConfigOptions = {
  readonly timeoutMs?: number;
};

export async function fetchWiringConfig(
  url: string,
  options?: FetchWiringConfigOptions,
): Promise<WiringConfig | undefined> {
  const timeoutMs = options?.timeoutMs ?? 5000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      return undefined;
    }

    const data: unknown = await response.json();
    return parseWiringConfig(data);
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}
