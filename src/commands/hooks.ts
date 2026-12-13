import { chmodSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { flagBool, type Args } from '../cli.js';
import { loadConfig } from '../config.js';
import { Git } from '../core/git.js';
import { assetsDir } from '../packs.js';
import { exists, readTextOrNull, remove, writeText } from '../util/fs.js';
import { CliError, info, ok, out, style, warn } from '../util/log.js';
import { INVOCATION } from '../util/program.js';

/** The line that marks a hook file as one this program wrote, and so may rewrite or remove. */
export const HOOK_MARKER = '# collab-swarm:hook';

export const HOOKS: { name: string; runs: string; stops: string }[] = [
  { name: 'pre-commit', runs: `${INVOCATION} guard`, stops: 'a commit that breaks the workflow contract, leaves the agent files stale, or breaks a document link' },
  { name: 'pre-push', runs: `${INVOCATION} guard --checks`, stops: "a push while the guard or the project's own checks fail" },
];

export const WORKTREE_HOOK = {
  name: 'post-checkout',
  runs: `${INVOCATION} pull --fresh`,
  summary: 'initializes submodules and syncs a newly created worktree to the remote default branch',
};

export type HookState = 'installed' | 'missing' | 'foreign';

/** Where this checkout keeps its hooks: Git's own answer, so `core.hooksPath` is respected. */
export function hooksDir(root: string): string | null {
  const git = new Git(root);
  if (!git.available) return null;
  const path = git.text(['rev-parse', '--git-path', 'hooks']).trim();
  return path === '' ? null : isAbsolute(path) ? path : join(root, path);
}

export const hookState = (dir: string, name: string): HookState => {
  const text = readTextOrNull(join(dir, name));
  return text === null ? 'missing' : text.includes(HOOK_MARKER) ? 'installed' : 'foreign';
};

const template = (name: string) => readTextOrNull(join(assetsDir, 'hooks', name)) ?? '';

/**
 * Git hooks that run the guard, installed only when a person asks.
 *
 * `init` and `sync` never write them: a hook lives in one checkout, outside
 * what Git shares, and a project may already use the hooks directory for a
 * tool of its own. A hook file this program did not write is never touched.
 */
export async function run(args: Args): Promise<number> {
  const { root } = loadConfig();
  const dir = hooksDir(root);
  if (dir === null) throw new CliError('This is not a Git checkout, so there is nowhere to put a hook.');
  const action = args.positional[0] ?? 'status';

  if (action === 'install') {
    const includeWorktree = flagBool(args, 'worktree');
    const targets = includeWorktree
      ? [...HOOKS, { name: WORKTREE_HOOK.name, runs: WORKTREE_HOOK.runs, stops: '' }]
      : HOOKS;
    let foreign = 0;
    for (const hook of targets) {
      const file = join(dir, hook.name);
      if (hookState(dir, hook.name) === 'foreign') {
        foreign++;
        warn(`${hook.name} already exists and was not written by collab-swarm, so it was left alone.`);
        out(`    ${style.dim(`To run the command from it, add this line to ${file}:`)}`);
        out(`    ${hook.runs} || exit 1`);
        continue;
      }
      writeText(file, template(hook.name));
      chmodSync(file, 0o755);
      ok(hook.name === WORKTREE_HOOK.name ? `${hook.name} now ${WORKTREE_HOOK.summary}` : `${hook.name} now stops ${hook.stops}`);
    }
    out();
    info(`Hooks live in this checkout only: ${dir}. Each person who clones the repository runs \`${INVOCATION} hooks install\` once.`);
    return foreign === targets.length ? 1 : 0;
  }

  if (action === 'remove') {
    for (const hook of [...HOOKS, WORKTREE_HOOK]) {
      const state = hookState(dir, hook.name);
      if (state === 'installed') {
        remove(join(dir, hook.name));
        ok(`Removed ${hook.name}`);
      } else if (state === 'foreign') {
        info(`${hook.name} was not written by collab-swarm, so it was left alone.`);
      }
    }
    return 0;
  }

  if (action !== 'status') {
    throw new CliError(`Unknown action "${action}".`, 64, `${INVOCATION} hooks [install|remove|status]`);
  }
  out('');
  out(style.bold(`Git hooks · ${dir}`));
  for (const hook of HOOKS) {
    const state = hookState(dir, hook.name);
    const mark = state === 'installed' ? style.green('✓') : state === 'foreign' ? style.yellow('!') : style.dim('·');
    const words = state === 'installed' ? `runs \`${hook.runs}\`` : state === 'foreign' ? 'belongs to another tool' : 'not installed';
    out(`  ${mark} ${style.bold(hook.name)} ${words}`);
  }
  const worktreeState = hookState(dir, WORKTREE_HOOK.name);
  if (worktreeState !== 'missing') {
    const mark = worktreeState === 'installed' ? style.green('✓') : style.yellow('!');
    const words = worktreeState === 'installed' ? `runs \`${WORKTREE_HOOK.runs}\` on new worktrees` : 'belongs to another tool';
    out(`  ${mark} ${style.bold(WORKTREE_HOOK.name)} ${words}`);
  }
  out('');
  if (HOOKS.some((hook) => hookState(dir, hook.name) !== 'installed')) {
    out(style.dim(`Install them in this checkout: ${INVOCATION} hooks install`));
  }
  if (worktreeState === 'missing') {
    out(style.dim(`Optional worktree setup hook: ${INVOCATION} hooks install --worktree`));
  }
  if (HOOKS.some((hook) => hookState(dir, hook.name) !== 'installed') || worktreeState === 'missing') {
    out('');
  }
  if (!exists(join(assetsDir, 'hooks', 'pre-commit'))) warn('The hook templates are missing from this installation.');
  return 0;
}
