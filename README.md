# WiringKit

The wiring for your React app.

Logic-only modules for React Native and React Web. No views, no forced
dependencies between modules: install only what you need, and the modules
work better together.

## Modules

| Module | What it does |
| --- | --- |
| **Feature Flags** | Turn features on and off without shipping a new version |
| **Copy** | App texts in one typed place, editable remotely |
| **Error Translator** | Turn technical errors into messages users understand |
| **Umbrella** | Circuit breaker: stop hammering a failing service and fall back gracefully |

## Install in an existing project

```bash
npm install @wiringkit/core @wiringkit/react
npx wiringkit init --modules copy,errors,flags
```

This creates `src/wiring/` with one file per module plus an `index.ts`
that wires everything together.

Add more modules later:

```bash
npx wiringkit add umbrella
```

> Note: `add` regenerates `src/wiring/index.ts`. That file is generated,
> so avoid editing it by hand.

## Create a new project

    npm create wiringkit@latest my-app -- --template web
    npm create wiringkit@latest my-app -- --template expo
    npm create wiringkit@latest my-app -- --template rn-cli

Templates: `web` (Vite + React), `expo` and `rn-cli` (React Native CLI).
`mobile` still works as an alias for `expo`.

Created projects come wired: the provider is already mounted and a
starting `config.json` is included (`public/config.json` on web,
`config.json` at the project root on mobile). Add `--modules copy,flags`
to pick modules.

## Use it

Wrap your app once:

```tsx
import { WiringProvider } from './wiring';

export function App() {
  return (
    <WiringProvider>
      <YourApp />
    </WiringProvider>
  );
}
```

Then use the hooks anywhere:

```tsx
import { useCopy, useErrorTranslator, useFeatureFlag } from './wiring';

function CheckoutButton() {
  const copy = useCopy();
  const translator = useErrorTranslator();
  const isNewCheckout = useFeatureFlag('newCheckout');

  // copy.errors.network, translator.translate(error).message, ...
}
```

## Remote config

Flags, Copy texts and error messages can be changed without shipping a
new version. Publish a `config.json` anywhere public and load it on
startup:

```ts
import { loadWiringConfig } from './wiring';

void loadWiringConfig('/config.json');
// On mobile, load it from your hosted URL instead:
// void loadWiringConfig('https://your-host.example/config.json');
```

```json
{
  "version": 1,
  "flags": {
    "newCheckout": true
  },
  "copy": {
    "errors.network": "Sin conexión. Revisa tu internet."
  },
  "errors": {
    "network": "No pudimos conectar. Inténtalo de nuevo."
  }
}
```

- `flags` keys must match flags defined in your code.
- `copy` keys are dot paths into your Copy tree, e.g. `errors.network`.
- `errors` keys match a translator rule `id`, or an exact error code.
- Anything missing or invalid is ignored. If the file cannot be loaded,
  your in-code defaults keep working.

### WiringPanel

WiringPanel is the visual editor for `config.json`: edit flags, texts
and error messages, then copy or download the file and publish it
wherever you host static files. It is a separate web app and is never
installed in the end-user app.

### Security note (v1)

The remote config is **public** in v1. Anyone can read it, so:

- Never put secrets in `config.json`.
- Avoid flag names that reveal unannounced features if that matters
  to you.
- Sensitive switches do not belong in remote config yet.

Authenticated, per-user config is planned for a later version. The file
format the app reads will not change.

## Packages

| Package | Contents |
| --- | --- |
| `@wiringkit/core` | Logic modules and remote config reader. No React. |
| `@wiringkit/react` | `createWiring`, provider and hooks |
| `wiringkit` | CLI: `init` and `add` |
| `create-wiringkit` | New project creator (web, Expo and React Native CLI) |
