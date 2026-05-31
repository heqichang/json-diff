export type DiffOperation = 'add' | 'remove' | 'change' | 'type-change';

export interface DiffResult {
  path: string;
  op: DiffOperation;
  before?: any;
  after?: any;
}

export interface JsonPatch {
  op: 'add' | 'remove' | 'replace' | 'move' | 'copy' | 'test';
  path: string;
  value?: any;
  from?: string;
}

export interface DiffOptions {
  arrayKey?: string;
  strict?: boolean;
}
