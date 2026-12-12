import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();

const FORBIDDEN_PACKAGES = [
  'openai',
  '@anthropic-ai/sdk',
  '@google/generative-ai',
  '@google/genai',
  'langchain',
  '@langchain/core',
  'llamaindex',
  'ollama',
  'cohere-ai',
  'groq-sdk',
  'replicate',
  'ai',
];

const FORBIDDEN_STRINGS = [
  'OPENAI_API_KEY',
  'ANTHROPIC_API_KEY',
  'GEMINI_API_KEY',
  'api.openai.com',
  'api.anthropic.com',
  'generativelanguage.googleapis.com',
];

function collectFiles(dir: string, exts: string[]): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

describe('Zero-AI Architectural Verification', () => {
  it('contains zero AI/LLM dependencies in server or client package.json', () => {
    for (const pkgRel of ['package.json', 'client/package.json']) {
      const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, pkgRel), 'utf8'));
      const allDeps = {
        ...(pkg.dependencies || {}),
        ...(pkg.devDependencies || {}),
      };
      for (const forbidden of FORBIDDEN_PACKAGES) {
        expect(allDeps).not.toHaveProperty(forbidden);
      }
    }
  });

  it('contains zero AI provider keys or endpoints in source files and .env.example', () => {
    const files = [
      path.join(ROOT, '.env.example'),
      ...collectFiles(path.join(ROOT, 'server'), ['.ts']),
      ...collectFiles(path.join(ROOT, 'client', 'src'), ['.ts', '.tsx']),
    ];

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      for (const needle of FORBIDDEN_STRINGS) {
        expect(content, `Unexpected AI reference "${needle}" in ${file}`).not.toContain(needle);
      }
    }
  });
});
