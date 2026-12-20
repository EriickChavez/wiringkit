import type { WiringConfig } from './types.js';

export function parseWiringConfig(input: unknown): WiringConfig | undefined {
  if (typeof input !== 'object' || input === null) {
    return undefined;
  }

  const record = input as Record<string, unknown>;

  if (record['version'] !== 1) {
    return undefined;
  }

  const rawFlags = record['flags'];
  const flags: Record<string, boolean> = {};

  if (typeof rawFlags === 'object' && rawFlags !== null) {
    for (const [key, value] of Object.entries(rawFlags)) {
      if (typeof value === 'boolean') {
        flags[key] = value;
      }
    }
  }

  return { version: 1, flags };
}
