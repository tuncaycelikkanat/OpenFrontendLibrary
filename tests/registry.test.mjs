import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  filterRegistryByCategory,
  countRegistryByCategory,
  isPrimitiveComponent,
  hasDarkModeSupport,
} from '../src/utils/registry.js';
import { CATEGORIES } from '../src/constants/categories.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const webRoot = path.resolve(__dirname, '..');
const registryPath = path.join(webRoot, 'src/data/registry.json');
const elementsDir = path.join(webRoot, 'src/components/elements');

const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
const validCategoryIds = new Set(CATEGORIES.map((c) => c.id).filter((id) => id !== 'all'));

test('filterRegistryByCategory filters and counts accurately', () => {
  const sample = [
    { id: 'A', categories: ['cards'] },
    { id: 'B', categories: ['buttons', 'animations'] },
    { id: 'C', categories: ['cards', 'animations'] },
  ];

  assert.equal(filterRegistryByCategory(sample, 'all').length, 3);
  assert.equal(countRegistryByCategory(sample, 'cards'), 2);
  assert.equal(countRegistryByCategory(sample, 'buttons'), 1);
  assert.equal(countRegistryByCategory(sample, 'forms'), 0);
});

test('isPrimitiveComponent and hasDarkModeSupport detect component traits', () => {
  assert.equal(isPrimitiveComponent({ categories: ['cards'] }, 'TiltCard'), true);
  assert.equal(isPrimitiveComponent({ categories: ['animations'] }, 'Aurora'), false);
  assert.equal(isPrimitiveComponent({ categories: ['animations'] }, 'FlipDiskMatrix'), true);

  assert.equal(hasDarkModeSupport('className="dark:bg-black"'), true);
  assert.equal(hasDarkModeSupport('className="bg-white"'), false);
  assert.equal(hasDarkModeSupport(undefined), false);
});

test('registry.json entries are valid, unique, and free of external source URLs', () => {
  assert.ok(Array.isArray(registry) && registry.length > 0);
  const seenIds = new Set();

  for (const item of registry) {
    assert.ok(item.id && typeof item.id === 'string', `Missing id on entry: ${JSON.stringify(item)}`);
    assert.ok(!seenIds.has(item.id), `Duplicate id in registry: ${item.id}`);
    seenIds.add(item.id);

    assert.ok(item.title && typeof item.title === 'string', `Missing title for ${item.id}`);
    assert.ok(item.description && typeof item.description === 'string', `Missing description for ${item.id}`);
    assert.equal(typeof item.scroll, 'boolean', `scroll must be boolean for ${item.id}`);
    assert.equal(item.url, undefined, `url must not exist in public registry for ${item.id}`);

    assert.ok(Array.isArray(item.categories) && item.categories.length > 0, `Missing categories for ${item.id}`);
    for (const cat of item.categories) {
      assert.ok(validCategoryIds.has(cat), `Invalid category "${cat}" for ${item.id}`);
    }
  }
});

test('every registered component file exists, has default export, and has no leaked references', () => {
  for (const item of registry) {
    const filePath = path.join(elementsDir, `${item.id}.tsx`);
    assert.ok(fs.existsSync(filePath), `Missing component file: ${item.id}.tsx`);

    const content = fs.readFileSync(filePath, 'utf8');
    assert.match(content, /export\s+default\b/, `Missing default export in ${item.id}.tsx`);
    assert.doesNotMatch(content, /21st/i, `Leaked reference found in ${item.id}.tsx`);
  }
});
