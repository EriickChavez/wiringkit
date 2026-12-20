import type {
  CircuitState,
  Umbrella,
  UmbrellaConfig,
  UmbrellaResult,
} from './types.js';

type Circuit = {
  failures: number;
  openedAt: number | undefined;
};

export function createUmbrella(config: UmbrellaConfig): Umbrella {
  const circuits = new Map<string, Circuit>();

  function getCircuit(id: string): Circuit {
    const existing = circuits.get(id);
    if (existing !== undefined) {
      return existing;
    }
    const created: Circuit = { failures: 0, openedAt: undefined };
    circuits.set(id, created);
    return created;
  }

  return {
    async run<T>(
      id: string,
      task: () => Promise<T>,
      fallback: T,
    ): Promise<UmbrellaResult<T>> {
      const circuit = getCircuit(id);
      const now = Date.now();

      const isCoolingDown =
        circuit.openedAt !== undefined &&
        now - circuit.openedAt < config.cooldownMs;

      if (isCoolingDown) {
        return {
          ok: false,
          value: fallback,
          fromFallback: true,
          error: new Error(`Circuit "${id}" is open`),
        };
      }

      try {
        const value = await task();
        circuit.failures = 0;
        circuit.openedAt = undefined;
        return { ok: true, value, fromFallback: false };
      } catch (error) {
        circuit.failures += 1;

        if (circuit.failures >= config.failureThreshold) {
          circuit.openedAt = Date.now();
        }

        return { ok: false, value: fallback, fromFallback: true, error };
      }
    },

    reset(id: string): void {
      circuits.delete(id);
    },

    snapshot(): readonly CircuitState[] {
      return Array.from(circuits.entries()).map(([id, circuit]) => ({
        id,
        failures: circuit.failures,
        isOpen: circuit.openedAt !== undefined,
        openedAt: circuit.openedAt,
      }));
    },
  };
}
