import type { WiringConfig } from './types.js';

function parseBooleanRecord(input: unknown): Record<string, boolean> {
  const result: Record<string, boolean> = {};

  if (typeof input === 'object' && input !== null) {
    for (const [key, value] of Object.entries(input)) {
      if (typeof value === 'boolean') {
        result[key] = value;
      }
    }
  }

  return result;
}

function parseStringRecord(input: unknown): Record<string, string> {
  const result: Record<string, string> = {};

  if (typeof input === 'object' && input !== null) {
    for (const [key, value] of Object.entries(input)) {
      if (typeof value === 'string') {
        result[key] = value;
      }
    }
  }

  return result;
}

export function parseWiringConfig(input: unknown): WiringConfig | undefined {
  if (typeof input !== 'object' || input === null) {
    return undefined;
  }

  const record = input as Record<string, unknown>;

  if (record['version'] !== 1) {
    return undefined;
  }

  return {
    version: 1,
    flags: parseBooleanRecord(record['flags']),
    copy: parseStringRecord(record['copy']),
    errors: parseStringRecord(record['errors']),
  };
}
