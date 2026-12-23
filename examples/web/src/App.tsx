import { useEffect, useState } from 'react';
import { fetchWiringConfig } from '@wiringkit/core';
import { flags } from './wiring/flags.js';
import { copy as copyStore } from './wiring/copy.js';
import {
  useCopy,
  useErrorTranslator,
  useFeatureFlag,
  useUmbrella,
} from './wiring/index.js';

export function App() {
  const copy = useCopy();
  const translator = useErrorTranslator();
  const umbrella = useUmbrella();
  const isNewCheckout = useFeatureFlag('newCheckout');
  const [message, setMessage] = useState('Sin probar todavía');

  useEffect(() => {
    let cancelled = false;
    void fetchWiringConfig("/config.json").then((config) => {
      if (!cancelled && config !== undefined) {
        flags.applyOverrides(config.flags);
        copyStore.applyOverrides(config.copy);
        translator.applyOverrides(config.errors);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function simulateBrokenApi() {
    const result = await umbrella.run(
      'tournaments',
      async () => {
        throw new Error('Network request failed');
      },
      [] as const,
    );

    if (!result.ok) {
      setMessage(translator.translate(result.error).message);
    }
  }

  return (
    <main>
      <h1>WiringKit Example</h1>
      <p>Copy dice: {copy.HOME_GREETING} / {copy.ERROR_NETWORK}</p>
      <p>Feature Flag newCheckout: {isNewCheckout ? 'prendido' : 'apagado'}</p>
      <button type="button" onClick={simulateBrokenApi}>
        Simular API caída
      </button>
      <p>Resultado: {message}</p>
    </main>
  );
}
