export type WiringConfig = {
  readonly version: 1;
  readonly flags: Readonly<Record<string, boolean>>;
  readonly copy: Readonly<Record<string, string>>;
  readonly errors: Readonly<Record<string, string>>;
};
