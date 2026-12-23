import type { CopyCatalog } from './types.js';

export type {
  CopyCatalog,
  CopyLocales,
  CopyOptions,
  CopyParams,
  CopyValues,
  CopyStore,
} from './types.js';
export { createCopy } from './create.js';
export { formatCopy } from './format.js';
export { copyToCsv } from './csv.js';

export function defineCopy<const Id extends string>(
  copy: CopyCatalog<Id>,
): CopyCatalog<Id> {
  return copy;
}
