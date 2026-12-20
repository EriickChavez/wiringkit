import type {
  CopyStore,
  CopyTree,
  ErrorTranslator,
  FeatureFlags,
  FlagDefaults,
  Umbrella,
} from '@wiringkit/core';

export type WiringConfig<
  C extends CopyTree = CopyTree,
  F extends FlagDefaults = FlagDefaults,
> = {
  readonly copy?: C | CopyStore<C>;
  readonly flags?: FeatureFlags<F>;
  readonly translator?: ErrorTranslator;
  readonly umbrella?: Umbrella;
};

export type WiringContextValue<
  C extends CopyTree = CopyTree,
  F extends FlagDefaults = FlagDefaults,
> = WiringConfig<C, F>;
