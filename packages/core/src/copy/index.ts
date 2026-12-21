import type { CopyTree } from './types.js';

export type { CopyTree, DeepPartialCopy, CopyOptions, CopyParams, CopyValues, CopyStore } from './types.js';
export { createCopy } from './create.js';
export { formatCopy } from './format.js';

export function defineCopy<const T extends CopyTree>(copy: T): T {
  return copy;
}
