import type { CopyStore, CopyTree } from './types.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function cloneTree<T extends CopyTree>(tree: T): T {
  const result: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(tree)) {
    result[key] = typeof value === 'string' ? value : cloneTree(value);
  }

  return result as T;
}

function setByPath(tree: Record<string, unknown>, path: string, text: string): void {
  const parts = path.split('.').filter((part) => part.length > 0);
  if (parts.length === 0) return;

  let current: Record<string, unknown> = tree;

  for (const part of parts.slice(0, -1)) {
    const next = current[part];
    if (!isRecord(next)) {
      current[part] = {};
    }
    current = current[part] as Record<string, unknown>;
  }

  const lastPart = parts[parts.length - 1];
  if (lastPart === undefined) return;
  current[lastPart] = text;
}

export function createCopy<const T extends CopyTree>(defaults: T): CopyStore<T> {
  let current = cloneTree(defaults);
  const listeners = new Set<() => void>();

  function notify(): void {
    for (const listener of listeners) {
      listener();
    }
  }

  return {
    get(): T {
      return current;
    },

    applyOverrides(overrides: Readonly<Record<string, string>>): void {
      const next = cloneTree(current) as Record<string, unknown>;

      for (const [path, text] of Object.entries(overrides)) {
        setByPath(next, path, text);
      }

      current = next as T;
      notify();
    },

    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
