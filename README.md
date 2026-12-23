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

  // copy.ERROR_NETWORK, translator.translate(error).message, ...
}
```

## Remote config

Flags, Copy texts and error messages can be changed without shipping a
new version. Serve a `config.json` from your backend and load it on
startup:

```ts
import { loadWiringConfig } from './wiring';

void loadWiringConfig('/config.json');
// On mobile, load it from your hosted URL instead:
// void loadWiringConfig('https://your-host.example/config.json');
```

Pass a cache so the app starts with the last good config even when
the network is down. The cached config applies first, then the fresh
one replaces it and becomes the new cache:

```ts
// Web
void loadWiringConfig(`${API_URL}/wiring-config`, {
  read: () => localStorage.getItem('wiring-config'),
  write: (value) => localStorage.setItem('wiring-config', value),
});

// React Native
void loadWiringConfig(`${API_URL}/wiring-config`, {
  read: () => AsyncStorage.getItem('wiring-config'),
  write: (value) => AsyncStorage.setItem('wiring-config', value),
});
```

```json
{
  "version": 1,
  "flags": {
    "newCheckout": true
  },
  "copy": {
    "es.ERROR_NETWORK": "Sin conexión. Revisa tu internet."
  },
  "errors": {
    "network": "No pudimos conectar. Inténtalo de nuevo."
  }
}
```

- `flags` keys must match flags defined in your code.
- `copy` keys are a locale plus a flat copy ID, e.g. `es.ERROR_NETWORK`. The device language picks the locale.
- `errors` keys match a translator rule `id`, or an exact error code.
- Anything missing or invalid is ignored. If the file cannot be loaded,
  your in-code defaults keep working.

### Copy: local first, admin overrides

Every text gets a flat ID in your app first, in `src/wiring/copy.ts`:

```ts
export const HOME_GREETING = 'HOME_GREETING';

export const copyLocales = {
  en: { [HOME_GREETING]: 'Hello, {name}' },
  es: { [HOME_GREETING]: 'Hola, {name}' },
};
```

That local text is what ships. If the ID does not exist in the admin
yet, nothing breaks. When you want to change the text without shipping
a new version, create the same ID in the admin, for example
`es.HOME_GREETING` in the remote config, and it overrides the local
text on the next load.

Every locale must have exactly the same IDs. To export all texts for
translation or review:

```bash
npx wiringkit copy:csv
```

That writes `copy.csv` with one row per ID and one column per locale.
It fails if a locale is missing IDs or has extra ones.

### WiringPanel

`@wiringkit/panel` is the visual editor for the remote config. It is an
embeddable React component, so you mount it inside your own admin app,
behind your own auth:

```bash
npm install @wiringkit/panel
```

```tsx
import { WiringPanel } from '@wiringkit/panel';
import '@wiringkit/panel/styles.css';

<WiringPanel
  initialConfig={config}
  onSave={async (next) => {
    await saveConfig(next);
  }}
/>
```

The panel never talks to your backend by itself: you load the config,
pass it in, and persist whatever `onSave` gives you. It is never
installed in the end-user app.

### Security note

The config is served by your own backend, so you decide how private
it is: public file, behind a session, or anything in between. The
save endpoint must always sit behind your admin auth. Either way:

- Never put secrets in the config.
- Avoid flag names that reveal unannounced features if that matters
  to you.
- Sensitive switches do not belong in remote config.

## Backend manual

A static `config.json` is enough to start, but to edit the config
from your admin panel without redeploying files, store it in your
backend. The whole backend is one JSON document: one table, one read
endpoint, one protected save endpoint.

### 1. Table

One row per app, the full config in a single JSON column:

```sql
CREATE TABLE wiring_configs (
  app text PRIMARY KEY,
  config jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO wiring_configs (app, config) VALUES (
  'admin',
  '{"version":1,"flags":{},"copy":{},"errors":{}}'
);
```

### 2. Read endpoint

Your app loads this on startup with `loadWiringConfig`. You decide
whether it requires a session; it is your API.

| Endpoint | Auth | What it does |
| --- | --- | --- |
| `GET /v1/wiring-config` | Your call | Returns the config JSON for the app |
| `GET /v1/superadmin/wiring-config` | Admin | Returns the stored config so the panel can edit it |
| `PUT /v1/superadmin/wiring-config` | Admin | Saves the config the panel sends in `onSave` |

```ts
// GET /v1/wiring-config
app.get('/v1/wiring-config', async (req, res) => {
  const row = await db.query(
    'SELECT config FROM wiring_configs WHERE app = $1',
    ['admin'],
  );
  res.json(row?.config ?? { version: 1, flags: {}, copy: {}, errors: {} });
});
```

The response is the config directly, with no wrapper:

```json
{
  "version": 1,
  "flags": { "showChecklist": true },
  "copy": {
    "en.HOME_GREETING": "Hello, {name}",
    "es.HOME_GREETING": "Hola, {name}"
  },
  "errors": { "network/timeout": "La conexión tardó demasiado" }
}
```

### 3. Save endpoint

Always behind your existing admin auth. Validate the shape before
storing: `flags` values are booleans, `copy` and `errors` values are
strings.

```ts
// PUT /v1/superadmin/wiring-config
app.put('/v1/superadmin/wiring-config', requireSuperadmin, async (req, res) => {
  const config = req.body;
  const isRecord = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null;
  const valuesAre = (v: unknown, type: string) =>
    isRecord(v) && Object.values(v).every((x) => typeof x === type);

  if (
    !isRecord(config) ||
    config.version !== 1 ||
    !valuesAre(config.flags, 'boolean') ||
    !valuesAre(config.copy, 'string') ||
    !valuesAre(config.errors, 'string')
  ) {
    return res.status(400).json({ error: 'invalid wiring config' });
  }

  await db.query(
    `INSERT INTO wiring_configs (app, config, updated_at)
     VALUES ($1, $2, now())
     ON CONFLICT (app) DO UPDATE
       SET config = EXCLUDED.config, updated_at = now()`,
    ['admin', config],
  );

  res.json({ ok: true });
});
```

### 4. Connect the panel and the app

The panel loads the stored config and saves through `onSave`; see the
[WiringPanel README](https://github.com/EriickChavez/wiringpanel#embed-it-in-your-admin).
The app only needs the read endpoint:

```ts
void loadWiringConfig(`${API_URL}/wiring-config`);
```

### Notes from a real integration

- Return an empty config when nothing is saved yet. The app keeps its
  in-code defaults.
- An empty string in `copy` is a real override: the text renders
  blank. It does not fall back to the default.
- Anything missing or invalid in the config is ignored by the app.
  If the endpoint cannot be reached, the cached config keeps
  working; with no cache, in-code defaults do.
- The read endpoint is hit by every app start, so cache it if your
  traffic needs it.

## Packages

| Package | Contents |
| --- | --- |
| `@wiringkit/core` | Logic modules and remote config reader. No React. |
| `@wiringkit/react` | `createWiring`, provider and hooks |
| `wiringkit` | CLI: `init` and `add` |
| `create-wiringkit` | New project creator (web, Expo and React Native CLI) |
| `@wiringkit/panel` | Embeddable admin panel to edit the remote config |
