export type UmbrellaConfig = {
  readonly failureThreshold: number;
  readonly cooldownMs: number;
};

export type UmbrellaResult<T> =
  | { readonly ok: true; readonly value: T; readonly fromFallback: false }
  | {
      readonly ok: false;
      readonly value: T;
      readonly fromFallback: true;
      readonly error: unknown;
    };

export type CircuitState = {
  readonly id: string;
  readonly failures: number;
  readonly isOpen: boolean;
  readonly openedAt: number | undefined;
};

export type Umbrella = {
  readonly run: <T>(
    id: string,
    task: () => Promise<T>,
    fallback: T,
  ) => Promise<UmbrellaResult<T>>;
  readonly reset: (id: string) => void;
  readonly snapshot: () => readonly CircuitState[];
};
