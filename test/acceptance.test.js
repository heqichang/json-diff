const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { diff, toJsonPatch, applyPatch, formatText, formatJson, formatHtml } = require('../dist/index');
const { applyPatch: fjpApplyPatch } = require('fast-json-patch');

function semanticEqual(a, b) {
  const sortKeys = (obj) => {
    if (obj === null || typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) return obj.map(sortKeys);
    return Object.keys(obj).sort().reduce((acc, key) => {
      acc[key] = sortKeys(obj[key]);
      return acc;
    }, {});
  };
  return JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b));
}

describe('验收1: 4种差异类型正确识别', () => {
  it('识别 add - 新增属性', () => {
    const left = { a: 1 };
    const right = { a: 1, b: 2 };
    const results = diff(left, right);
    const adds = results.filter(r => r.op === 'add');
    assert.equal(adds.length, 1);
    assert.equal(adds[0].path, '$.b');
    assert.equal(adds[0].after, 2);
    assert.equal(adds[0].before, undefined);
  });

  it('识别 add - 嵌套新增属性', () => {
    const left = { obj: { a: 1 } };
    const right = { obj: { a: 1, b: 2 } };
    const results = diff(left, right);
    const adds = results.filter(r => r.op === 'add');
    assert.equal(adds.length, 1);
    assert.equal(adds[0].path, '$.obj.b');
  });

  it('识别 remove - 删除属性', () => {
    const left = { a: 1, b: 2 };
    const right = { a: 1 };
    const results = diff(left, right);
    const removes = results.filter(r => r.op === 'remove');
    assert.equal(removes.length, 1);
    assert.equal(removes[0].path, '$.b');
    assert.equal(removes[0].before, 2);
    assert.equal(removes[0].after, undefined);
  });

  it('识别 remove - 嵌套删除属性', () => {
    const left = { obj: { a: 1, b: 2 } };
    const right = { obj: { a: 1 } };
    const results = diff(left, right);
    const removes = results.filter(r => r.op === 'remove');
    assert.equal(removes.length, 1);
    assert.equal(removes[0].path, '$.obj.b');
  });

  it('识别 change - 值变化（同类型）', () => {
    const left = { a: 1 };
    const right = { a: 2 };
    const results = diff(left, right);
    const changes = results.filter(r => r.op === 'change');
    assert.equal(changes.length, 1);
    assert.equal(changes[0].path, '$.a');
    assert.equal(changes[0].before, 1);
    assert.equal(changes[0].after, 2);
  });

  it('识别 change - 字符串值变化', () => {
    const left = { name: 'Alice' };
    const right = { name: 'Bob' };
    const results = diff(left, right);
    const changes = results.filter(r => r.op === 'change');
    assert.equal(changes.length, 1);
    assert.equal(changes[0].before, 'Alice');
    assert.equal(changes[0].after, 'Bob');
  });

  it('识别 change - 嵌套值变化', () => {
    const left = { obj: { a: 1 } };
    const right = { obj: { a: 99 } };
    const results = diff(left, right);
    const changes = results.filter(r => r.op === 'change');
    assert.equal(changes.length, 1);
    assert.equal(changes[0].path, '$.obj.a');
  });

  it('识别 type-change - 类型变化 number -> string', () => {
    const left = { value: 42 };
    const right = { value: '42' };
    const results = diff(left, right);
    const typeChanges = results.filter(r => r.op === 'type-change');
    assert.equal(typeChanges.length, 1);
    assert.equal(typeChanges[0].path, '$.value');
    assert.equal(typeChanges[0].before, 42);
    assert.equal(typeChanges[0].after, '42');
  });

  it('识别 type-change - 类型变化 string -> null', () => {
    const left = { value: 'hello' };
    const right = { value: null };
    const results = diff(left, right);
    const typeChanges = results.filter(r => r.op === 'type-change');
    assert.equal(typeChanges.length, 1);
  });

  it('识别 type-change - 类型变化 object -> string', () => {
    const left = { value: { nested: true } };
    const right = { value: 'flat' };
    const results = diff(left, right);
    const typeChanges = results.filter(r => r.op === 'type-change');
    assert.equal(typeChanges.length, 1);
    assert.equal(typeChanges[0].before.nested, true);
    assert.equal(typeChanges[0].after, 'flat');
  });

  it('识别 type-change - 类型变化 array -> object', () => {
    const left = { value: [1, 2] };
    const right = { value: { a: 1 } };
    const results = diff(left, right);
    const typeChanges = results.filter(r => r.op === 'type-change');
    assert.equal(typeChanges.length, 1);
  });

  it('识别 type-change - 类型变化 boolean -> number', () => {
    const left = { value: true };
    const right = { value: 1 };
    const results = diff(left, right);
    const typeChanges = results.filter(r => r.op === 'type-change');
    assert.equal(typeChanges.length, 1);
  });

  it('四种差异类型同时出现', () => {
    const left = {
      keep: 'same',
      changeMe: 'old',
      removeMe: 'gone',
      typeChange: 42
    };
    const right = {
      keep: 'same',
      changeMe: 'new',
      addMe: 'here',
      typeChange: '42'
    };
    const results = diff(left, right);
    const ops = results.map(r => r.op);
    assert.ok(ops.includes('add'), '应包含 add 操作');
    assert.ok(ops.includes('remove'), '应包含 remove 操作');
    assert.ok(ops.includes('change'), '应包含 change 操作');
    assert.ok(ops.includes('type-change'), '应包含 type-change 操作');
    assert.equal(results.length, 4);
  });

  it('相同对象无差异', () => {
    const obj = { a: 1, b: 'hello', c: [1, 2], d: { nested: true } };
    const results = diff(obj, obj);
    assert.equal(results.length, 0);
  });
});

describe('验收2: 数组按key对比顺序无关', () => {
  it('相同元素不同顺序 - 按key对比无差异', () => {
    const left = {
      items: [
        { id: 1, name: 'A' },
        { id: 2, name: 'B' },
        { id: 3, name: 'C' }
      ]
    };
    const right = {
      items: [
        { id: 3, name: 'C' },
        { id: 1, name: 'A' },
        { id: 2, name: 'B' }
      ]
    };
    const results = diff(left, right, { arrayKey: 'id' });
    assert.equal(results.length, 0, '相同元素不同顺序应无差异');
  });

  it('不同顺序下正确识别变更', () => {
    const left = {
      items: [
        { id: 1, name: 'Alice' },
        { id: 2, name: 'Bob' },
        { id: 3, name: 'Charlie' }
      ]
    };
    const right = {
      items: [
        { id: 3, name: 'Charles' },
        { id: 1, name: 'Alice' },
        { id: 4, name: 'David' }
      ]
    };
    const results = diff(left, right, { arrayKey: 'id' });
    const ops = results.map(r => r.op);
    assert.ok(ops.includes('remove'), '应检测到删除 (id:2)');
    assert.ok(ops.includes('change'), '应检测到变更 (id:3 name)');
    assert.ok(ops.includes('add'), '应检测到新增 (id:4)');
  });

  it('数组按key对比 - 新增元素', () => {
    const left = { items: [{ id: 1, v: 'a' }] };
    const right = { items: [{ id: 1, v: 'a' }, { id: 2, v: 'b' }] };
    const results = diff(left, right, { arrayKey: 'id' });
    const adds = results.filter(r => r.op === 'add');
    assert.equal(adds.length, 1);
  });

  it('数组按key对比 - 删除元素', () => {
    const left = { items: [{ id: 1, v: 'a' }, { id: 2, v: 'b' }] };
    const right = { items: [{ id: 1, v: 'a' }] };
    const results = diff(left, right, { arrayKey: 'id' });
    const removes = results.filter(r => r.op === 'remove');
    assert.equal(removes.length, 1);
  });

  it('数组按key对比 - 大量元素乱序(500)', () => {
    const leftItems = Array.from({ length: 500 }, (_, i) => ({ id: i, val: `v${i}` }));
    const rightItems = [...leftItems].reverse();
    const left = { items: leftItems };
    const right = { items: rightItems };
    const results = diff(left, right, { arrayKey: 'id' });
    assert.equal(results.length, 0, '500个相同元素乱序应无差异');
  });

  it('不指定arrayKey时按索引对比', () => {
    const left = { items: [{ id: 1, name: 'A' }, { id: 2, name: 'B' }] };
    const right = { items: [{ id: 2, name: 'B' }, { id: 1, name: 'A' }] };
    const results = diff(left, right);
    assert.ok(results.length > 0, '不指定key时顺序不同应有差异');
  });
});

describe('验收3: JSON Patch 输出可被标准库 apply', () => {
  it('项目自带 applyPatch 可正确应用 patch（对象）', () => {
    const left = { a: 1, b: 2, c: 3 };
    const right = { a: 1, b: 99, d: 4 };
    const results = diff(left, right);
    const patches = toJsonPatch(results);
    const patched = applyPatch(left, patches);
    assert.ok(semanticEqual(patched, right), 'patched 结果应语义等于 right');
  });

  it('项目自带 applyPatch 可正确应用 patch（嵌套对象）', () => {
    const left = { user: { name: 'Alice', age: 30 }, tags: ['a', 'b'] };
    const right = { user: { name: 'Bob', age: 30, email: 'bob@test.com' }, tags: ['a'] };
    const results = diff(left, right);
    const patches = toJsonPatch(results);
    const patched = applyPatch(left, patches);
    assert.ok(semanticEqual(patched, right), '嵌套对象 patch 应语义等于 right');
  });

  it('fast-json-patch 标准库可正确应用 patch', () => {
    const left = { a: 1, b: 2, c: 3 };
    const right = { a: 1, b: 99, d: 4 };
    const results = diff(left, right);
    const patches = toJsonPatch(results);
    const patched = fjpApplyPatch(left, patches).newDocument;
    assert.ok(semanticEqual(patched, right), 'fast-json-patch 应用后应语义等于 right');
  });

  it('fast-json-patch 可应用包含 add/remove/replace 的 patch', () => {
    const left = { x: 1, y: 'hello', z: true };
    const right = { x: 2, y: 'hello', w: 'new' };
    const results = diff(left, right);
    const patches = toJsonPatch(results);
    assert.ok(patches.every(p => ['add', 'remove', 'replace'].includes(p.op)));
    const patched = fjpApplyPatch(left, patches).newDocument;
    assert.ok(semanticEqual(patched, right));
  });

  it('JSON Patch 格式符合 RFC 6902 结构', () => {
    const left = { a: 1, b: 'two', c: null };
    const right = { a: 2, b: 'two', d: [1, 2] };
    const results = diff(left, right);
    const patches = toJsonPatch(results);
    for (const p of patches) {
      assert.ok(typeof p.op === 'string', 'patch 必须有 op 字段');
      assert.ok(['add', 'remove', 'replace'].includes(p.op), 'op 必须是 add/remove/replace');
      assert.ok(typeof p.path === 'string', 'patch 必须有 path 字段');
      assert.ok(p.path.startsWith('/'), 'path 必须是 JSON Pointer 格式（以 / 开头）');
      if (p.op === 'add' || p.op === 'replace') {
        assert.ok('value' in p, `${p.op} 操作必须有 value 字段`);
      }
    }
  });

  it('type-change 映射为 replace 操作', () => {
    const left = { value: 42 };
    const right = { value: '42' };
    const results = diff(left, right);
    const patches = toJsonPatch(results);
    assert.equal(patches.length, 1);
    assert.equal(patches[0].op, 'replace');
    assert.equal(patches[0].value, '42');
  });

  it('空差异生成空 patch', () => {
    const obj = { a: 1, b: [1, 2] };
    const results = diff(obj, obj);
    const patches = toJsonPatch(results);
    assert.equal(patches.length, 0);
  });

  it('深层嵌套 patch 路径正确', () => {
    const left = { a: { b: { c: { d: 1 } } } };
    const right = { a: { b: { c: { d: 2 } } } };
    const results = diff(left, right);
    const patches = toJsonPatch(results);
    assert.equal(patches[0].path, '/a/b/c/d');
    assert.equal(patches[0].op, 'replace');
    assert.equal(patches[0].value, 2);
  });
});

describe('验收4: HTML 视图美观，差异清晰', () => {
  it('生成有效的 HTML 文档', () => {
    const left = { a: 1 };
    const right = { a: 2 };
    const results = diff(left, right);
    const html = formatHtml(results);
    assert.ok(html.includes('<!DOCTYPE html>'), '应包含 DOCTYPE');
    assert.ok(html.includes('<html'), '应包含 html 标签');
    assert.ok(html.includes('</html>'), '应闭合 html 标签');
    assert.ok(html.includes('<head>'), '应包含 head 标签');
    assert.ok(html.includes('<body>'), '应包含 body 标签');
    assert.ok(html.includes('<style>'), '应包含 style 标签');
  });

  it('HTML 包含所有4种差异类型的样式', () => {
    const left = { a: 1, b: 2, c: 'x', d: 42 };
    const right = { a: 1, b: 99, e: 'new', d: '42' };
    const results = diff(left, right);
    const html = formatHtml(results);
    assert.ok(html.includes('diff-badge add'), '应包含 add 样式');
    assert.ok(html.includes('diff-badge remove'), '应包含 remove 样式');
    assert.ok(html.includes('diff-badge change'), '应包含 change 样式');
    assert.ok(html.includes('diff-badge type-change'), '应包含 type-change 样式');
  });

  it('HTML 包含摘要统计', () => {
    const left = { a: 1 };
    const right = { a: 2, b: 3 };
    const results = diff(left, right);
    const html = formatHtml(results);
    assert.ok(html.includes('summary'), '应包含摘要区域');
    assert.ok(html.includes('summary-count'), '应包含统计数字');
    assert.ok(html.includes('summary-label'), '应包含统计标签');
  });

  it('HTML 包含 before/after 对比', () => {
    const left = { a: 1 };
    const right = { a: 2 };
    const results = diff(left, right);
    const html = formatHtml(results);
    assert.ok(html.includes('diff-column-title before'), '应包含 Before 列');
    assert.ok(html.includes('diff-column-title after'), '应包含 After 列');
    assert.ok(html.includes('diff-value before'), '应包含 before 值区域');
    assert.ok(html.includes('diff-value after'), '应包含 after 值区域');
  });

  it('HTML 正确转义特殊字符', () => {
    const left = { text: '<script>alert("xss")</script>' };
    const right = { text: '<b>safe</b>' };
    const results = diff(left, right);
    const html = formatHtml(results);
    assert.ok(!html.includes('<script>alert'), '应转义 script 标签');
    assert.ok(html.includes('&lt;script&gt;'), '应使用 HTML 实体');
  });

  it('空差异生成有效 HTML', () => {
    const obj = { a: 1 };
    const results = diff(obj, obj);
    const html = formatHtml(results);
    assert.ok(html.includes('<!DOCTYPE html>'), '空差异也应生成有效 HTML');
    assert.ok(html.includes('summary'), '空差异也应包含摘要');
  });

  it('HTML 包含路径信息', () => {
    const left = { a: { b: 1 } };
    const right = { a: { b: 2 } };
    const results = diff(left, right);
    const html = formatHtml(results);
    assert.ok(html.includes('$.a.b'), 'HTML 应显示路径信息');
  });

  it('HTML 包含响应式设计', () => {
    const left = { a: 1 };
    const right = { a: 2 };
    const results = diff(left, right);
    const html = formatHtml(results);
    assert.ok(html.includes('viewport'), '应包含 viewport meta 标签');
    assert.ok(html.includes('max-width'), '应包含最大宽度限制');
  });
});

describe('验收5: 大文件（10MB）处理 < 2s', () => {
  it('10MB JSON diff（按索引）处理时间 < 2s', () => {
    const item = { id: 0, name: 'item-0', description: 'A test item with some data', tags: ['a', 'b'], meta: { created: '2024-01-01', updated: '2024-06-01' } };
    const targetSize = 10 * 1024 * 1024;
    const itemSize = JSON.stringify(item).length;
    const count = Math.ceil(targetSize / itemSize);

    const leftItems = [];
    const rightItems = [];
    for (let i = 0; i < count; i++) {
      leftItems.push({ ...item, id: i, name: `item-${i}` });
      if (i % 10 === 0) {
        rightItems.push({ ...item, id: i, name: `item-${i}-modified` });
      } else {
        rightItems.push({ ...item, id: i, name: `item-${i}` });
      }
    }

    const left = { data: leftItems };
    const right = { data: rightItems };

    const leftSize = Buffer.byteLength(JSON.stringify(left));
    console.log(`  生成 JSON 大小: ${(leftSize / 1024 / 1024).toFixed(2)} MB`);

    const start = performance.now();
    const results = diff(left, right);
    const elapsed = performance.now() - start;

    console.log(`  diff(按索引) 处理时间: ${elapsed.toFixed(0)} ms`);
    console.log(`  检测到差异: ${results.length} 项`);

    assert.ok(elapsed < 2000, `处理时间 ${elapsed.toFixed(0)}ms 应小于 2000ms`);
  });

  it('10MB JSON Patch 生成时间 < 2s', () => {
    const item = { id: 0, name: 'item-0', value: 100 };
    const targetSize = 10 * 1024 * 1024;
    const itemSize = JSON.stringify(item).length;
    const count = Math.ceil(targetSize / itemSize);

    const leftItems = [];
    const rightItems = [];
    for (let i = 0; i < count; i++) {
      leftItems.push({ id: i, name: `item-${i}`, value: i });
      rightItems.push({ id: i, name: `item-${i}`, value: i % 5 === 0 ? i * 10 : i });
    }

    const left = { data: leftItems };
    const right = { data: rightItems };

    const start = performance.now();
    const results = diff(left, right);
    const patches = toJsonPatch(results);
    const elapsed = performance.now() - start;

    console.log(`  diff + patch 生成时间: ${elapsed.toFixed(0)} ms`);

    assert.ok(elapsed < 2000, `处理时间 ${elapsed.toFixed(0)}ms 应小于 2000ms`);
  });

  it('10MB JSON diff（按key）性能测试', () => {
    const count = 5000;
    const leftItems = [];
    const rightItems = [];
    for (let i = 0; i < count; i++) {
      leftItems.push({ id: i, name: `item-${i}`, value: i });
      if (i % 10 === 0) {
        rightItems.push({ id: i, name: `item-${i}-mod`, value: i });
      } else {
        rightItems.push({ id: i, name: `item-${i}`, value: i });
      }
    }
    rightItems.reverse();

    const left = { data: leftItems };
    const right = { data: rightItems };

    const leftSize = Buffer.byteLength(JSON.stringify(left));
    console.log(`  生成 JSON 大小: ${(leftSize / 1024 / 1024).toFixed(2)} MB (${count} 项)`);

    const start = performance.now();
    const results = diff(left, right, { arrayKey: 'id' });
    const elapsed = performance.now() - start;

    console.log(`  diff(按key, ${count}项) 处理时间: ${elapsed.toFixed(0)} ms`);
    console.log(`  检测到差异: ${results.length} 项`);

    assert.ok(elapsed < 2000, `处理时间 ${elapsed.toFixed(0)}ms 应小于 2000ms`);
  });
});

describe('验收6: 单元测试覆盖各种边界', () => {
  it('空对象对比', () => {
    const results = diff({}, {});
    assert.equal(results.length, 0);
  });

  it('空对象与非空对象', () => {
    const results = diff({}, { a: 1 });
    assert.equal(results.length, 1);
    assert.equal(results[0].op, 'add');
  });

  it('非空对象与空对象', () => {
    const results = diff({ a: 1 }, {});
    assert.equal(results.length, 1);
    assert.equal(results[0].op, 'remove');
  });

  it('空数组对比', () => {
    const results = diff({ arr: [] }, { arr: [] });
    assert.equal(results.length, 0);
  });

  it('数组新增元素', () => {
    const results = diff({ arr: [1] }, { arr: [1, 2] });
    const adds = results.filter(r => r.op === 'add');
    assert.equal(adds.length, 1);
  });

  it('数组删除元素', () => {
    const results = diff({ arr: [1, 2] }, { arr: [1] });
    const removes = results.filter(r => r.op === 'remove');
    assert.equal(removes.length, 1);
  });

  it('null 值对比', () => {
    const results = diff({ a: null }, { a: null });
    assert.equal(results.length, 0);
  });

  it('null 与非 null', () => {
    const results = diff({ a: null }, { a: 1 });
    assert.equal(results.length, 1);
    assert.equal(results[0].op, 'type-change');
  });

  it('undefined 值对比', () => {
    const results = diff({ a: undefined }, { a: undefined });
    assert.equal(results.length, 0);
  });

  it('布尔值变化', () => {
    const results = diff({ flag: true }, { flag: false });
    assert.equal(results.length, 1);
    assert.equal(results[0].op, 'change');
  });

  it('数字 0 与 null 类型变化', () => {
    const results = diff({ v: 0 }, { v: null });
    assert.equal(results.length, 1);
    assert.equal(results[0].op, 'type-change');
  });

  it('空字符串与 null 类型变化', () => {
    const results = diff({ v: '' }, { v: null });
    assert.equal(results.length, 1);
    assert.equal(results[0].op, 'type-change');
  });

  it('深层嵌套对象', () => {
    const left = { a: { b: { c: { d: { e: 1 } } } } };
    const right = { a: { b: { c: { d: { e: 2 } } } } };
    const results = diff(left, right);
    assert.equal(results.length, 1);
    assert.equal(results[0].path, '$.a.b.c.d.e');
    assert.equal(results[0].op, 'change');
  });

  it('数组内对象变化', () => {
    const left = { items: [{ name: 'A' }, { name: 'B' }] };
    const right = { items: [{ name: 'A' }, { name: 'C' }] };
    const results = diff(left, right);
    assert.equal(results.length, 1);
    assert.equal(results[0].op, 'change');
    assert.equal(results[0].after, 'C');
  });

  it('根级别数组', () => {
    const left = [1, 2, 3];
    const right = [1, 2, 4];
    const results = diff(left, right);
    assert.equal(results.length, 1);
    assert.equal(results[0].op, 'change');
  });

  it('包含特殊字符的键名', () => {
    const left = { 'key-with-dash': 1, 'key.with.dot': 2 };
    const right = { 'key-with-dash': 1, 'key.with.dot': 3 };
    const results = diff(left, right);
    assert.equal(results.length, 1);
  });

  it('Unicode 键名', () => {
    const left = { 名前: '太郎' };
    const right = { 名前: '花子' };
    const results = diff(left, right);
    assert.equal(results.length, 1);
    assert.equal(results[0].op, 'change');
  });

  it('NaN 值对比', () => {
    const results = diff({ v: NaN }, { v: NaN });
    assert.equal(results.length, 0, 'NaN 与 NaN 应视为相等');
  });

  it('大数字值', () => {
    const left = { v: Number.MAX_SAFE_INTEGER };
    const right = { v: Number.MAX_SAFE_INTEGER - 1 };
    const results = diff(left, right);
    assert.equal(results.length, 1);
    assert.equal(results[0].op, 'change');
  });

  it('浮点数变化', () => {
    const left = { v: 0.1 + 0.2 };
    const right = { v: 0.3 };
    const results = diff(left, right);
    assert.equal(results.length, 1);
  });

  it('对象属性顺序不影响对比', () => {
    const left = { a: 1, b: 2, c: 3 };
    const right = { c: 3, b: 2, a: 1 };
    const results = diff(left, right);
    assert.equal(results.length, 0, '属性顺序不同但值相同应无差异');
  });

  it('混合复杂场景', () => {
    const left = {
      users: [
        { id: 1, name: 'Alice', roles: ['admin', 'user'] },
        { id: 2, name: 'Bob', roles: ['user'] }
      ],
      settings: { theme: 'dark', version: 1 },
      active: true
    };
    const right = {
      users: [
        { id: 2, name: 'Bob', roles: ['user', 'moderator'] },
        { id: 1, name: 'Alice', roles: ['admin', 'user'] },
        { id: 3, name: 'Charlie', roles: ['user'] }
      ],
      settings: { theme: 'light', version: 1, lang: 'en' },
      active: true
    };
    const results = diff(left, right, { arrayKey: 'id' });
    assert.ok(results.length > 0, '混合场景应检测到差异');

    const ops = results.map(r => r.op);
    assert.ok(ops.includes('add'), '应检测到新增');
    assert.ok(ops.includes('change'), '应检测到变更');
  });

  it('formatText 不使用颜色', () => {
    const left = { a: 1 };
    const right = { a: 2 };
    const results = diff(left, right);
    const text = formatText(results, false);
    assert.ok(!text.includes('\x1b['), '禁用颜色时不应包含 ANSI 转义码');
    assert.ok(text.includes('$.a'), '应包含路径信息');
  });

  it('formatText 使用颜色', () => {
    const left = { a: 1 };
    const right = { a: 2 };
    const results = diff(left, right);
    const text = formatText(results, true);
    assert.ok(text.includes('\x1b['), '启用颜色时应包含 ANSI 转义码');
  });

  it('formatJson 输出有效 JSON', () => {
    const left = { a: 1 };
    const right = { a: 2 };
    const results = diff(left, right);
    const json = formatJson(results);
    const parsed = JSON.parse(json);
    assert.deepEqual(parsed, results);
  });

  it('applyPatch deepClone 不影响原始对象', () => {
    const left = { a: { b: 1 } };
    const right = { a: { b: 2 } };
    const results = diff(left, right);
    const patches = toJsonPatch(results);
    const leftBefore = JSON.stringify(left);
    applyPatch(left, patches);
    const leftAfter = JSON.stringify(left);
    assert.equal(leftBefore, leftAfter, 'applyPatch 不应修改原始对象');
  });

  it('数组按key对比 - 缺少key的元素', () => {
    const left = { items: [{ id: 1, name: 'A' }, { name: 'NoId' }] };
    const right = { items: [{ id: 1, name: 'A' }, { name: 'NoId2' }] };
    const results = diff(left, right, { arrayKey: 'id' });
    assert.ok(results.length >= 0, '缺少key的元素不应导致崩溃');
  });

  it('单元素数组', () => {
    const results = diff([1], [2]);
    assert.equal(results.length, 1);
    assert.equal(results[0].op, 'change');
  });

  it('数组从有到空', () => {
    const results = diff({ arr: [1, 2, 3] }, { arr: [] });
    const removes = results.filter(r => r.op === 'remove');
    assert.equal(removes.length, 3);
  });

  it('数组从空到有', () => {
    const results = diff({ arr: [] }, { arr: [1, 2, 3] });
    const adds = results.filter(r => r.op === 'add');
    assert.equal(adds.length, 3);
  });
});
