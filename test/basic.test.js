const { diff, toJsonPatch, applyPatch, formatText, formatJson } = require('../dist/index');

console.log('=== Basic Diff Test ===\n');

const left = {
  name: 'John',
  age: 30,
  address: {
    city: 'NYC',
    zip: 10001
  },
  tags: ['a', 'b', 'c']
};

const right = {
  name: 'John',
  age: 31,
  email: 'john@example.com',
  address: {
    city: 'Boston',
    country: 'USA'
  },
  tags: ['a', 'x', 'c', 'd']
};

const results = diff(left, right);
console.log('Diff Results:');
console.log(formatText(results, false));

console.log('\nJSON Patch:');
console.log(JSON.stringify(toJsonPatch(results), null, 2));

console.log('\n=== Apply Patch Test ===\n');
const patches = toJsonPatch(results);
const patched = applyPatch(left, patches);
console.log('Original right:', JSON.stringify(right, null, 2));
console.log('Patched result:', JSON.stringify(patched, null, 2));
console.log('Match:', JSON.stringify(right) === JSON.stringify(patched));

console.log('\n=== Array by Key Test ===\n');

const leftArray = {
  users: [
    { id: 1, name: 'Alice' },
    { id: 2, name: 'Bob' },
    { id: 3, name: 'Charlie' }
  ]
};

const rightArray = {
  users: [
    { id: 3, name: 'Charles' },
    { id: 1, name: 'Alice' },
    { id: 4, name: 'David' }
  ]
};

const arrayDiff = diff(leftArray, rightArray, { arrayKey: 'id' });
console.log('Array by key diff:');
console.log(formatText(arrayDiff, false));

console.log('\n=== Type Change Test ===\n');

const typeLeft = { value: 42 };
const typeRight = { value: '42' };
const typeDiff = diff(typeLeft, typeRight);
console.log('Type change diff:');
console.log(formatText(typeDiff, false));

console.log('\n✅ All tests completed!');
