#!/usr/bin/env node
'use strict';

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const { homedir } = require('node:os');
const { basename, join, resolve } = require('node:path');
const { parseArgs } = require('node:util');
const { version } = require('../package.json');

const root = resolve(__dirname, '..');
const help = `Usage: dalil install <codex|claude|hermes> [--skills-dir PATH]
       dalil --version

Install the Dalil skill into a personal skill directory. By default:
  codex    ~/.agents/skills
  claude   $CLAUDE_CONFIG_DIR/skills or ~/.claude/skills
  hermes   $HERMES_HOME/skills or ~/.hermes/skills

Requires Python 3.10+. An existing dalil folder is kept intact.
`;

function doctor(skill) {
  const interpreters = process.platform === 'win32'
    ? [['py', '-3'], ['python3'], ['python']]
    : [['python3']];

  for (const [command, ...args] of interpreters) {
    const result = spawnSync(command, [...args, '-I', '-B',
      join(skill, 'scripts', 'dalil.py'), 'doctor'], { encoding: 'utf8', timeout: 30_000 });
    if (result.status !== 0) continue;

    const report = JSON.parse(result.stdout);
    const [major, minor] = report.python.split('.').map(Number);
    if (major === 3 && minor >= 10) return result.stdout.trim();
  }
  throw new Error('Dalil doctor failed. Check that Python 3.10+ and the full skill are available.');
}

function checkDestination(destination) {
  if (fs.lstatSync(destination, { throwIfNoEntry: false })) {
    throw new Error(`Already exists: ${destination}. Move it to a backup before reinstalling.`);
  }
}

function install(parent) {
  const destination = join(parent, 'dalil');
  checkDestination(destination);
  fs.mkdirSync(parent, { recursive: true });
  const staging = fs.mkdtempSync(join(parent, '.dalil-install-'));

  let report;
  try {
    const skill = join(staging, 'dalil');
    fs.cpSync(join(root, 'dalil'), skill, {
      recursive: true,
      filter: (source) => {
        const name = basename(source);
        if (name.startsWith('.') || name === '__pycache__') return false;
        const entry = fs.lstatSync(source);
        if (entry.isDirectory() || entry.isFile()) return true;
        throw new Error(`Unexpected skill entry: ${source}`);
      },
    });
    fs.copyFileSync(join(root, 'LICENSE'), join(skill, 'LICENSE'));
    report = doctor(skill);
    checkDestination(destination);
    fs.renameSync(skill, destination);
  } finally {
    fs.rmSync(staging, { recursive: true, force: true });
  }

  console.log(`Installed Dalil ${version} in ${destination}`);
  console.log(`Doctor: ${report}`);
  console.log('Start a new session in your agent to discover the skill.');
}

function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { help: { type: 'boolean', short: 'h' }, version: { type: 'boolean' },
      'skills-dir': { type: 'string' } },
  });
  if (values.help || process.argv.length === 2) {
    console.log(help.trimEnd());
    return;
  }
  if (values.version && positionals.length === 0 && values['skills-dir'] === undefined) {
    console.log(version);
    return;
  }

  const [action, host] = positionals;
  const directories = {
    codex: join(homedir(), '.agents', 'skills'),
    claude: join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'skills'),
    hermes: join(process.env.HERMES_HOME || join(homedir(), '.hermes'), 'skills'),
  };
  const custom = values['skills-dir'];
  if (action !== 'install' || positionals.length !== 2 || !Object.hasOwn(directories, host)
      || values.version || (custom !== undefined && !custom.trim())) {
    throw new Error('Expected dalil install <codex|claude|hermes> [--skills-dir PATH]. See --help.');
  }
  install(resolve(custom ?? directories[host]));
}

try {
  main();
} catch (error) {
  console.error(`dalil: ${error.message}`);
  process.exitCode = 1;
}
