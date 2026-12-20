#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { dirname } from 'node:path';
import { createRequire } from 'node:module';

const TEMPLATES = ['web', 'expo', 'rn-cli', 'mobile'] as const;
type TemplateName = (typeof TEMPLATES)[number];

function isTemplateName(value: string): value is TemplateName {
  return (TEMPLATES as readonly string[]).includes(value);
}

function readFlag(args: readonly string[], flag: string): string | undefined {
  const index = args.indexOf(flag);
  return index === -1 ? undefined : args[index + 1];
}

function run(command: string, args: readonly string[], cwd: string): void {
  console.log(`> ${command} ${args.join(' ')}`);
  const result = spawnSync(command, [...args], { cwd, stdio: 'inherit' });
  if (result.status !== 0) {
    console.error(`WiringKit: command failed: ${command} ${args.join(' ')}`);
    process.exit(result.status ?? 1);
  }
}


function wireWebApp(targetDir: string): void {
  const publicDir = join(targetDir, 'public');
  mkdirSync(publicDir, { recursive: true });
  writeFileSync(
    join(publicDir, 'config.json'),
    JSON.stringify(
      {
        version: 1,
        flags: { newCheckout: false },
        copy: {
          'errors.generic': 'Algo salió mal. Inténtalo de nuevo.',
          'errors.network': 'Sin conexión. Revisa tu internet.',
          'errors.session': 'Tu sesión expiró. Inicia sesión otra vez.',
        },
        errors: {},
      },
      null,
      2,
    ) + '\n',
  );

  const mainPath = join(targetDir, 'src', 'main.tsx');
  if (!existsSync(mainPath)) {
    console.log('WiringKit: src/main.tsx not found. Wrap your app with <WiringProvider> yourself.');
    return;
  }

  let main = readFileSync(mainPath, 'utf8');

  if (!main.includes("from './wiring'")) {
    main = main.replace(
      "import App from './App.tsx'",
      "import App from './App.tsx'\n"
        + "import { WiringProvider, loadWiringConfig } from './wiring'\n\n"
        + "void loadWiringConfig('/config.json')",
    );
    main = main.replace(
      '<App />',
      '<WiringProvider>\n      <App />\n    </WiringProvider>',
    );
    writeFileSync(mainPath, main);
  }

  console.log('Wired: WiringProvider in src/main.tsx, config at public/config.json');
}


function toPascalCase(name: string): string {
  return name
    .split(/[^a-zA-Z0-9]+/)
    .filter((part) => part.length > 0)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}


function wireMobileApp(targetDir: string, template: 'expo' | 'rn-cli'): void {
  writeFileSync(
    join(targetDir, 'config.json'),
    JSON.stringify(
      {
        version: 1,
        flags: { newCheckout: false },
        copy: {
          'errors.generic': 'Algo salió mal. Inténtalo de nuevo.',
          'errors.network': 'Sin conexión. Revisa tu internet.',
          'errors.session': 'Tu sesión expiró. Inicia sesión otra vez.',
        },
        errors: {},
      },
      null,
      2,
    ) + '\n',
  );

  writeFileSync(
    join(targetDir, 'src', 'wiring', 'root.tsx'),
    [
      "import type { ReactElement } from 'react';",
      "import { parseWiringConfig } from '@wiringkit/core';",
      "import App from '../../App';",
      "import { WiringProvider, applyWiringConfig } from './index';",
      "import configJson from '../../config.json';",
      '',
      'const config = parseWiringConfig(configJson);',
      'if (config !== undefined) {',
      '  applyWiringConfig(config);',
      '}',
      '',
      'export default function WiringRoot(): ReactElement {',
      '  return (',
      '    <WiringProvider>',
      '      <App />',
      '    </WiringProvider>',
      '  );',
      '}',
      '',
    ].join('\n'),
  );

  if (template === 'rn-cli') {
    const entryPath = join(targetDir, 'index.js');
    if (existsSync(entryPath)) {
      const entry = readFileSync(entryPath, 'utf8').replace(
        "import App from './App';",
        "import App from './src/wiring/root';",
      );
      writeFileSync(entryPath, entry);
    }
  } else {
    writeFileSync(
      join(targetDir, 'index.ts'),
      [
        "import { registerRootComponent } from 'expo';",
        "import WiringRoot from './src/wiring/root';",
        '',
        'registerRootComponent(WiringRoot);',
        '',
      ].join('\n'),
    );

    const packagePath = join(targetDir, 'package.json');
    const packageJson = JSON.parse(readFileSync(packagePath, 'utf8')) as {
      main?: string;
    };
    packageJson.main = 'index.ts';
    writeFileSync(packagePath, JSON.stringify(packageJson, null, 2) + '\n');
  }

  console.log('Wired: WiringProvider root, config at config.json');
}

const args = process.argv.slice(2);
const appName = args[0];
const templateRaw = readFlag(args, '--template') ?? 'web';
const modules = readFlag(args, '--modules');
const dryRun = args.includes('--dry-run');

if (appName === undefined || appName.startsWith('--')) {
  console.log('Create WiringKit');
  console.log('');
  console.log('Usage:');
  console.log(
    '  create-wiringkit <app-name> [--template web|expo|rn-cli] [--modules copy,errors,flags,umbrella] [--dry-run]',
  );
  process.exit(appName === undefined ? 0 : 1);
}

if (!isTemplateName(templateRaw)) {
  console.error(`WiringKit: unknown template "${templateRaw}". Use web, expo or rn-cli.`);
  process.exit(1);
}

const template: Exclude<TemplateName, 'mobile'> =
  templateRaw === 'mobile' ? 'expo' : templateRaw;
const targetDir = join(process.cwd(), appName);

if (existsSync(targetDir)) {
  console.error(`WiringKit: ${appName} already exists. Nothing was changed.`);
  process.exit(1);
}

const createCommand: { command: string; args: string[] } =
  template === 'web'
    ? {
        command: 'npm',
        args: [
          'create',
          'vite@latest',
          appName,
          '--',
          '--template',
          'react-ts',
          '--no-interactive',
          '--no-immediate',
          '--eslint',
          '--no-devtools',
        ],
      }
    : template === 'expo'
      ? {
          command: 'npx',
          args: ['create-expo-app@latest', appName, '--template', 'blank-typescript'],
        }
      : {
          command: 'npx',
          args: [
            '@react-native-community/cli@latest',
            'init',
            toPascalCase(appName),
            '--directory',
            appName,
            '--pm',
            'npm',
            '--skip-git-init',
          ],
        };

const initArgs = ['init', ...(modules === undefined ? [] : ['--modules', modules])];
const require = createRequire(import.meta.url);
const cliEntry = join(
  dirname(require.resolve('wiringkit/package.json')),
  'dist',
  'index.js',
);

console.log(`Creating ${appName} (${template}) with WiringKit...`);
console.log('');

if (dryRun) {
  console.log('Dry run. This is the plan, nothing will be executed:');
  console.log(`  1. ${createCommand.command} ${createCommand.args.join(' ')}`);
  console.log(`  2. cd ${appName}`);
  console.log(`  3. wiringkit ${initArgs.join(' ')}`);
  console.log(
    template === 'web'
      ? '  4. wire WiringProvider + public/config.json'
      : '  4. wire WiringProvider root + config.json',
  );
  process.exit(0);
}

run(createCommand.command, createCommand.args, process.cwd());
run(process.execPath, [cliEntry, ...initArgs], targetDir);
if (template === 'web') {
  wireWebApp(targetDir);
} else {
  wireMobileApp(targetDir, template);
}

console.log('');
console.log(`${appName} is ready with WiringKit.`);
console.log(`Next: cd ${appName}`);
