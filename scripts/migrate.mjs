#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MIGRATIONS_DIR = join(ROOT, 'src', 'db', 'migrations');
const DATABASE_NAME = 'grapevine-db';

function printUsage() {
  console.log(`Usage: node scripts/migrate.mjs [--remote | --local]

Applies every .sql migration in src/db/migrations/ in filename order.

Options:
  --remote  Apply migrations to the remote Cloudflare D1 database.
             Without this flag, migrations are applied to the local
             Wrangler D1 database.
  --local   Explicitly apply migrations to the local database (default).
  -h, --help  Show this help message.`);
}

const args = process.argv.slice(2);

if (args.includes('--help') || args.includes('-h')) {
  printUsage();
  process.exit(0);
}

let remote = false;
let local = false;

for (const arg of args) {
  if (arg === '--remote') {
    remote = true;
  } else if (arg === '--local') {
    local = true;
  } else {
    console.error(`Unknown option: ${arg}\n`);
    printUsage();
    process.exit(1);
  }
}

if (remote && local) {
  console.error('Cannot use --remote and --local together.\n');
  printUsage();
  process.exit(1);
}

const migrations = readdirSync(MIGRATIONS_DIR)
  .filter((file) => file.endsWith('.sql'))
  .sort();

if (migrations.length === 0) {
  console.error(`No migration files found in ${MIGRATIONS_DIR}`);
  process.exit(1);
}

const target = remote ? 'remote' : 'local';
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';

console.log(
  `Applying ${migrations.length} migration(s) to ${DATABASE_NAME} (${target})...`,
);

for (const file of migrations) {
  const relativeFile = `src/db/migrations/${file}`;
  const wranglerArgs = [
    'wrangler',
    'd1',
    'execute',
    DATABASE_NAME,
    `--file=${relativeFile}`,
  ];

  if (remote) {
    wranglerArgs.push('--remote');
  }

  console.log(`\n→ ${relativeFile}`);
  const result = spawnSync(npx, wranglerArgs, {
    cwd: ROOT,
    stdio: 'inherit',
  });

  if (result.error) {
    console.error(`Failed to start wrangler: ${result.error.message}`);
    process.exit(1);
  }

  if (result.status !== 0) {
    console.error(
      `\nMigration failed: ${relativeFile} (exit code ${result.status ?? 'unknown'})`,
    );
    process.exit(result.status ?? 1);
  }
}

console.log(`\nAll ${migrations.length} migration(s) applied successfully.`);
