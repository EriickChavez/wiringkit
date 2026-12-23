import { createContext, useContext, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type {
  CopyCatalog,
  CopyStore,
  ErrorTranslator,
  FlagDefaults,
  Umbrella,
} from '@wiringkit/core';
import type { WiringConfig, WiringContextValue } from './types.js';

export function createWiring<
  Id extends string = string,
  F extends FlagDefaults = FlagDefaults,
>(config: WiringConfig<Id, F>) {
  const WiringContext = createContext<
    WiringContextValue<Id, F> | undefined
  >(undefined);

  function WiringProvider({
    children,
  }: {
    readonly children: ReactNode;
  }) {
    return (
      <WiringContext.Provider value={config}>
        {children}
      </WiringContext.Provider>
    );
  }

  function useWiring(): WiringContextValue<Id, F> {
    const value = useContext(WiringContext);
    if (value === undefined) {
      throw new Error(
        'WiringKit: useWiring must be used inside <WiringProvider>.',
      );
    }
    return value;
  }

  function useCopy(): CopyCatalog<Id> {
    const { copy } = useWiring();
    if (copy === undefined) {
      throw new Error(
        'WiringKit: Copy is not configured. Pass "copy" to createWiring().',
      );
    }

    const isStore =
      typeof copy === 'object' &&
      copy !== null &&
      'applyOverrides' in copy &&
      'subscribe' in copy &&
      'get' in copy;

    const store = isStore ? (copy as CopyStore<Id>) : undefined;

    return useSyncExternalStore(
      store ? store.subscribe : () => () => undefined,
      () => (store ? store.get() : (copy as CopyCatalog<Id>)),
      () => (store ? store.get() : (copy as CopyCatalog<Id>)),
    );
  }

  function useLocale(): {
    readonly locale: string;
    readonly setLocale: (locale: string) => void;
  } {
    const { copy } = useWiring();
    const store =
      copy !== undefined &&
      typeof copy === 'object' &&
      'setLocale' in copy &&
      'getLocale' in copy &&
      'subscribe' in copy
        ? (copy as CopyStore<Id>)
        : undefined;
    if (store === undefined) {
      throw new Error(
        'WiringKit: Copy is not configured. Pass "copy" to createWiring().',
      );
    }
    const locale = useSyncExternalStore(
      store.subscribe,
      () => store.getLocale(),
      () => store.getLocale(),
    );
    return { locale, setLocale: store.setLocale };
  }

  function useFeatureFlag(flag: keyof F): boolean {
    const { flags } = useWiring();
    if (flags === undefined) {
      throw new Error(
        'WiringKit: Feature Flags is not configured. Pass "flags" to createWiring().',
      );
    }
    return useSyncExternalStore(
      flags.subscribe,
      () => flags.isEnabled(flag),
      () => flags.isEnabled(flag),
    );
  }

  function useErrorTranslator(): ErrorTranslator {
    const { translator } = useWiring();
    if (translator === undefined) {
      throw new Error(
        'WiringKit: Error Translator is not configured. Pass "translator" to createWiring().',
      );
    }
    return translator;
  }

  function useUmbrella(): Umbrella {
    const { umbrella } = useUmbrellaContext();
    return umbrella;
  }

  function useUmbrellaContext(): { readonly umbrella: Umbrella } {
    const { umbrella } = useWiring();
    if (umbrella === undefined) {
      throw new Error(
        'WiringKit: Umbrella is not configured. Pass "umbrella" to createWiring().',
      );
    }
    return { umbrella };
  }

  return {
    WiringProvider,
    useWiring,
    useCopy,
    useLocale,
    useFeatureFlag,
    useErrorTranslator,
    useUmbrella,
  } as const;
}
