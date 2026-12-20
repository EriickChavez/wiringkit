import { createUmbrella } from '@wiringkit/core';

export const umbrella = createUmbrella({
  failureThreshold: 3,
  cooldownMs: 30000,
});
