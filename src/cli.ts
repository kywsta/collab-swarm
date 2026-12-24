#!/usr/bin/env node
import { readFileSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CliError, err, out, style } from './util/log.js';
import { PROGRAM } from './util/program.js';

export { BINS, INVOCATION, PROGRAM } from './util/program.js';

const here = dirname(fileURLToPath(import.meta.url));
export const VERSION: string = (() => {
  for (const candidate of [join(here, '..', 'package.json'), join(here, '..', '..', 'package.json')]) {
    try {
      return JSON.parse(readFileSync(candidate, 'utf8')).version as string;
    } catch {
      /* try the next location */
    }
  }
  return '0.0.0';
})();

export interface Args {
  command: string;
  positional: string[];
  flags: Map<string, string | true>;
}

export function parseArgs(argv: string[]): Args {
  const flags = new Map<string, string | true>();
  const positional: string[] = [];
  let command = '';

  for (let index = 0; index < argv.length; index++) {
    const token = argv[index]!;
    if (token.startsWith('--')) {
      const [name, inline] = token.slice(2).split(/=(.*)/s);
      const key = name!;
      if (inline !== undefined) {
        flags.set(key, inline);
        continue;
      }
      const next = argv[index + 1];
      if (next !== undefined && !next.startsWith('-')) {
        flags.set(key, next);
        index++;
      } else {
        flags.set(key, true);
      }
      continue;
    }
    if (token.startsWith('-') && token.length > 1) {
      flags.set(token.slice(1), true);
      continue;
    }
    if (command === '') command = token;
    else positional.push(token);
  }
  return { command, positional, flags };
}

export const flagString = (args: Args, name: string): string | null => {
  const value = args.flags.get(name);
  return typeof value === 'string' ? value : null;
};

export const flagBool = (args: Args, name: string): boolean => args.flags.has(name);

const HELP = `${style.bold(PROGRAM)} — spec-driven delivery for humans and coding agents.

${style.bold('Usage')}
  ${PROGRAM} <command> [options]

${style.bold('Set up')}
  init [--models <preset>] Install the workflow into this repository
  sync [--check] [--force] Re-apply skills, rules and instructions after an upgrade
  models [--target <tool>] [--preset <name>] Configure sub-agent and delivery-loop model routing, then sync
        [--reader|--checker|--judge <model>]          ...set one role ("none" to inherit)
        [--maker-command|--checker-command <command>] ...per-role commands for run
  rules [<name>]           Each repository's rule set, and whether it has fallen behind the code
        [--record]         ...note what the repository depends on now, after researching it
  add <pack...>            Attach a skill pack as a baseline: a default pack, an npm package, or a path
        [--repo <name>]    ...for one coordinated repository's rule set
  packs                    List installed packs and what each contributes
  pack list                The default packs shipped with collab-swarm
  pack options <pack>      Re-answer what a pack asked, and re-apply it
  pack new <name>          Scaffold a skill pack for this project's own stack
  steps [<skill>]          Show what each skill does, step by step, and the rules in force
  doctor                   Check the installation and report what is missing

${style.bold('Deliver')}
  pull [--fresh] [--init]  Fast-forward this checkout, and a hub's code repositories, to their default branches
        [--fresh]          ...also initialize missing submodules and update a clean worktree branch
        [--init]           ...initialize missing submodules in a hub before pulling
        [--no-graph]       ...skip refreshing the local Graphify code graph after pulling
  status [--lane <lane>]   The delivery board: done, in progress, available, blocked
  next [--lane <lane>]     The best unclaimed rows, ranked
  claim <slug>             Claim a row by pushing its branch with a plan skeleton
  repos [<slug>] [--open]  The code repositories a hub coordinates, or one feature's branches in them
  plan <slug> [--title T]  Scaffold a feature plan package locally
  run <slug>               Deliver one claimed feature step by step, each step by a fresh agent
        [--next]           ...only show the next step and its instructions
        [--approved]       ...a person says yes to the gate it stopped at: build, pull request, or merge
  validate [<plan-dir>]    Check the workflow contract and every plan
  audit [<document...>]    Check the documents against each other: links, identifiers, decisions
  reviews [<scope>]        Open document reviews, and the findings that block approval
        [--check]          ...exit 1 while one does, so a script or a loop stops there
  guard [--checks]         Everything a program can hold a change to: the contract, the agent files, the documents
  hooks [install|remove]   Git hooks in this checkout (guard before commit/push, plus Graphify refresh when enabled)
        [--worktree]       ...also install a post-checkout hook for fresh Git worktrees
  upkeep [--check]         What has gone stale while nobody was looking: rule sets, documents, findings, dependencies
  history                  What has been delivered, and what can be compacted
  impact [--since <ref>]   Which rows and plans a change to the sources reaches
  check [--focus <path>]   Run the project's configured checks
        [--compact]        ...summarize passing checks in one line and trim long failure logs
        [--repo <name>]    ...only those of one coordinated repository

${style.bold('Options')}
  --no-fetch               Read the board without contacting the remote
  --working-tree           status, next: read this checkout's backlog, to check a draft before it merges
  --json                   Machine-readable output where supported
  --options k=v,k=v        Answer a pack's questions without prompting
  --yes                    Accept defaults without prompting
  -h, --help               Show this help
  -v, --version            Show the version

${style.dim('Docs: https://github.com/kywsta/collab-swarm')}`;

async function dispatch(args: Args): Promise<number> {
  switch (args.command) {
    case 'init':
      return (await import('./commands/init.js')).run(args);
    case 'sync':
      return (await import('./commands/sync.js')).run(args);
    case 'models':
      return (await import('./commands/models.js')).run(args);
    case 'validate':
      return (await import('./commands/validate.js')).run(args);
    case 'run':
      return (await import('./commands/run.js')).run(args);
    case 'audit':
      return (await import('./commands/audit.js')).run(args);
    case 'reviews':
      return (await import('./commands/reviews.js')).run(args);
    case 'guard':
      return (await import('./commands/guard.js')).run(args);
    case 'hooks':
      return (await import('./commands/hooks.js')).run(args);
    case 'upkeep':
      return (await import('./commands/upkeep.js')).run(args);
    case 'pull':
      return (await import('./commands/pull.js')).run(args);
    case 'status':
    case 'next':
      return (await import('./commands/board.js')).run(args);
    case 'claim':
      return (await import('./commands/claim.js')).run(args);
    case 'repos':
      return (await import('./commands/repos.js')).run(args);
    case 'rules':
      return (await import('./commands/rules.js')).run(args);
    case 'history':
      return (await import('./commands/history.js')).run(args);
    case 'impact':
      return (await import('./commands/impact.js')).run(args);
    case 'plan':
      return (await import('./commands/plan.js')).run(args);
    case 'check':
      return (await import('./commands/check.js')).run(args);
    case 'add':
      return (await import('./commands/add.js')).run(args);
    case 'packs':
      return (await import('./commands/packs.js')).run(args);
    case 'pack':
      return (await import('./commands/pack.js')).run(args);
    case 'steps':
      return (await import('./commands/steps.js')).run(args);
    case 'doctor':
      return (await import('./commands/doctor.js')).run(args);
    case '':
    case 'help':
      out(HELP);
      return 0;
    default:
      throw new CliError(
        `Unknown command "${args.command}".`,
        64,
        `Run \`${PROGRAM} help\` to see the commands.`,
      );
  }
}

export async function main(argv: string[]): Promise<number> {
  const args = parseArgs(argv);
  if (flagBool(args, 'version') || flagBool(args, 'v')) {
    out(VERSION);
    return 0;
  }
  // A help flag never runs a command, wherever it stands: `init --help` used to install the workflow.
  if (flagBool(args, 'help') || flagBool(args, 'h')) {
    out(HELP);
    if (args.command !== '' && args.command !== 'help') {
      out('');
      out(`\`${args.command}\` was not run. A help flag only shows this help: no command has a help of its own.`);
    }
    return 0;
  }
  try {
    return await dispatch(args);
  } catch (error) {
    if (error instanceof CliError) {
      err(`${style.red('✗')} ${error.message}`);
      if (error.hint) err(`  ${style.dim(error.hint)}`);
      return error.code;
    }
    throw error;
  }
}

/**
 * True when this file is the process entry point.
 *
 * npm installs the binary as a symlink in `node_modules/.bin`, so argv[1] is
 * that link rather than this file; resolving it is what makes the installed
 * package run at all.
 */
function isEntryPoint(): boolean {
  const argv = process.argv[1];
  if (argv === undefined) return false;
  try {
    return pathToFileURL(realpathSync(argv)).href === import.meta.url;
  } catch {
    return false;
  }
}

if (isEntryPoint()) {
  main(process.argv.slice(2))
    .then((code) => {
      process.exitCode = code;
    })
    .catch((error: unknown) => {
      err(`${style.red('✗')} ${(error as Error).stack ?? String(error)}`);
      process.exitCode = 1;
    });
}
