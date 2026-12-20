import type {
  ErrorTranslator,
  ErrorTranslatorConfig,
  TranslatedError,
} from './types.js';

function extractSignals(error: unknown): readonly string[] {
  if (typeof error === 'string') {
    return [error];
  }

  if (error instanceof Error) {
    return [error.name, error.message];
  }

  if (typeof error === 'object' && error !== null) {
    const record = error as Record<string, unknown>;
    const signals: string[] = [];

    for (const key of ['code', 'message', 'status', 'name'] as const) {
      const value = record[key];
      if (typeof value === 'string' || typeof value === 'number') {
        signals.push(String(value));
      }
    }

    return signals;
  }

  return [];
}

export function createErrorTranslator(
  config: ErrorTranslatorConfig,
): ErrorTranslator {
  return {
    translate(error: unknown): TranslatedError {
      const signals = extractSignals(error).map((signal) =>
        signal.toLowerCase(),
      );

      for (const rule of config.rules) {
        const matched = rule.match.some((pattern) =>
          signals.some((signal) => signal.includes(pattern.toLowerCase())),
        );

        if (matched) {
          return { id: rule.id, message: rule.message, isFallback: false };
        }
      }

      return { id: 'unknown', message: config.fallback, isFallback: true };
    },
  };
}
