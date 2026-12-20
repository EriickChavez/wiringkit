export type CopyTree = {
  readonly [key: string]: string | CopyTree;
};

export type CopyParams<T extends string> =
  T extends `${string}{${infer Param}}${infer Rest}`
    ? Param | CopyParams<Rest>
    : never;

export type CopyValues<T extends string> =
  [CopyParams<T>] extends [never]
    ? Record<never, never>
    : { readonly [K in CopyParams<T>]: string | number };
