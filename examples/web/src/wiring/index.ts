import { createWiring } from '@wiringkit/react';
import { copy } from './copy.js';
import { translator } from './errors.js';
import { flags } from './flags.js';
import { umbrella } from './umbrella.js';

const wiring = createWiring({ copy, translator, flags, umbrella });

export const {
  WiringProvider,
  useWiring,
  useCopy,
  useFeatureFlag,
  useErrorTranslator,
  useUmbrella,
} = wiring;
