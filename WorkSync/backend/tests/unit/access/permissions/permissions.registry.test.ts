import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ACTIONS, CONFIG_FEATURES, FEATURES, MODULES, ORG_FEATURES, PERMISSION_KEYS, PERMISSIONS, SYSTEM_ROLES, SYSTEM_ROLE_KEYS, configKey, orgKey, registryProblems,
} from '../../../../src/permissions/index.js';

const BACKEND_SRC = join(__dirname, '../../../../src');
const FRONTEND_SRC = join(__dirname, '../../../../../frontend/src');
const declared = new Set(PERMISSIONS.map((permission) => permission.key));
const moduleKeys = MODULES.map((moduleEntry) => moduleEntry.key).join('|');
/** A quoted `module.feature.action` string, e.g. 'employee.shift_request.approve'. */
const KEY_LITERAL = new RegExp(`['"\`]((?:${moduleKeys})\\.[a-z_]+\\.[a-z_]+)['"\`]`, 'g');

/** Every source file under `directory` (recursively), skipping the folders given. */
function sourceFiles(directory: string, skip: string[] = []): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (skip.some((skipped) => path.includes(skipped))) return [];
    if (statSync(path).isDirectory()) return sourceFiles(path, skip);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

/** Permission-key strings in the files that the registry does not declare, as "file: key". */
function unknownKeys(files: string[], root: string): string[] {
  return files.flatMap((file) => [...readFileSync(file, 'utf8').matchAll(KEY_LITERAL)]
    .map((match) => match[1]!)
    .filter((key) => !declared.has(key))
    .map((key) => `${relative(root, file)}: ${key}`));
}

describe('permission registry', () => {
  it('is consistent (no duplicate keys, unknown grants, unlabelled features or stray typed keys)', () => {
    expect(registryProblems()).toEqual([]);
  });

  it('every key and label fits its database column (the seeder fails on a longer one)', () => {
    const tooLong = PERMISSIONS.filter((permission) => permission.key.length > 100 || permission.label.length > 100 || permission.feature.length > 100).map((permission) => permission.key);
    expect(tooLong).toEqual([]);
  });

  it('every permission key is module.feature.action and every module has a label', () => {
    for (const permission of PERMISSIONS) expect(permission.key).toBe(`${permission.module}.${permission.feature}.${permission.action}`);
    for (const moduleEntry of MODULES) expect(moduleEntry.label.trim()).not.toBe('');
    expect(new Set(MODULES.map((moduleEntry) => moduleEntry.key)).size).toBe(MODULES.length);
  });

  it('every action a feature uses has a column label', () => {
    const labelled = new Set<string>(ACTIONS.map((action) => action.key));
    for (const featureDef of FEATURES) for (const action of featureDef.actions) expect(labelled.has(action), `${featureDef.module}.${featureDef.feature}.${action}`).toBe(true);
  });

  it('features are grouped by module in registry order', () => {
    const order = MODULES.map((moduleEntry) => moduleEntry.key);
    const moduleIndexes = FEATURES.map((featureDef) => order.indexOf(featureDef.module));
    expect(moduleIndexes.every((moduleIndex) => moduleIndex >= 0)).toBe(true);
    expect([...moduleIndexes].sort((first, second) => first - second)).toEqual(moduleIndexes);
  });

  it('the five system roles exist, parents come first, and every default grant is a declared permission', () => {
    expect(SYSTEM_ROLES.map((role) => role.key)).toEqual([...SYSTEM_ROLE_KEYS]);
    SYSTEM_ROLES.forEach((role, index) => {
      if (role.parent) expect(SYSTEM_ROLES.findIndex((candidate) => candidate.key === role.parent)).toBeLessThan(index);
      for (const key of Object.keys(role.grants)) expect(declared.has(key), `${role.key} → ${key}`).toBe(true);
    });
    expect(SYSTEM_ROLES.find((role) => role.key === 'super_admin')!.grants).toEqual({});
  });

  it('configKey and orgKey only build declared keys', () => {
    for (const type of Object.keys(CONFIG_FEATURES) as (keyof typeof CONFIG_FEATURES)[]) {
      for (const action of ['view', 'create', 'edit', 'delete']) expect(declared.has(configKey(type, action))).toBe(true);
    }
    for (const type of Object.keys(ORG_FEATURES) as (keyof typeof ORG_FEATURES)[]) {
      for (const action of ['view', 'create', 'edit', 'delete']) expect(declared.has(orgKey(type, action))).toBe(true);
    }
  });

  it('every typed key in PERMISSION_KEYS is declared', () => {
    const values = (value: unknown): string[] => (typeof value === 'string' ? [value] : Object.values(value as object).flatMap(values));
    for (const key of values(PERMISSION_KEYS)) expect(declared.has(key), key).toBe(true);
  });
});

describe('code uses only declared permission keys', () => {
  it('backend routes and services (old migrations are history and are skipped)', () => {
    const files = sourceFiles(BACKEND_SRC, [join('src', 'permissions'), join('database', 'migrations')]);
    expect(unknownKeys(files, BACKEND_SRC)).toEqual([]);
  });

  it.skipIf(!existsSync(FRONTEND_SRC))('frontend (its PERMISSIONS map and any key string must exist on the server)', () => {
    const files = sourceFiles(FRONTEND_SRC);
    expect(unknownKeys(files, FRONTEND_SRC)).toEqual([]);
    // crud('module.feature') in the frontend means view / create / edit / delete of that feature.
    const crudFeatures = files.flatMap((file) => [...readFileSync(file, 'utf8').matchAll(/crud\('([a-z_]+\.[a-z_]+)'\)/g)].map((match) => match[1]!));
    expect(crudFeatures.length).toBeGreaterThan(0);
    for (const feature of crudFeatures) {
      for (const action of ['view', 'create', 'edit', 'delete']) expect(declared.has(`${feature}.${action}`), `${feature}.${action}`).toBe(true);
    }
  });
});
