import { createCopy } from '@wiringkit/core';

export const copy = createCopy({
  errors: {
    generic: 'Algo salió mal. Inténtalo de nuevo.',
    network: 'Sin conexión. Revisa tu internet.',
    session: 'Tu sesión expiró. Inicia sesión otra vez.',
  },
});
