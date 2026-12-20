import { createErrorTranslator } from '@wiringkit/core';
import { copy } from './copy.js';

export const translator = createErrorTranslator({
  fallback: copy.get().errors.generic,
  rules: [
    {
      id: 'network',
      match: ['network request failed', 'fetch failed'],
      message: copy.get().errors.network,
    },
    {
      id: 'session',
      match: ['401', 'unauthorized'],
      message: copy.get().errors.session,
    },
  ],
});
