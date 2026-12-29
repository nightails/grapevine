#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CONFIG_PATH = join(ROOT, 'wrangler.toml');
const VAR_NAMES = [
  'ACCESS_TEAM_DOMAIN',
  'ACCESS_AUD',
  'OWNER_EMAIL',
  'OWNER_USER_ID',
];

const [command, ...commandArgs] = process.argv.slice(2);

if (!command) {
  console.error(`Usage: ${VAR_NAMES.map((name) => `${name}=<value>`).join(' ')} node scripts/with-worker-vars.mjs <command> [args...]

Temporarily sets the [vars] values in wrangler.toml from the environment,
runs the command, and restores the committed placeholders afterwards.

Example:
  ACCESS_TEAM_DOMAIN=https://team-name.cloudflareaccess.com ACCESS_AUD=<aud> OWNER_EMAIL=<email> OWNER_USER_ID=<id> \\
    node scripts/with-worker-vars.mjs npx cf deploy`);
  process.exit(1);
}

const missing = VAR_NAMES.filter((name) => !process.env[name]);

if (missing.length > 0) {
  console.error(`Missing environment variables: ${missing.join(', ')}`);
  process.exit(1);
}

const original = readFileSync(CONFIG_PATH, 'utf8');

for (const name of VAR_NAMES) {
  if (!new RegExp(`^${name} = .*$`, 'm').test(original)) {
    console.error(`No ${name} line found in wrangler.toml.`);
    process.exit(1);
  }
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
  let injected = original;

  for (const name of VAR_NAMES) {
    injected = injected.replace(
      new RegExp(`^${name} = .*$`, 'm'),
      `${name} = ${JSON.stringify(process.env[name])}`,
    );
  }

  writeFileSync(CONFIG_PATH, injected);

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
