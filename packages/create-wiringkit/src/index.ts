#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { dirname } from 'node:path';
import { createRequire } from 'node:module';

const TEMPLATES = ['web', 'mobile'] as const;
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
    '  create-wiringkit <app-name> [--template web|mobile] [--modules copy,errors,flags,umbrella] [--dry-run]',
  );
  process.exit(appName === undefined ? 0 : 1);
}

if (!isTemplateName(templateRaw)) {
  console.error(`WiringKit: unknown template "${templateRaw}". Use web or mobile.`);
  process.exit(1);
}

const template: TemplateName = templateRaw;
const targetDir = join(process.cwd(), appName);

if (existsSync(targetDir)) {
  console.error(`WiringKit: ${appName} already exists. Nothing was changed.`);
  process.exit(1);
}

const createCommand: { command: string; args: string[] } =
  template === 'web'
    ? {
        command: 'npm',
        args: ['create', 'vite@latest', appName, '--', '--template', 'react-ts'],
      }
    : {
        command: 'npx',
        args: ['create-expo-app@latest', appName, '--template', 'blank-typescript'],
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
  if (template === 'web') {
    console.log('  4. wire WiringProvider + public/config.json');
  }
  process.exit(0);
}

run(createCommand.command, createCommand.args, process.cwd());
run(process.execPath, [cliEntry, ...initArgs], targetDir);
if (template === 'web') {
  wireWebApp(targetDir);
}

console.log('');
console.log(`${appName} is ready with WiringKit.`);
console.log(`Next: cd ${appName}`);
