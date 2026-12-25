import { chmodSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { flagBool, type Args } from '../cli.js';
import { loadConfig, type Config } from '../config.js';
import { Git } from '../core/git.js';
import { Repository } from '../core/repositories.js';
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

export const CODE_GRAPH_HOOKS: { name: string; templateName: string; runs: string; summary: string }[] = [
  {
    name: 'post-commit',
    templateName: 'post-commit',
    runs: 'graphify update .',
    summary: 'refreshes the local Graphify code graph after each commit',
  },
  {
    name: 'post-checkout',
    templateName: 'post-checkout-graph',
    runs: 'graphify update .',
    summary: 'refreshes the local Graphify code graph after branch switches',
  },
];

export type HookState = 'installed' | 'missing' | 'foreign';

interface InstallTarget {
  name: string;
  templateName: string;
  manualLine: string;
  installedMessage: string;
}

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

const hasGraphifyRefresh = (dir: string, name: string): boolean => {
  const text = readTextOrNull(join(dir, name));
  return text !== null && text.includes(HOOK_MARKER) && text.includes('graphify update');
};

const template = (name: string) => readTextOrNull(join(assetsDir, 'hooks', name)) ?? '';

/**
 * Lists any Graphify auto-refresh hooks (`post-commit`, `post-checkout`) that
 * are not yet installed for this repository or its checked-out hub code
 * repositories when `codeGraph: graphify` is enabled.
 */
export function missingCodeGraphHooks(root: string, config: Config): string[] {
  if (config.codeGraph !== 'graphify') return [];
  const hubRepos = Object.values(config.repositories);
  const missing: string[] = [];

  if (hubRepos.length === 0) {
    const dir = hooksDir(root);
    if (dir === null) return [];
    for (const hook of CODE_GRAPH_HOOKS) {
      if (!hasGraphifyRefresh(dir, hook.name)) missing.push(hook.name);
    }
    return missing;
  }

  for (const repo of hubRepos) {
    const handle = new Repository(root, repo);
    if (!handle.checkedOut) continue;
    const dir = hooksDir(handle.dir);
    if (dir === null) continue;
    for (const hook of CODE_GRAPH_HOOKS) {
      if (!hasGraphifyRefresh(dir, hook.name)) missing.push(`${repo.name}/${hook.name}`);
    }
  }
  return missing;
}

/**
 * Whether the hub root already has at least one collab-swarm hook installed.
 *
 * Used by `pull` so newly initialized hub submodules (such as inside a linked
 * Git worktree, where Git gives each submodule its own hooks directory under
 * `.git/worktrees/<name>/modules/<path>/hooks`) automatically receive the
 * Graphify refresh hooks only after the user has opted into hooks.
 */
function hasInstalledHubHook(rootDir: string): boolean {
  return [...HOOKS.map((hook) => hook.name), WORKTREE_HOOK.name].some(
    (name) => hookState(rootDir, name) === 'installed',
  );
}

/**
 * Installs missing Graphify `post-commit` and `post-checkout` refresh hooks
 * into checked-out hub code repositories when `codeGraph: graphify` is enabled
 * and the hub root already has collab-swarm hooks installed.
 *
 * Never overwrites foreign hooks, never installs hooks unless the user has
 * opted in via `hooks install`, and never throws so `pull` stays non-blocking.
 */
export function ensureHubCodeGraphHooks(root: string, config: Config): string[] {
  if (config.codeGraph !== 'graphify') return [];
  const hubRepos = Object.values(config.repositories);
  if (hubRepos.length === 0) return [];

  const rootHooksDir = hooksDir(root);
  if (rootHooksDir === null || !hasInstalledHubHook(rootHooksDir)) return [];

  const installed: string[] = [];
  for (const repo of hubRepos) {
    const handle = new Repository(root, repo);
    if (!handle.checkedOut) continue;
    const repoHooksDir = hooksDir(handle.dir);
    if (repoHooksDir === null) continue;

    for (const hook of CODE_GRAPH_HOOKS) {
      if (hookState(repoHooksDir, hook.name) !== 'missing') continue;
      const body = template(hook.templateName);
      if (body === '') continue;
      try {
        const file = join(repoHooksDir, hook.name);
        writeText(file, body);
        chmodSync(file, 0o755);
        installed.push(`${repo.name}/${hook.name}`);
      } catch {
        // Non-blocking: leave pull green if a submodule hooks directory is read-only.
      }
    }
  }
  return installed;
}

function installInto(dir: string, targets: InstallTarget[], labelPrefix = ''): { installed: number; foreign: number } {
  let installed = 0;
  let foreign = 0;
  for (const hook of targets) {
    const file = join(dir, hook.name);
    if (hookState(dir, hook.name) === 'foreign') {
      foreign++;
      warn(`${labelPrefix}${hook.name} already exists and was not written by collab-swarm, so it was left alone.`);
      out(`    ${style.dim(`To run the command from it, add this line to ${file}:`)}`);
      out(`    ${hook.manualLine}`);
      continue;
    }
    writeText(file, template(hook.templateName));
    chmodSync(file, 0o755);
    installed++;
    ok(`${labelPrefix}${hook.name} ${hook.installedMessage}`);
  }
  return { installed, foreign };
}

function removeFrom(dir: string, names: string[], labelPrefix = ''): void {
  for (const name of names) {
    const state = hookState(dir, name);
    if (state === 'installed') {
      remove(join(dir, name));
      ok(`Removed ${labelPrefix}${name}`);
    } else if (state === 'foreign') {
      info(`${labelPrefix}${name} was not written by collab-swarm, so it was left alone.`);
    }
  }
}

function postCheckoutDescription(dir: string): string {
  const text = readTextOrNull(join(dir, 'post-checkout')) ?? '';
  const hasWorktree = text.includes('collab-swarm pull --fresh');
  const hasGraph = text.includes('graphify update');
  if (hasWorktree && hasGraph) {
    return `runs \`${WORKTREE_HOOK.runs}\` on new worktrees and refreshes Graphify on branch switches`;
  }
  if (hasWorktree) return `runs \`${WORKTREE_HOOK.runs}\` on new worktrees`;
  if (hasGraph) return 'refreshes the local Graphify code graph on branch switches';
  return `runs \`${WORKTREE_HOOK.runs}\` on new worktrees`;
}

/**
 * Git hooks that run the guard (and local Graphify code-graph refreshes when
 * `codeGraph: graphify` is configured), installed only when a person asks.
 *
 * `init` and `sync` never write them: a hook lives in one checkout, outside
 * what Git shares, and a project may already use the hooks directory for a
 * tool of its own. A hook file this program did not write is never touched.
 */
export async function run(args: Args): Promise<number> {
  const { config, root } = loadConfig();
  const dir = hooksDir(root);
  if (dir === null) throw new CliError('This is not a Git checkout, so there is nowhere to put a hook.');
  const action = args.positional[0] ?? 'status';
  const hubRepos = Object.values(config.repositories);
  const isHub = hubRepos.length > 0;
  const graphEnabled = config.codeGraph === 'graphify';

  if (action === 'install') {
    const includeWorktree = flagBool(args, 'worktree');
    const rootTargets: InstallTarget[] = HOOKS.map((hook) => ({
      name: hook.name,
      templateName: hook.name,
      manualLine: `${hook.runs} || exit 1`,
      installedMessage: `now stops ${hook.stops}`,
    }));

    if (!isHub && graphEnabled) {
      rootTargets.push({
        name: 'post-commit',
        templateName: 'post-commit',
        manualLine: 'graphify update . || true',
        installedMessage: 'now refreshes the local Graphify code graph after each commit',
      });
      rootTargets.push(
        includeWorktree
          ? {
              name: 'post-checkout',
              templateName: 'post-checkout-worktree-graph',
              manualLine: `${WORKTREE_HOOK.runs} || exit 1`,
              installedMessage: 'now initializes submodules, syncs new worktrees, and refreshes the local Graphify code graph',
            }
          : {
              name: 'post-checkout',
              templateName: 'post-checkout-graph',
              manualLine: 'graphify update . || true',
              installedMessage: 'now refreshes the local Graphify code graph after branch switches',
            },
      );
    } else if (includeWorktree) {
      rootTargets.push({
        name: WORKTREE_HOOK.name,
        templateName: WORKTREE_HOOK.name,
        manualLine: `${WORKTREE_HOOK.runs} || exit 1`,
        installedMessage: `now ${WORKTREE_HOOK.summary}`,
      });
    }

    let totalTargets = rootTargets.length;
    let totalForeign = installInto(dir, rootTargets).foreign;

    if (isHub && graphEnabled) {
      const repoTargets: InstallTarget[] = CODE_GRAPH_HOOKS.map((hook) => ({
        name: hook.name,
        templateName: hook.templateName,
        manualLine: `${hook.runs} || true`,
        installedMessage: `now ${hook.summary}`,
      }));
      for (const repo of hubRepos) {
        const handle = new Repository(root, repo);
        if (!handle.checkedOut) {
          info(`${repo.name} (${repo.path}) is not checked out; run \`${INVOCATION} hooks install\` again after checking it out.`);
          continue;
        }
        const repoHooksDir = hooksDir(handle.dir);
        if (repoHooksDir === null) continue;
        totalTargets += repoTargets.length;
        totalForeign += installInto(repoHooksDir, repoTargets, `${repo.name}: `).foreign;
      }
    }

    out();
    info(`Hooks live in this checkout only: ${dir}. Each person who clones the repository runs \`${INVOCATION} hooks install\` once.`);
    return totalForeign === totalTargets ? 1 : 0;
  }

  if (action === 'remove') {
    removeFrom(dir, [...HOOKS.map((hook) => hook.name), 'post-commit', WORKTREE_HOOK.name]);
    if (isHub) {
      for (const repo of hubRepos) {
        const handle = new Repository(root, repo);
        if (!handle.checkedOut) continue;
        const repoHooksDir = hooksDir(handle.dir);
        if (repoHooksDir !== null) {
          removeFrom(repoHooksDir, CODE_GRAPH_HOOKS.map((hook) => hook.name), `${repo.name}: `);
        }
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

  const postCommitState = hookState(dir, 'post-commit');
  if ((!isHub && graphEnabled) || postCommitState !== 'missing') {
    const mark = postCommitState === 'installed' ? style.green('✓') : postCommitState === 'foreign' ? style.yellow('!') : style.dim('·');
    const words =
      postCommitState === 'installed'
        ? 'refreshes the local Graphify code graph after each commit'
        : postCommitState === 'foreign'
          ? 'belongs to another tool'
          : 'not installed';
    out(`  ${mark} ${style.bold('post-commit')} ${words}`);
  }

  const postCheckoutState = hookState(dir, WORKTREE_HOOK.name);
  if ((!isHub && graphEnabled) || postCheckoutState !== 'missing') {
    const mark = postCheckoutState === 'installed' ? style.green('✓') : postCheckoutState === 'foreign' ? style.yellow('!') : style.dim('·');
    const words =
      postCheckoutState === 'installed'
        ? postCheckoutDescription(dir)
        : postCheckoutState === 'foreign'
          ? 'belongs to another tool'
          : 'not installed';
    out(`  ${mark} ${style.bold(WORKTREE_HOOK.name)} ${words}`);
  }

  if (isHub && graphEnabled) {
    for (const repo of hubRepos) {
      const handle = new Repository(root, repo);
      if (!handle.checkedOut) {
        out(`  ${style.dim('·')} ${style.bold(repo.name)} not checked out`);
        continue;
      }
      const repoHooksDir = hooksDir(handle.dir);
      if (repoHooksDir === null) continue;
      for (const hook of CODE_GRAPH_HOOKS) {
        const state = hookState(repoHooksDir, hook.name);
        const mark = state === 'installed' ? style.green('✓') : state === 'foreign' ? style.yellow('!') : style.dim('·');
        const words = state === 'installed' ? hook.summary : state === 'foreign' ? 'belongs to another tool' : 'not installed';
        out(`  ${mark} ${style.bold(`${repo.name}/${hook.name}`)} ${words}`);
      }
    }
  }

  out('');
  const missingGuard = HOOKS.some((hook) => hookState(dir, hook.name) !== 'installed');
  const missingGraph = missingCodeGraphHooks(root, config).length > 0;
  if (missingGuard || missingGraph) {
    out(style.dim(`Install them in this checkout: ${INVOCATION} hooks install`));
  }
  const hasWorktreeHook = postCheckoutState === 'installed' && (readTextOrNull(join(dir, WORKTREE_HOOK.name)) ?? '').includes('collab-swarm pull --fresh');
  if (!hasWorktreeHook) {
    out(style.dim(`Optional worktree setup hook: ${INVOCATION} hooks install --worktree`));
  }
  if (missingGuard || missingGraph || !hasWorktreeHook) {
    out('');
  }
  if (!exists(join(assetsDir, 'hooks', 'pre-commit'))) warn('The hook templates are missing from this installation.');
  return 0;
}
