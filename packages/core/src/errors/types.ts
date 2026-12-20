export type ErrorRule = {
  readonly id: string;
  readonly match: readonly string[];
  readonly message: string;
};

export type ErrorTranslatorConfig = {
  readonly fallback: string;
  readonly rules: readonly ErrorRule[];
};

export type TranslatedError = {
  readonly id: string;
  readonly message: string;
  readonly isFallback: boolean;
};

export type ErrorTranslator = {
  readonly translate: (error: unknown) => TranslatedError;
  readonly applyOverrides: (
    overrides: Readonly<Record<string, string>>,
  ) => void;
};
