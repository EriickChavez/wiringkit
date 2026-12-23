import { createErrorTranslator } from '@wiringkit/core';
import { copy } from './copy.js';

export const translator = createErrorTranslator({
  fallback: copy.get().ERROR_GENERIC,
  rules: [
    {
      id: 'network',
      match: ['network request failed', 'fetch failed'],
      message: copy.get().ERROR_NETWORK,
    },
    {
      id: 'session',
      match: ['401', 'unauthorized'],
      message: copy.get().ERROR_SESSION,
    },
  ],
});
