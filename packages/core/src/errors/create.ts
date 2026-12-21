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
    const record = error as unknown as Record<string, unknown>;
    const signals = [error.name, error.message];
    for (const key of ['code', 'status'] as const) {
      const value = record[key];
      if (typeof value === 'string' || typeof value === 'number') {
        signals.push(String(value));
      }
    }
    return signals;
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
  const overrides = new Map<string, string>();

  return {
    applyOverrides(external: Readonly<Record<string, string>>): void {
      for (const [key, message] of Object.entries(external)) {
        overrides.set(key, message);
      }
    },

    translate(error: unknown): TranslatedError {
      const signals = extractSignals(error).map((signal) =>
        signal.toLowerCase(),
      );

      for (const rule of config.rules) {
        const matched = rule.match.some((pattern) =>
          signals.some((signal) => signal.includes(pattern.toLowerCase())),
        );

        if (matched) {
          return {
            id: rule.id,
            message: overrides.get(rule.id) ?? rule.message,
            isFallback: false,
          };
        }
      }

      for (const [code, message] of overrides.entries()) {
        if (signals.some((signal) => signal.includes(code.toLowerCase()))) {
          return { id: code, message, isFallback: false };
        }
      }

      return { id: 'unknown', message: config.fallback, isFallback: true };
    },
  };
}
