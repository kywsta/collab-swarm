/**
 * Local code graph (Graphify) readiness and Git hygiene inspection.
 *
 * Graphify stays optional globally so Node-only continuous integration (CI)
 * pipelines and pre-code repositories never break. Projects that want local
 * readiness reminders set `codeGraph: graphify` in `collab-swarm.yml`.
 * Even when unset, an unignored or Git-tracked `graphify-out/` folder is
 * flagged so generated graph files do not dirty working trees or bloat Git.
 */

import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import type { Config } from '../config.js';
import { exists } from '../util/fs.js';
import { Git } from './git.js';
import { Repository } from './repositories.js';

export const GRAPHIFY_DIR = 'graphify-out';
export const GRAPHIFY_GRAPH_PATH = 'graphify-out/graph.json';

export type CodeGraphRepoState = 'ready' | 'missing' | 'unignored' | 'tracked' | 'not-checked-out';

export interface CodeGraphRepositoryStatus {
  /** Repository name (`root` for this checkout, or the hub's repository key). */
  name: string;
  /** Path relative to the root checkout (`.` for this checkout). */
  path: string;
  /** Whether this repository expects a graph when `codeGraph: graphify` is set. */
  expected: boolean;
  /** Whether `graphify-out/` exists in this directory. */
  hasDir: boolean;
  /** Whether `graphify-out/graph.json` exists in this directory. */
  hasGraph: boolean;
  /** Whether Git ignores `graphify-out/`, or null when not a Git repository. */
  ignored: boolean | null;
  /** Whether any file under `graphify-out/` is tracked in Git. */
  tracked: boolean;
  state: CodeGraphRepoState;
}

export interface CodeGraphInspection {
  configured: boolean;
  cliAvailable: boolean;
  repositories: CodeGraphRepositoryStatus[];
  /** True when `codeGraph` is configured or any repository has a `graphify-out/` directory. */
  relevant: boolean;
  /** Repositories with hygiene or readiness issues that need attention. */
  issues: CodeGraphRepositoryStatus[];
}

export interface InspectCodeGraphOptions {
  /** Override CLI detection in tests without spawning `graphify`. */
  cliAvailable?: boolean;
}

/** Checks whether the `graphify` CLI is available on `PATH`. */
export function isGraphifyCliAvailable(): boolean {
  const result = spawnSync('graphify', ['--version'], {
    encoding: 'utf8',
    timeout: 5_000,
    shell: process.platform === 'win32',
  });
  if (result.error) {
    return (result.error as NodeJS.ErrnoException).code !== 'ENOENT';
  }
  return true;
}

function inspectDirectory(
  absolute: string,
  name: string,
  path: string,
  expected: boolean,
): CodeGraphRepositoryStatus {
  const hasDir = exists(join(absolute, GRAPHIFY_DIR));
  const hasGraph = exists(join(absolute, GRAPHIFY_GRAPH_PATH));
  const git = new Git(absolute);
  const tracked = git.available ? git.text(['ls-files', '--', GRAPHIFY_DIR]).trim() !== '' : false;
  // Pass a trailing slash so directory-only `.gitignore` rules (`graphify-out/`)
  // still match before the folder has been created on disk.
  const ignored = git.available ? git.run(['check-ignore', '-q', `${GRAPHIFY_DIR}/`]).ok : null;

  let state: CodeGraphRepoState;
  if (tracked) {
    state = 'tracked';
  } else if (hasDir && ignored === false) {
    state = 'unignored';
  } else if (hasGraph) {
    state = 'ready';
  } else {
    state = 'missing';
  }

  return { name, path, expected, hasDir, hasGraph, ignored, tracked, state };
}

/**
 * Inspects local Graphify availability, generated graphs, and `.gitignore`
 * hygiene for a single repository or every code repository in a hub.
 */
export function inspectCodeGraph(
  root: string,
  config: Config,
  options: InspectCodeGraphOptions = {},
): CodeGraphInspection {
  const configured = config.codeGraph === 'graphify';
  const hubRepos = Object.values(config.repositories);
  const repositories: CodeGraphRepositoryStatus[] = [];

  if (hubRepos.length === 0) {
    repositories.push(inspectDirectory(root, 'root', '.', configured));
  } else {
    // In a hub, each code repository owns its own code graph; also inspect
    // the hub root if a `graphify-out/` folder happens to sit there.
    const rootStatus = inspectDirectory(root, 'hub', '.', false);
    if (rootStatus.hasDir || rootStatus.tracked) {
      repositories.push(rootStatus);
    }
    for (const repo of hubRepos) {
      const handle = new Repository(root, repo);
      if (!handle.checkedOut) {
        repositories.push({
          name: repo.name,
          path: repo.path,
          expected: configured,
          hasDir: false,
          hasGraph: false,
          ignored: null,
          tracked: false,
          state: 'not-checked-out',
        });
        continue;
      }
      repositories.push(inspectDirectory(handle.dir, repo.name, repo.path, configured));
    }
  }

  const relevant = configured || repositories.some((repo) => repo.hasDir || repo.tracked);
  const cliAvailable =
    options.cliAvailable !== undefined ? options.cliAvailable : relevant ? isGraphifyCliAvailable() : false;

  const issues = repositories.filter((repo) => {
    if (repo.state === 'tracked' || repo.state === 'unignored') return true;
    if (configured && repo.expected && repo.state === 'missing') return true;
    return false;
  });

  return { configured, cliAvailable, repositories, relevant, issues };
}

export type CodeGraphRefreshState = 'built' | 'updated' | 'skipped' | 'failed';

export interface CodeGraphRefreshOutcome {
  /** The code repository name, or null for the root repository. */
  repository: string | null;
  path: string;
  state: CodeGraphRefreshState;
  detail: string;
}

export type GraphifyRunner = (cwd: string, args: string[]) => { ok: boolean; stderr: string };

export interface RefreshCodeGraphOptions extends InspectCodeGraphOptions {
  /** Override Graphify execution in tests without spawning the real CLI. */
  runGraphify?: GraphifyRunner;
}

function defaultGraphifyRunner(cwd: string, args: string[]): { ok: boolean; stderr: string } {
  const result = spawnSync('graphify', args, {
    cwd,
    encoding: 'utf8',
    timeout: 120_000,
    shell: process.platform === 'win32',
  });
  if (result.error) {
    return { ok: false, stderr: result.error.message };
  }
  return {
    ok: result.status === 0,
    stderr: (result.stderr || result.stdout || '').trim(),
  };
}

/**
 * Builds or incrementally refreshes local Graphify code maps using tree-sitter
 * only (0 AI tokens) when `codeGraph: graphify` is configured.
 *
 * Skips silently when `codeGraph` is unset, skips safely when `graphify` is not
 * installed or `graphify-out/` is not ignored by Git, and never throws on a
 * failed refresh so Git pulls and worktree setup stay non-blocking.
 */
export function refreshCodeGraph(
  root: string,
  config: Config,
  options: RefreshCodeGraphOptions = {},
): CodeGraphRefreshOutcome[] {
  if (config.codeGraph !== 'graphify') return [];

  const inspection = inspectCodeGraph(root, config, { cliAvailable: options.cliAvailable });
  if (!inspection.cliAvailable) {
    return [
      {
        repository: null,
        path: '.',
        state: 'skipped',
        detail: '`graphify` CLI is not installed on PATH; skipped',
      },
    ];
  }

  const runner = options.runGraphify ?? defaultGraphifyRunner;
  const outcomes: CodeGraphRefreshOutcome[] = [];

  for (const repo of inspection.repositories) {
    if (!repo.expected) continue;
    const repository = repo.name === 'root' ? null : repo.name;

    if (repo.state === 'not-checked-out') {
      outcomes.push({
        repository,
        path: repo.path,
        state: 'skipped',
        detail: 'not checked out',
      });
      continue;
    }
    if (repo.tracked) {
      outcomes.push({
        repository,
        path: repo.path,
        state: 'skipped',
        detail: `\`${GRAPHIFY_DIR}/\` is tracked in Git; skipped`,
      });
      continue;
    }
    if (repo.ignored === false) {
      outcomes.push({
        repository,
        path: repo.path,
        state: 'skipped',
        detail: `\`${GRAPHIFY_DIR}/\` is not in .gitignore; skipped so the working tree stays clean`,
      });
      continue;
    }

    const absDir = repo.path === '.' ? root : join(root, repo.path);
    const args = repo.hasGraph ? ['update', '.'] : ['extract', '.', '--code-only'];
    const result = runner(absDir, args);
    if (result.ok) {
      outcomes.push({
        repository,
        path: repo.path,
        state: repo.hasGraph ? 'updated' : 'built',
        detail: repo.hasGraph ? 'updated local Graphify map' : 'built local Graphify map (code-only)',
      });
    } else {
      const firstLine = result.stderr.split('\n').find((line) => line.trim() !== '')?.trim() ?? 'unknown error';
      outcomes.push({
        repository,
        path: repo.path,
        state: 'failed',
        detail: `\`graphify ${args.join(' ')}\` failed: ${firstLine}`,
      });
    }
  }

  return outcomes;
}
