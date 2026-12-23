import type {
  CopyCatalog,
  CopyStore,
  ErrorTranslator,
  FeatureFlags,
  FlagDefaults,
  Umbrella,
} from '@wiringkit/core';

export type WiringConfig<
  Id extends string = string,
  F extends FlagDefaults = FlagDefaults,
> = {
  readonly copy?: CopyCatalog<Id> | CopyStore<Id>;
  readonly flags?: FeatureFlags<F>;
  readonly translator?: ErrorTranslator;
  readonly umbrella?: Umbrella;
};

export type WiringContextValue<
  Id extends string = string,
  F extends FlagDefaults = FlagDefaults,
> = WiringConfig<Id, F>;
