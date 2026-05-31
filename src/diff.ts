import { DiffResult, DiffOptions } from './types';
import { getType, isEqual, buildPath, jsonPathToPointer } from './utils';

export function diff(left: any, right: any, options: DiffOptions = {}): DiffResult[] {
  const results: DiffResult[] = [];
  compareValues(left, right, '$', results, options);
  return results;
}

function compareValues(
  left: any,
  right: any,
  path: string,
  results: DiffResult[],
  options: DiffOptions
): void {
  const typeLeft = getType(left);
  const typeRight = getType(right);

  if (typeLeft !== typeRight) {
    results.push({
      path,
      op: 'type-change',
      before: left,
      after: right,
    });
    return;
  }

  if (typeLeft === 'object') {
    compareObjects(left, right, path, results, options);
    return;
  }

  if (typeLeft === 'array') {
    compareArrays(left, right, path, results, options);
    return;
  }

  if (!isEqual(left, right)) {
    results.push({
      path,
      op: 'change',
      before: left,
      after: right,
    });
  }
}

function compareObjects(
  left: Record<string, any>,
  right: Record<string, any>,
  path: string,
  results: DiffResult[],
  options: DiffOptions
): void {
  const keysLeft = new Set(Object.keys(left));
  const keysRight = new Set(Object.keys(right));
  const allKeys = new Set([...keysLeft, ...keysRight]);

  for (const key of allKeys) {
    const currentPath = buildPath(path, key);
    
    if (!keysRight.has(key)) {
      results.push({
        path: currentPath,
        op: 'remove',
        before: left[key],
      });
      continue;
    }

    if (!keysLeft.has(key)) {
      results.push({
        path: currentPath,
        op: 'add',
        after: right[key],
      });
      continue;
    }

    compareValues(left[key], right[key], currentPath, results, options);
  }
}

function compareArrays(
  left: any[],
  right: any[],
  path: string,
  results: DiffResult[],
  options: DiffOptions
): void {
  if (options.arrayKey) {
    compareArraysByKey(left, right, path, results, options, options.arrayKey);
    return;
  }

  compareArraysByIndex(left, right, path, results, options);
}

function compareArraysByIndex(
  left: any[],
  right: any[],
  path: string,
  results: DiffResult[],
  options: DiffOptions
): void {
  const maxLength = Math.max(left.length, right.length);

  for (let i = 0; i < maxLength; i++) {
    const currentPath = buildPath(path, i);

    if (i >= right.length) {
      results.push({
        path: currentPath,
        op: 'remove',
        before: left[i],
      });
      continue;
    }

    if (i >= left.length) {
      results.push({
        path: currentPath,
        op: 'add',
        after: right[i],
      });
      continue;
    }

    compareValues(left[i], right[i], currentPath, results, options);
  }
}

function compareArraysByKey(
  left: any[],
  right: any[],
  path: string,
  results: DiffResult[],
  options: DiffOptions,
  keyName: string
): void {
  const leftMap = new Map<string, any>();
  const rightMap = new Map<string, any>();

  for (const item of left) {
    const key = item?.[keyName];
    if (key !== undefined) {
      leftMap.set(String(key), item);
    }
  }

  for (const item of right) {
    const key = item?.[keyName];
    if (key !== undefined) {
      rightMap.set(String(key), item);
    }
  }

  const allKeys = new Set([...leftMap.keys(), ...rightMap.keys()]);

  for (const key of allKeys) {
    const leftItem = leftMap.get(key);
    const rightItem = rightMap.get(key);

    const indexInLeft = left.findIndex(item => String(item?.[keyName]) === key);
    const indexInRight = right.findIndex(item => String(item?.[keyName]) === key);
    
    const displayIndex = indexInLeft !== -1 ? indexInLeft : indexInRight;
    const currentPath = buildPath(path, displayIndex);

    if (!rightMap.has(key)) {
      results.push({
        path: currentPath,
        op: 'remove',
        before: leftItem,
      });
      continue;
    }

    if (!leftMap.has(key)) {
      results.push({
        path: currentPath,
        op: 'add',
        after: rightItem,
      });
      continue;
    }

    compareValues(leftItem, rightItem, currentPath, results, options);
  }
}

export function toJsonPatch(diffResults: DiffResult[]): any[] {
  return diffResults.map(result => {
    const pointer = jsonPathToPointer(result.path);
    
    switch (result.op) {
      case 'add':
        return { op: 'add', path: pointer, value: result.after };
      case 'remove':
        return { op: 'remove', path: pointer };
      case 'change':
      case 'type-change':
        return { op: 'replace', path: pointer, value: result.after };
      default:
        return null;
    }
  }).filter(Boolean);
}
