export type CopyTree = {
  readonly [key: string]: string | CopyTree;
};

export type DeepPartialCopy<T extends CopyTree> = {
  readonly [K in keyof T]?: T[K] extends string
    ? string
    : T[K] extends CopyTree
      ? DeepPartialCopy<T[K]>
      : never;
};

export type CopyParams<T extends string> =
  T extends `${string}{${infer Param}}${infer Rest}`
    ? Param | CopyParams<Rest>
    : never;

export type CopyValues<T extends string> =
  [CopyParams<T>] extends [never]
    ? Record<never, never>
    : { readonly [K in CopyParams<T>]: string | number };

export type CopyOptions<L extends Record<string, CopyTree>> = {
  readonly defaultLocale?: keyof L & string;
};

export type CopyStore<T extends CopyTree = CopyTree> = {
  readonly get: () => T;
  readonly getLocale: () => string;
  readonly setLocale: (locale: string) => void;
  readonly applyOverrides: (
    overrides: Readonly<Record<string, string>>,
  ) => void;
  readonly subscribe: (listener: () => void) => () => void;
};
