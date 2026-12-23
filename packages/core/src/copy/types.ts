export type CopyCatalog<Id extends string = string> = {
  readonly [K in Id]: string;
};

export type CopyLocales<
  Id extends string = string,
  Locale extends string = string,
> = {
  readonly [L in Locale]: CopyCatalog<Id>;
};

export type CopyParams<T extends string> =
  T extends `${string}{${infer Param}}${infer Rest}`
    ? Param | CopyParams<Rest>
    : never;

export type CopyValues<T extends string> =
  [CopyParams<T>] extends [never]
    ? Record<never, never>
    : { readonly [K in CopyParams<T>]: string | number };

export type CopyOptions<Locale extends string = string> = {
  readonly defaultLocale?: Locale;
};

export type CopyStore<Id extends string = string> = {
  readonly get: () => CopyCatalog<Id>;
  readonly getLocale: () => string;
  readonly setLocale: (locale: string) => void;
  readonly applyOverrides: (
    overrides: Readonly<Record<string, string>>,
  ) => void;
  readonly subscribe: (listener: () => void) => () => void;
};
