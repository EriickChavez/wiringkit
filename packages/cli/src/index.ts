#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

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

// Every text in the app gets a flat ID here first.
// If it is not in the admin yet, the local text below is used.
// To change it without a new app version, create the same ID
// in the admin, e.g. es.HOME_GREETING in the remote config.
export const HOME_GREETING = 'HOME_GREETING';
export const ERROR_GENERIC = 'ERROR_GENERIC';
export const ERROR_NETWORK = 'ERROR_NETWORK';
export const ERROR_SESSION = 'ERROR_SESSION';

// Add every locale your app supports.
// Every locale must have exactly the same IDs.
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

export const copy = createCopy(copyLocales);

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

export async function loadWiringConfig(
  url: string,
  cache?: WiringConfigCache,
): Promise<boolean> {
  const loaded = await loadRemoteWiringConfig(url, {
    ...(cache === undefined ? {} : { cache }),
    onConfig: (config) => applyWiringConfig(config),
  });
  return loaded !== undefined;
}
`;

  const fetchImport =
    applyLines.length === 0
      ? ''
      : `import { loadWiringConfig as loadRemoteWiringConfig } from '@wiringkit/core';
import type { WiringConfig, WiringConfigCache } from '@wiringkit/core';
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
  '@wiringkit/core@>=0.2.0 <0.3.0',
  '@wiringkit/react@>=0.2.0 <0.3.0',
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


type CopyLocalesShape = Record<string, Record<string, string>>;

function isCopyLocales(value: unknown): value is CopyLocalesShape {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  return Object.values(value).every(
    (catalog) =>
      typeof catalog === 'object' &&
      catalog !== null &&
      Object.values(catalog).every((entry) => typeof entry === 'string'),
  );
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function localesToCsv(locales: CopyLocalesShape): string {
  const localeNames = Object.keys(locales);
  const firstLocale = localeNames[0];
  const ids =
    firstLocale === undefined ? [] : Object.keys(locales[firstLocale] ?? {});

  for (const locale of localeNames) {
    const missing = ids.filter((id) => locales[locale]?.[id] === undefined);
    const extra = Object.keys(locales[locale] ?? {}).filter(
      (id) => !ids.includes(id),
    );
    if (missing.length > 0 || extra.length > 0) {
      console.error(`WiringKit: locale "${locale}" does not match "${firstLocale}".`);
      if (missing.length > 0) {
        console.error(`  Missing: ${missing.join(', ')}`);
      }
      if (extra.length > 0) {
        console.error(`  Extra: ${extra.join(', ')}`);
      }
      process.exit(1);
    }
  }

  const header = ['id', ...localeNames].map(escapeCsvCell).join(',');
  const rows = ids.map((id) =>
    [id, ...localeNames.map((locale) => locales[locale]?.[id] ?? '')]
      .map(escapeCsvCell)
      .join(','),
  );

  return [header, ...rows].join('\n') + '\n';
}

function optionValue(args: readonly string[], name: string): string | undefined {
  const index = args.indexOf(name);
  if (index === -1) {
    return undefined;
  }
  const value = args[index + 1];
  if (value === undefined || value.startsWith('--')) {
    console.error(`WiringKit: ${name} needs a value.`);
    process.exit(1);
  }
  return value;
}

async function copyCsv(args: readonly string[]): Promise<void> {
  const file = optionValue(args, '--file') ?? join('src', 'wiring', 'copy.ts');
  const out = optionValue(args, '--out') ?? 'copy.csv';
  const filePath = resolve(process.cwd(), file);

  if (!existsSync(filePath)) {
    console.error(`WiringKit: ${file} does not exist.`);
    console.error('Run wiringkit init first, or pass --file <path>.');
    process.exit(1);
  }

  // Load through a temporary .mts copy in the same folder, so this
  // works in projects without "type": "module" (e.g. React Native)
  // and relative imports keep resolving from the same place.
  const tempPath = join(
    filePath,
    '..',
    `.wiringkit-copy-${process.pid}.mts`,
  );

  let loaded: Record<string, unknown>;
  try {
    writeFileSync(tempPath, readFileSync(filePath, 'utf8'));
    loaded = (await import(pathToFileURL(tempPath).href)) as Record<
      string,
      unknown
    >;
  } catch (error) {
    console.error(`WiringKit: could not load ${file}.`);
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  } finally {
    rmSync(tempPath, { force: true });
  }

  if (!isCopyLocales(loaded.copyLocales)) {
    console.error(
      `WiringKit: ${file} must export copyLocales, e.g. export const copyLocales = { en: { HOME_GREETING: 'Hello' } };`,
    );
    process.exit(1);
  }

  const csv = localesToCsv(loaded.copyLocales);
  writeFileSync(resolve(process.cwd(), out), csv);

  const localeCount = Object.keys(loaded.copyLocales).length;
  const firstLocale = Object.keys(loaded.copyLocales)[0];
  const idCount =
    firstLocale === undefined
      ? 0
      : Object.keys(loaded.copyLocales[firstLocale] ?? {}).length;
  console.log(`Wrote ${out}: ${idCount} ids, ${localeCount} locales.`);
}

const [command, ...rest] = process.argv.slice(2);

if (command === 'init') {
  init(rest);
} else if (command === 'add') {
  add(rest);
} else if (command === 'copy:csv') {
  void copyCsv(rest);
} else {
  console.log('WiringKit CLI');
  console.log('');
  console.log('Usage:');
  console.log('  wiringkit init [--modules copy,errors,flags,umbrella]');
  console.log('  wiringkit add <module[,module]>');
  console.log('  wiringkit copy:csv [--file src/wiring/copy.ts] [--out copy.csv]');
}
