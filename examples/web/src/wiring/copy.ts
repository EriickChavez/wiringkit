import { defineCopy } from '@wiringkit/core';

export const copy = defineCopy({
  errors: {
    generic: 'Algo salió mal. Inténtalo de nuevo.',
    network: 'Sin conexión. Revisa tu internet.',
    session: 'Tu sesión expiró. Inicia sesión otra vez.',
  },
});
