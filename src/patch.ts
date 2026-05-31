export function applyPatch(target: any, patches: any[]): any {
  const result = deepClone(target);
  
  for (const patch of patches) {
    applySinglePatch(result, patch);
  }
  
  return result;
}

function applySinglePatch(target: any, patch: any): void {
  const { op, path } = patch;
  const pathParts = parsePointer(path);
  
  switch (op) {
    case 'add':
      setValueByPath(target, pathParts, patch.value, true);
      break;
    case 'remove':
      deleteValueByPath(target, pathParts);
      break;
    case 'replace':
      setValueByPath(target, pathParts, patch.value, false);
      break;
    case 'move':
      moveValue(target, patch.from, path);
      break;
    case 'copy':
      copyValue(target, patch.from, path);
      break;
    case 'test':
      testValue(target, pathParts, patch.value);
      break;
    default:
      throw new Error(`Unknown operation: ${op}`);
  }
}

function parsePointer(pointer: string): string[] {
  if (!pointer || pointer === '/') return [];
  return pointer
    .replace(/^\//, '')
    .split('/')
    .map(unescapeToken);
}

function unescapeToken(token: string): string {
  return token.replace(/~1/g, '/').replace(/~0/g, '~');
}

function escapeToken(token: string): string {
  return token.replace(/~/g, '~0').replace(/\//g, '~1');
}

function getParentAndKey(obj: any, pathParts: string[]): { parent: any; key: string | number; isArray: boolean } {
  let current = obj;
  let parent: any = null;
  let key: string | number = '';
  
  for (let i = 0; i < pathParts.length; i++) {
    if (current === null || current === undefined) {
      throw new Error(`Invalid path at part: ${pathParts[i]}`);
    }
    
    parent = current;
    key = pathParts[i];
    
    if (Array.isArray(current)) {
      if (key === '-') {
        key = current.length;
      } else {
        key = parseInt(key, 10);
      }
    }
    
    if (i < pathParts.length - 1) {
      current = current[key];
    }
  }
  
  return { parent, key, isArray: Array.isArray(parent) };
}

function setValueByPath(obj: any, pathParts: string[], value: any, isAdd: boolean): void {
  if (pathParts.length === 0) {
    throw new Error('Cannot replace root object');
  }
  
  const { parent, key, isArray } = getParentAndKey(obj, pathParts);
  
  if (isArray) {
    if (isAdd) {
      parent.splice(key as number, 0, value);
    } else {
      parent[key as number] = value;
    }
  } else {
    parent[key] = value;
  }
}

function deleteValueByPath(obj: any, pathParts: string[]): void {
  if (pathParts.length === 0) {
    throw new Error('Cannot delete root object');
  }
  
  const { parent, key, isArray } = getParentAndKey(obj, pathParts);
  
  if (isArray) {
    parent.splice(key as number, 1);
  } else {
    delete parent[key];
  }
}

function moveValue(obj: any, from: string, to: string): void {
  const fromParts = parsePointer(from);
  const toParts = parsePointer(to);
  
  const value = getValueByPath(obj, fromParts);
  deleteValueByPath(obj, fromParts);
  setValueByPath(obj, toParts, value, true);
}

function copyValue(obj: any, from: string, to: string): void {
  const fromParts = parsePointer(from);
  const toParts = parsePointer(to);
  
  const value = deepClone(getValueByPath(obj, fromParts));
  setValueByPath(obj, toParts, value, true);
}

function testValue(obj: any, pathParts: string[], expected: any): void {
  const actual = getValueByPath(obj, pathParts);
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error('Test operation failed');
  }
}

function getValueByPath(obj: any, pathParts: string[]): any {
  let current = obj;
  
  for (const part of pathParts) {
    if (current === null || current === undefined) {
      throw new Error(`Invalid path at part: ${part}`);
    }
    
    if (Array.isArray(current)) {
      const index = parseInt(part, 10);
      current = current[index];
    } else {
      current = current[part];
    }
  }
  
  return current;
}

export function deepClone<T>(obj: T): T {
  if (obj === null || typeof obj !== 'object') {
    return obj;
  }
  
  if (obj instanceof Date) {
    return new Date(obj.getTime()) as any;
  }
  
  if (obj instanceof Array) {
    return obj.map(item => deepClone(item)) as any;
  }
  
  if (typeof obj === 'object') {
    const cloned = {} as T;
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        cloned[key] = deepClone(obj[key]);
      }
    }
    return cloned;
  }
  
  return obj;
}
