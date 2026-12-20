import type { FeatureFlags, FlagDefaults } from './types.js';

export function createFeatureFlags<const T extends FlagDefaults>(
  defaults: T,
): FeatureFlags<T> {
  const overrides = new Map<keyof T, boolean>();

  return {
    isEnabled(flag: keyof T): boolean {
      return overrides.get(flag) ?? defaults[flag] ?? false;
    },

    setOverride(flag: keyof T, value: boolean | undefined): void {
      if (value === undefined) {
        overrides.delete(flag);
        return;
      }
      overrides.set(flag, value);
    },

    clearOverrides(): void {
      overrides.clear();
    },

    snapshot(): Readonly<Record<keyof T, boolean>> {
      const result = {} as Record<keyof T, boolean>;
      for (const key of Object.keys(defaults) as (keyof T)[]) {
        result[key] = overrides.get(key) ?? defaults[key] ?? false;
      }
      return result;
    },
  };
}
