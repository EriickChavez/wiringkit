import type { CopyTree } from './types.js';

export type { CopyTree, CopyParams, CopyValues } from './types.js';
export { formatCopy } from './format.js';

export function defineCopy<const T extends CopyTree>(copy: T): T {
  return copy;
}
