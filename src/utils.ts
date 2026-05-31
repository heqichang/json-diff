export function getType(value: any): string {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'number' && isNaN(value)) return 'nan';
  return typeof value;
}

export function isEqual(a: any, b: any): boolean {
  const typeA = getType(a);
  const typeB = getType(b);

  if (typeA !== typeB) return false;

  if (typeA === 'nan') return true;

  if (typeA !== 'object' && typeA !== 'array') {
    return a === b;
  }

  if (typeA === 'array') {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!isEqual(a[i], b[i])) return false;
    }
    return true;
  }

  const keysA = Object.keys(a);
  const keysB = Object.keys(b);

  if (keysA.length !== keysB.length) return false;

  for (const key of keysA) {
    if (!isEqual(a[key], b[key])) return false;
  }

  return true;
}

export function escapeJsonPath(key: string | number): string {
  if (typeof key === 'number') return String(key);
  if (/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(key)) return key;
  return `[${JSON.stringify(key)}]`;
}

export function buildPath(basePath: string, key: string | number): string {
  if (basePath === '$') {
    if (typeof key === 'number') {
      return `$[${key}]`;
    }
    return `$.${key}`;
  }
  if (typeof key === 'number') {
    return `${basePath}[${key}]`;
  }
  return `${basePath}.${key}`;
}

export function jsonPathToPointer(jsonPath: string): string {
  if (jsonPath === '$') return '';
  
  let pointer = jsonPath
    .replace(/^\$/, '')
    .replace(/\[(\d+)\]/g, '/$1')
    .replace(/\./g, '/');
  
  pointer = pointer.replace(/\[(".*?")\]/g, (match, p1) => {
    return '/' + JSON.parse(p1);
  });
  
  return pointer;
}
