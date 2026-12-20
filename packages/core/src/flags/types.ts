export type FlagDefaults = {
  readonly [key: string]: boolean;
};

export type FeatureFlags<T extends FlagDefaults> = {
  readonly isEnabled: (flag: keyof T) => boolean;
  readonly setOverride: (flag: keyof T, value: boolean | undefined) => void;
  readonly clearOverrides: () => void;
  readonly snapshot: () => Readonly<Record<keyof T, boolean>>;
};
