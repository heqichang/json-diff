#!/usr/bin/env node

import * as fs from 'fs';
import * as path from 'path';
import { diff, toJsonPatch, formatText, formatJson, formatHtml } from './index';
import { DiffOptions } from './types';

interface CliArgs {
  fileA: string;
  fileB: string;
  key?: string;
  format: 'text' | 'json' | 'html' | 'patch';
  output?: string;
  noColor: boolean;
}

function parseArgs(): CliArgs {
  const args = process.argv.slice(2);
  const result: CliArgs = {
    fileA: '',
    fileB: '',
    format: 'text',
    noColor: false,
  };
  
  const positional: string[] = [];
  
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    
    if (arg === '--key' || arg === '-k') {
      result.key = args[++i];
    } else if (arg === '--format' || arg === '-f') {
      const format = args[++i];
      if (!['text', 'json', 'html', 'patch'].includes(format)) {
        throw new Error(`Invalid format: ${format}. Use text|json|html|patch`);
      }
      result.format = format as any;
    } else if (arg === '--output' || arg === '-o') {
      result.output = args[++i];
    } else if (arg === '--no-color') {
      result.noColor = true;
    } else if (arg === '--help' || arg === '-h') {
      printHelp();
      process.exit(0);
    } else if (!arg.startsWith('-')) {
      positional.push(arg);
    }
  }
  
  if (positional.length < 2) {
    printHelp();
    process.exit(1);
  }
  
  result.fileA = positional[0];
  result.fileB = positional[1];
  
  return result;
}

function printHelp(): void {
  console.log(`
Usage: jsondiff <file-a> <file-b> [options]

Compare two JSON files and show the differences.

Options:
  -k, --key <name>      Array comparison key (e.g. id) for order-independent comparison
  -f, --format <type>   Output format: text|json|html|patch (default: text)
  -o, --output <file>   Write output to file instead of stdout
  --no-color            Disable colored output
  -h, --help            Show this help message

Examples:
  jsondiff a.json b.json
  jsondiff a.json b.json --key id
  jsondiff a.json b.json --format html --output diff.html
  jsondiff a.json b.json --format patch
`);
}

function readJsonFile(filePath: string): any {
  const absolutePath = path.resolve(filePath);
  if (!fs.existsSync(absolutePath)) {
    throw new Error(`File not found: ${filePath}`);
  }
  const content = fs.readFileSync(absolutePath, 'utf-8');
  try {
    return JSON.parse(content);
  } catch (e) {
    throw new Error(`Invalid JSON in ${filePath}: ${(e as Error).message}`);
  }
}

function main(): void {
  try {
    const args = parseArgs();
    
    const jsonA = readJsonFile(args.fileA);
    const jsonB = readJsonFile(args.fileB);
    
    const options: DiffOptions = {};
    if (args.key) {
      options.arrayKey = args.key;
    }
    
    const diffResults = diff(jsonA, jsonB, options);
    
    let output: string;
    switch (args.format) {
      case 'text':
        output = formatText(diffResults, !args.noColor);
        break;
      case 'json':
        output = formatJson(diffResults);
        break;
      case 'html':
        output = formatHtml(diffResults);
        break;
      case 'patch':
        output = JSON.stringify(toJsonPatch(diffResults), null, 2);
        break;
      default:
        output = formatText(diffResults, !args.noColor);
    }
    
    if (args.output) {
      const outputPath = path.resolve(args.output);
      fs.writeFileSync(outputPath, output, 'utf-8');
      console.log(`Output written to ${outputPath}`);
    } else {
      console.log(output);
    }
    
    if (diffResults.length === 0 && args.format === 'text') {
      console.log('No differences found.');
    }
    
    process.exit(diffResults.length > 0 ? 1 : 0);
  } catch (e) {
    console.error(`Error: ${(e as Error).message}`);
    process.exit(1);
  }
}

main();
