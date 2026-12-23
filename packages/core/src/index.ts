export const WIRINGKIT_CORE_VERSION = '0.0.1' as const;

export { defineCopy, formatCopy, createCopy, copyToCsv } from './copy/index.js';
export type { CopyCatalog, CopyLocales, CopyOptions, CopyParams, CopyValues, CopyStore } from './copy/index.js';

export { createErrorTranslator } from './errors/index.js';
export type {
  ErrorRule,
  ErrorTranslator,
  ErrorTranslatorConfig,
  TranslatedError,
} from './errors/index.js';

export { createFeatureFlags } from './flags/index.js';
export type { FeatureFlags, FlagDefaults } from './flags/index.js';

export { createUmbrella } from './umbrella/index.js';
export type {
  CircuitState,
  Umbrella,
  UmbrellaConfig,
  UmbrellaResult,
} from './umbrella/index.js';

export { parseWiringConfig, fetchWiringConfig, loadWiringConfig } from './config/index.js';
export type { FetchWiringConfigOptions } from './config/index.js';
export type {
  LoadWiringConfigOptions,
  LoadedWiringConfig,
  WiringConfigCache,
  WiringConfigSource,
} from './config/index.js';
export type { WiringConfig } from './config/index.js';
