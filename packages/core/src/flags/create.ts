import type { FeatureFlags, FlagDefaults } from './types.js';

export function createFeatureFlags<const T extends FlagDefaults>(
  defaults: T,
): FeatureFlags<T> {
  const overrides = new Map<keyof T, boolean>();
  const listeners = new Set<() => void>();

  function notify(): void {
    for (const listener of listeners) {
      listener();
    }
  }

  return {
    isEnabled(flag: keyof T): boolean {
      return overrides.get(flag) ?? defaults[flag] ?? false;
    },

    setOverride(flag: keyof T, value: boolean | undefined): void {
      if (value === undefined) {
        overrides.delete(flag);
      } else {
        overrides.set(flag, value);
      }
      notify();
    },

    clearOverrides(): void {
      overrides.clear();
      notify();
    },

    applyOverrides(external: Readonly<Record<string, boolean>>): void {
      for (const [key, value] of Object.entries(external)) {
        if (key in defaults) {
          overrides.set(key as keyof T, value);
        }
      }
      notify();
    },

    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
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
