import { createCopy } from '@wiringkit/core';

export const HOME_GREETING = 'HOME_GREETING';
export const ERROR_GENERIC = 'ERROR_GENERIC';
export const ERROR_NETWORK = 'ERROR_NETWORK';
export const ERROR_SESSION = 'ERROR_SESSION';

export const copyLocales = {
  en: {
    [HOME_GREETING]: 'Hello, {name}',
    [ERROR_GENERIC]: 'Something went wrong. Please try again.',
    [ERROR_NETWORK]: 'No connection. Check your internet.',
    [ERROR_SESSION]: 'Your session expired. Sign in again.',
  },
  es: {
    [HOME_GREETING]: 'Hola, {name}',
    [ERROR_GENERIC]: 'Algo salió mal. Inténtalo de nuevo.',
    [ERROR_NETWORK]: 'Sin conexión. Revisa tu internet.',
    [ERROR_SESSION]: 'Tu sesión expiró. Inicia sesión otra vez.',
  },
};

export const copy = createCopy(copyLocales, { defaultLocale: 'es' });
