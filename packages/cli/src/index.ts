#!/usr/bin/env node
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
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
    content: `import { createCopy } from '@wiringkit/core';

// Add every locale your app supports. Missing texts fall back to English.
export const copy = createCopy({
  en: {
    errors: {
      generic: 'Something went wrong. Please try again.',
      network: 'No connection. Check your internet.',
      session: 'Your session expired. Sign in again.',
    },
  },
  es: {
    errors: {
      generic: 'Algo salió mal. Inténtalo de nuevo.',
      network: 'Sin conexión. Revisa tu internet.',
      session: 'Tu sesión expiró. Inicia sesión otra vez.',
    },
  },
});

// Start in the device language.
try {
  copy.setLocale(Intl.DateTimeFormat().resolvedOptions().locale);
} catch {
  // Keep the default locale.
}
`,
  },
  errors: {
    file: 'errors.ts',
    content: `import { createErrorTranslator } from '@wiringkit/core';
import { copy } from './copy';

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
  const applyLines: string[] = [];

  if (modules.includes('copy')) {
    imports.push(`import { copy } from './copy';`);
    entries.push('copy');
    applyLines.push('  copy.applyOverrides(config.copy);');
  }
  if (modules.includes('errors')) {
    imports.push(`import { translator } from './errors';`);
    entries.push('translator');
    applyLines.push('  translator.applyOverrides(config.errors);');
  }
  if (modules.includes('flags')) {
    imports.push(`import { flags } from './flags';`);
    entries.push('flags');
    applyLines.push('  flags.applyOverrides(config.flags);');
  }
  if (modules.includes('umbrella')) {
    imports.push(`import { umbrella } from './umbrella';`);
    entries.push('umbrella');
  }

  const loadConfig =
    applyLines.length === 0
      ? ''
      : `
export function applyWiringConfig(config: WiringConfig): void {
${applyLines.join('\n')}
}

export async function loadWiringConfig(url: string): Promise<boolean> {
  const config = await fetchWiringConfig(url);
  if (config === undefined) {
    return false;
  }

  applyWiringConfig(config);
  return true;
}
`;

  const fetchImport =
    applyLines.length === 0
      ? ''
      : `import { fetchWiringConfig } from '@wiringkit/core';
import type { WiringConfig } from '@wiringkit/core';
`;

  return `import { createWiring } from '@wiringkit/react';
${fetchImport}${imports.join('\n')}

const wiring = createWiring({ ${entries.join(', ')} });

export const {
  WiringProvider,
  useWiring,
  useCopy,
  useLocale,
  useFeatureFlag,
  useErrorTranslator,
  useUmbrella,
} = wiring;
${loadConfig}`;
}


const WIRING_PACKAGES = [
  '@wiringkit/core@>=0.1.0 <0.2.0',
  '@wiringkit/react@>=0.1.0 <0.2.0',
];

function installDependencies(): void {
  const cwd = process.cwd();

  if (!existsSync(join(cwd, 'package.json'))) {
    console.log('');
    console.log('No package.json found. Install the runtime packages yourself:');
    console.log(`  npm install ${WIRING_PACKAGES.join(' ')}`);
    return;
  }

  let command = 'npm';
  let args = ['install', ...WIRING_PACKAGES];

  if (existsSync(join(cwd, 'pnpm-lock.yaml'))) {
    command = 'pnpm';
    args = ['add', ...WIRING_PACKAGES];
  } else if (existsSync(join(cwd, 'yarn.lock'))) {
    command = 'yarn';
    args = ['add', ...WIRING_PACKAGES];
  } else if (existsSync(join(cwd, 'bun.lockb')) || existsSync(join(cwd, 'bun.lock'))) {
    command = 'bun';
    args = ['add', ...WIRING_PACKAGES];
  }

  console.log('');
  console.log(`Installing ${WIRING_PACKAGES.join(' ')} with ${command}...`);

  const result = spawnSync(command, args, { cwd, stdio: 'inherit' });

  if (result.status !== 0) {
    console.error('WiringKit: dependency install failed. Run it yourself:');
    console.error(`  ${command} ${args.join(' ')}`);
  }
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

  installDependencies();

  console.log('WiringKit installed.');
  console.log(`Modules: ${modules.join(', ')}`);
  console.log('Created: src/wiring/');
  console.log('');
  console.log('Next step: wrap your app with <WiringProvider> from src/wiring.');
  console.log('Then call loadWiringConfig(\'/config.json\') from src/wiring.');
}


function parseAddModules(args: readonly string[]): ModuleName[] {
  if (args.includes('--modules')) {
    return parseModules(args);
  }

  const raw = args.find((arg) => !arg.startsWith('--'));
  if (raw === undefined) {
    console.error('WiringKit: tell me what to add, e.g. wiringkit add flags');
    console.error(`Available modules: ${ALL_MODULES.join(', ')}`);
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

function add(args: readonly string[]): void {
  const requested = parseAddModules(args);
  const targetDir = join(process.cwd(), 'src', 'wiring');

  if (!existsSync(targetDir)) {
    console.error('WiringKit: src/wiring does not exist. Run wiringkit init first.');
    process.exit(1);
  }

  const existing = ALL_MODULES.filter((moduleName) =>
    existsSync(join(targetDir, TEMPLATES[moduleName].file)),
  );

  const finalModules = ALL_MODULES.filter(
    (moduleName) => existing.includes(moduleName) || requested.includes(moduleName),
  );

  if (finalModules.includes('errors') && !finalModules.includes('copy')) {
    console.error(
      'WiringKit: "errors" needs "copy" because its messages live in Copy.',
    );
    console.error('Try: wiringkit add copy,errors');
    process.exit(1);
  }

  const added: ModuleName[] = [];

  for (const moduleName of requested) {
    if (existing.includes(moduleName)) {
      console.log(`Already installed: ${moduleName}`);
      continue;
    }

    const template = TEMPLATES[moduleName];
    writeFileSync(join(targetDir, template.file), template.content);
    added.push(moduleName);
  }

  writeFileSync(join(targetDir, 'index.ts'), buildIndex(finalModules));

  if (added.length === 0) {
    console.log('Nothing new to add.');
  } else {
    console.log(`Added: ${added.join(', ')}`);
  }
  console.log(`Modules now: ${finalModules.join(', ')}`);
  console.log('Updated: src/wiring/index.ts');
}

const [command, ...rest] = process.argv.slice(2);

if (command === 'init') {
  init(rest);
} else if (command === 'add') {
  add(rest);
} else {
  console.log('WiringKit CLI');
  console.log('');
  console.log('Usage:');
  console.log('  wiringkit init [--modules copy,errors,flags,umbrella]');
  console.log('  wiringkit add <module[,module]>');
}
