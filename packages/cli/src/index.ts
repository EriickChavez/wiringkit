#!/usr/bin/env node
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ALL_MODULES = ['copy', 'errors', 'flags', 'umbrella'] as const;
type ModuleName = (typeof ALL_MODULES)[number];

function isModuleName(value: string): value is ModuleName {
  return (ALL_MODULES as readonly string[]).includes(value);
}

function parseModules(args: readonly string[]): ModuleName[] {
  const index = args.indexOf('--modules');
  if (index === -1) {
    return [...ALL_MODULES];
  }

  const raw = args[index + 1];
  if (raw === undefined) {
    console.error('WiringKit: --modules needs a value, e.g. --modules copy,flags');
    process.exit(1);
  }

  const requested = raw.split(',').map((name) => name.trim());
  const invalid = requested.filter((name) => !isModuleName(name));

  if (invalid.length > 0) {
    console.error(`WiringKit: unknown module(s): ${invalid.join(', ')}`);
    console.error(`Available modules: ${ALL_MODULES.join(', ')}`);
    process.exit(1);
  }

  return requested.filter(isModuleName);
}

const TEMPLATES: Record<ModuleName, { file: string; content: string }> = {
  copy: {
    file: 'copy.ts',
    content: `import { defineCopy } from '@wiringkit/core';

export const copy = defineCopy({
  errors: {
    generic: 'Algo salió mal. Inténtalo de nuevo.',
    network: 'Sin conexión. Revisa tu internet.',
    session: 'Tu sesión expiró. Inicia sesión otra vez.',
  },
});
`,
  },
  errors: {
    file: 'errors.ts',
    content: `import { createErrorTranslator } from '@wiringkit/core';
import { copy } from './copy.js';

export const translator = createErrorTranslator({
  fallback: copy.errors.generic,
  rules: [
    {
      id: 'network',
      match: ['network request failed', 'fetch failed'],
      message: copy.errors.network,
    },
    {
      id: 'session',
      match: ['401', 'unauthorized'],
      message: copy.errors.session,
    },
  ],
});
`,
  },
  flags: {
    file: 'flags.ts',
    content: `import { createFeatureFlags } from '@wiringkit/core';

export const flags = createFeatureFlags({
  newCheckout: false,
});
`,
  },
  umbrella: {
    file: 'umbrella.ts',
    content: `import { createUmbrella } from '@wiringkit/core';

export const umbrella = createUmbrella({
  failureThreshold: 3,
  cooldownMs: 30000,
});
`,
  },
};

function buildIndex(modules: readonly ModuleName[]): string {
  const imports: string[] = [];
  const entries: string[] = [];

  if (modules.includes('copy')) {
    imports.push(`import { copy } from './copy.js';`);
    entries.push('copy');
  }
  if (modules.includes('errors')) {
    imports.push(`import { translator } from './errors.js';`);
    entries.push('translator');
  }
  if (modules.includes('flags')) {
    imports.push(`import { flags } from './flags.js';`);
    entries.push('flags');
  }
  if (modules.includes('umbrella')) {
    imports.push(`import { umbrella } from './umbrella.js';`);
    entries.push('umbrella');
  }

  return `import { createWiring } from '@wiringkit/react';
${imports.join('\n')}

const wiring = createWiring({ ${entries.join(', ')} });

export const {
  WiringProvider,
  useWiring,
  useCopy,
  useFeatureFlag,
  useErrorTranslator,
  useUmbrella,
} = wiring;
`;
}

function init(args: readonly string[]): void {
  const modules = parseModules(args);

  if (modules.includes('errors') && !modules.includes('copy')) {
    console.error(
      'WiringKit: "errors" needs "copy" because its messages live in Copy.',
    );
    console.error('Try: wiringkit init --modules copy,errors');
    process.exit(1);
  }

  const targetDir = join(process.cwd(), 'src', 'wiring');

  if (existsSync(targetDir)) {
    console.error(`WiringKit: ${targetDir} already exists. Nothing was changed.`);
    process.exit(1);
  }

  mkdirSync(targetDir, { recursive: true });

  for (const moduleName of modules) {
    const template = TEMPLATES[moduleName];
    writeFileSync(join(targetDir, template.file), template.content);
  }

  writeFileSync(join(targetDir, 'index.ts'), buildIndex(modules));

  console.log('WiringKit installed.');
  console.log(`Modules: ${modules.join(', ')}`);
  console.log('Created: src/wiring/');
  console.log('');
  console.log('Next step: wrap your app with <WiringProvider> from src/wiring.');
}

const [command, ...rest] = process.argv.slice(2);

if (command === 'init') {
  init(rest);
} else {
  console.log('WiringKit CLI');
  console.log('');
  console.log('Usage:');
  console.log('  wiringkit init [--modules copy,errors,flags,umbrella]');
}
