#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CONFIG_PATH = join(ROOT, 'wrangler.toml');
const DATABASE_ID_LINE = /^database_id = .*$/m;

const [command, ...commandArgs] = process.argv.slice(2);
const databaseId = process.env.CLOUDFLARE_D1_DATABASE_ID;

if (!command) {
  console.error(`Usage: CLOUDFLARE_D1_DATABASE_ID=<id> node scripts/with-d1-database-id.mjs <command> [args...]

Temporarily sets database_id in wrangler.toml to CLOUDFLARE_D1_DATABASE_ID,
runs the command, and restores the committed placeholder afterwards.

Example:
  CLOUDFLARE_D1_DATABASE_ID=<id> node scripts/with-d1-database-id.mjs npm run migrate:remote`);
  process.exit(1);
}

if (!databaseId) {
  console.error('CLOUDFLARE_D1_DATABASE_ID is not set.');
  process.exit(1);
}

const original = readFileSync(CONFIG_PATH, 'utf8');

if (!DATABASE_ID_LINE.test(original)) {
  console.error('No database_id line found in wrangler.toml.');
  process.exit(1);
}

function restore() {
  writeFileSync(CONFIG_PATH, original);
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    restore();
    process.exit(128);
  });
}

let status = 1;

try {
  writeFileSync(
    CONFIG_PATH,
    original.replace(DATABASE_ID_LINE, `database_id = "${databaseId}"`),
  );

  const result = spawnSync(command, commandArgs, {
    cwd: ROOT,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });

  if (result.error) {
    console.error(`Failed to start ${command}: ${result.error.message}`);
  }

  status = result.status ?? 1;
} finally {
  restore();
}

process.exit(status);
