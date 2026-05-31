import { DiffResult } from './types';

const COLORS = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  gray: '\x1b[90m',
  bold: '\x1b[1m',
};

export function formatText(diffResults: DiffResult[], useColors: boolean = true): string {
  const lines: string[] = [];
  
  for (const result of diffResults) {
    const pathLine = formatPathLine(result, useColors);
    lines.push(pathLine);
    
    if (result.op === 'add' || result.op === 'change' || result.op === 'type-change') {
      lines.push(formatAfterLine(result, useColors));
    }
    if (result.op === 'remove' || result.op === 'change' || result.op === 'type-change') {
      lines.push(formatBeforeLine(result, useColors));
    }
    lines.push('');
  }
  
  return lines.join('\n');
}

function formatPathLine(result: DiffResult, useColors: boolean): string {
  const opSymbol = getOpSymbol(result.op);
  const opName = getOpName(result.op);
  const color = getOpColor(result.op);
  
  const prefix = useColors 
    ? `${COLORS.bold}${color}${opSymbol}${COLORS.reset} `
    : `${opSymbol} `;
  
  const pathColor = useColors ? COLORS.blue : '';
  const reset = useColors ? COLORS.reset : '';
  
  return `${prefix}${pathColor}${result.path}${reset} ${opName}`;
}

function formatBeforeLine(result: DiffResult, useColors: boolean): string {
  const color = useColors ? COLORS.red : '';
  const reset = useColors ? COLORS.reset : '';
  return `  ${color}- ${formatValue(result.before)}${reset}`;
}

function formatAfterLine(result: DiffResult, useColors: boolean): string {
  const color = useColors ? COLORS.green : '';
  const reset = useColors ? COLORS.reset : '';
  return `  ${color}+ ${formatValue(result.after)}${reset}`;
}

function formatValue(value: any): string {
  if (value === undefined) return 'undefined';
  if (typeof value === 'object') {
    return JSON.stringify(value, null, 2).split('\n').join('\n    ');
  }
  return String(value);
}

function getOpSymbol(op: string): string {
  switch (op) {
    case 'add': return '+';
    case 'remove': return '-';
    case 'change': return '~';
    case 'type-change': return '!';
    default: return '?';
  }
}

function getOpName(op: string): string {
  switch (op) {
    case 'add': return '(added)';
    case 'remove': return '(removed)';
    case 'change': return '(changed)';
    case 'type-change': return '(type changed)';
    default: return '';
  }
}

function getOpColor(op: string): string {
  switch (op) {
    case 'add': return COLORS.green;
    case 'remove': return COLORS.red;
    case 'change': return COLORS.yellow;
    case 'type-change': return COLORS.yellow;
    default: return COLORS.gray;
  }
}

export function formatJson(diffResults: DiffResult[]): string {
  return JSON.stringify(diffResults, null, 2);
}

export function formatHtml(diffResults: DiffResult[]): string {
  const diffHtml = diffResults.map(result => formatDiffAsHtml(result)).join('\n');
  
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>JSON Diff Result</title>
  <style>
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      background: #1e1e1e;
      color: #d4d4d4;
      padding: 20px;
    }
    .container {
      max-width: 1400px;
      margin: 0 auto;
    }
    h1 {
      text-align: center;
      margin-bottom: 30px;
      color: #569cd6;
    }
    .diff-item {
      background: #252526;
      border-radius: 8px;
      margin-bottom: 16px;
      overflow: hidden;
      border: 1px solid #3c3c3c;
    }
    .diff-header {
      padding: 12px 16px;
      background: #2d2d30;
      border-bottom: 1px solid #3c3c3c;
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .diff-badge {
      padding: 4px 10px;
      border-radius: 4px;
      font-weight: bold;
      font-size: 12px;
      text-transform: uppercase;
    }
    .diff-badge.add { background: #22863a; color: #dcffe4; }
    .diff-badge.remove { background: #d73a49; color: #ffeef0; }
    .diff-badge.change { background: #d4d700; color: #3c3c3c; }
    .diff-badge.type-change { background: #f66a0a; color: #fff5e6; }
    .diff-path {
      font-family: 'Consolas', 'Monaco', monospace;
      font-size: 14px;
      color: #569cd6;
    }
    .diff-content {
      display: flex;
      padding: 16px;
      gap: 16px;
    }
    .diff-column {
      flex: 1;
    }
    .diff-column-title {
      font-size: 12px;
      font-weight: bold;
      margin-bottom: 8px;
      text-transform: uppercase;
      letter-spacing: 1px;
    }
    .diff-column-title.before { color: #f48771; }
    .diff-column-title.after { color: #89d185; }
    .diff-value {
      background: #1e1e1e;
      border-radius: 4px;
      padding: 12px;
      font-family: 'Consolas', 'Monaco', monospace;
      font-size: 13px;
      overflow-x: auto;
      white-space: pre-wrap;
      word-break: break-all;
    }
    .diff-value.before { border-left: 3px solid #f48771; }
    .diff-value.after { border-left: 3px solid #89d185; }
    .empty {
      color: #666;
      font-style: italic;
    }
    .summary {
      background: #2d2d30;
      padding: 16px;
      border-radius: 8px;
      margin-bottom: 20px;
      display: flex;
      gap: 24px;
      justify-content: center;
    }
    .summary-item {
      text-align: center;
    }
    .summary-count {
      font-size: 24px;
      font-weight: bold;
    }
    .summary-label {
      font-size: 12px;
      color: #808080;
      text-transform: uppercase;
    }
    .count-add { color: #89d185; }
    .count-remove { color: #f48771; }
    .count-change { color: #dcdcaa; }
    .count-type { color: #ce9178; }
  </style>
</head>
<body>
  <div class="container">
    <h1>JSON Diff Result</h1>
    ${formatSummary(diffResults)}
    ${diffHtml}
  </div>
</body>
</html>`;
}

function formatSummary(diffResults: DiffResult[]): string {
  const counts = {
    add: diffResults.filter(d => d.op === 'add').length,
    remove: diffResults.filter(d => d.op === 'remove').length,
    change: diffResults.filter(d => d.op === 'change').length,
    'type-change': diffResults.filter(d => d.op === 'type-change').length,
  };
  
  return `<div class="summary">
    <div class="summary-item">
      <div class="summary-count count-add">${counts.add}</div>
      <div class="summary-label">Added</div>
    </div>
    <div class="summary-item">
      <div class="summary-count count-remove">${counts.remove}</div>
      <div class="summary-label">Removed</div>
    </div>
    <div class="summary-item">
      <div class="summary-count count-change">${counts.change}</div>
      <div class="summary-label">Changed</div>
    </div>
    <div class="summary-item">
      <div class="summary-count count-type">${counts['type-change']}</div>
      <div class="summary-label">Type Changed</div>
    </div>
  </div>`;
}

function formatDiffAsHtml(result: DiffResult): string {
  const showBefore = result.op !== 'add';
  const showAfter = result.op !== 'remove';
  
  return `<div class="diff-item">
    <div class="diff-header">
      <span class="diff-badge ${result.op}">${result.op}</span>
      <span class="diff-path">${escapeHtml(result.path)}</span>
    </div>
    <div class="diff-content">
      <div class="diff-column">
        <div class="diff-column-title before">Before</div>
        <div class="diff-value before">${showBefore ? formatValueHtml(result.before) : '<span class="empty">(none)</span>'}</div>
      </div>
      <div class="diff-column">
        <div class="diff-column-title after">After</div>
        <div class="diff-value after">${showAfter ? formatValueHtml(result.after) : '<span class="empty">(none)</span>'}</div>
      </div>
    </div>
  </div>`;
}

function formatValueHtml(value: any): string {
  if (value === undefined) return '<span class="empty">undefined</span>';
  if (value === null) return '<span style="color: #569cd6;">null</span>';
  
  if (typeof value === 'object') {
    return escapeHtml(JSON.stringify(value, null, 2));
  }
  
  if (typeof value === 'string') {
    return `<span style="color: #ce9178;">"${escapeHtml(value)}"</span>`;
  }
  
  if (typeof value === 'number') {
    return `<span style="color: #b5cea8;">${value}</span>`;
  }
  
  if (typeof value === 'boolean') {
    return `<span style="color: #569cd6;">${value}</span>`;
  }
  
  return escapeHtml(String(value));
}

function escapeHtml(text: string): string {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
