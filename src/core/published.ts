/**
 * Whether the workflow's own files would be published with the project's package.
 *
 * `sync` writes skills, rules and guides into the repository, and they are
 * committed so every teammate and agent shares them. A package tool that
 * publishes whatever the repository holds then ships them to every user of the
 * product: a package of eleven files becomes one of a hundred and fifty.
 * Nothing in a normal day shows this, so it is looked for here.
 *
 * Only npm is asked, because npm can say what it would publish without
 * publishing. Its answer is the truth about a `files` list, an `.npmignore`
 * and every rule between them, so nothing is worked out by hand.
 */

import { spawnSync } from 'node:child_process';
import { join, posix } from 'node:path';
import { CONFIG_FILE, type Config } from '../config.js';
import { installedFiles } from '../sync.js';
import { exists, readTextOrNull } from '../util/fs.js';

export type PublishedState =
  /** The package cannot be published: nothing to look at. */
  | 'private'
  /** None of the workflow's files would be published. */
  | 'clean'
  /** Some would. */
  | 'leaking'
  /** npm could not say. Never read this as clean. */
  | 'unknown';

export interface PublishedPackage {
  /** Where the package is, relative to the repository root: `.` or `apps/api`. */
  directory: string;
  /** The name in its `package.json`. */
  name: string;
  state: PublishedState;
  /** The workflow's files that would be published, relative to the package. */
  files: string[];
  /** Every file the package would hold. */
  total: number;
  /** Why npm could not say, when it could not. */
  reason: string;
}

/** What is asked of npm. `--ignore-scripts` keeps a `prepack` or `prepare` script from running a build. */
export const NPM_LIST_COMMAND = 'npm pack --dry-run --json --ignore-scripts';

interface PackageJson {
  name?: unknown;
  version?: unknown;
  private?: unknown;
}

const readPackage = (directory: string): PackageJson | null => {
  const text = readTextOrNull(join(directory, 'package.json'));
  if (text === null) return null;
  try {
    const parsed = JSON.parse(text) as unknown;
    return parsed !== null && typeof parsed === 'object' ? (parsed as PackageJson) : null;
  } catch {
    return null;
  }
};

/** The files npm would put in the package, or the reason it could not say. */
function npmFiles(directory: string): { files: string[] } | { reason: string } {
  const result = spawnSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], {
    cwd: directory,
    encoding: 'utf8',
    timeout: 60_000,
    shell: process.platform === 'win32',
    env: { ...process.env, NO_COLOR: '1', npm_config_loglevel: 'error' },
  });
  if (result.error) {
    const code = (result.error as NodeJS.ErrnoException).code;
    return { reason: code === 'ENOENT' ? 'npm was not found' : code === 'ETIMEDOUT' ? 'npm did not answer in 60 seconds' : result.error.message };
  }
  if (result.status !== 0) {
    const line = `${result.stderr ?? ''}`.split('\n').map((text) => text.trim()).find((text) => text !== '');
    return { reason: `npm ended with exit code ${result.status}${line ? `: ${line}` : ''}` };
  }
  try {
    const parsed = JSON.parse(result.stdout) as unknown;
    const first = Array.isArray(parsed) ? (parsed[0] as { files?: unknown }) : null;
    if (!first || !Array.isArray(first.files)) return { reason: 'npm gave no list of files' };
    return {
      files: first.files
        .map((file) => (file !== null && typeof file === 'object' ? (file as { path?: unknown }).path : null))
        .filter((path): path is string => typeof path === 'string')
        .map((path) => path.replace(/\\/g, '/')),
    };
  } catch {
    return { reason: 'npm gave an answer that is not JSON' };
  }
}

/**
 * Every package in the repository that could be published, with the workflow's
 * files it would carry. The root is looked at, and each code repository a hub
 * coordinates. A directory without a `package.json` is not a package and is
 * left out.
 */
export function publishedPackages(root: string, config: Config): PublishedPackage[] {
  const installed = new Set(installedFiles(root));
  const plans = config.plans.replace(/\/+$/, '');
  /** A path relative to the repository root that the workflow wrote or owns. */
  const isWorkflowFile = (path: string) =>
    installed.has(path) || path === CONFIG_FILE || path.startsWith('.collab-swarm/') || (plans !== '' && path.startsWith(`${plans}/`));

  const directories = ['.', ...Object.values(config.repositories).map((repository) => repository.path)].filter(
    (directory, index, all) => all.indexOf(directory) === index,
  );

  const packages: PublishedPackage[] = [];
  for (const directory of directories) {
    const absolute = join(root, directory);
    if (!exists(join(absolute, 'package.json'))) continue;
    const manifest = readPackage(absolute);
    const name = typeof manifest?.name === 'string' && manifest.name !== '' ? manifest.name : directory;
    const base: PublishedPackage = { directory, name, state: 'unknown', files: [], total: 0, reason: '' };

    if (manifest === null) {
      packages.push({ ...base, reason: 'its package.json could not be read' });
      continue;
    }
    // npm refuses to publish these, so nothing can leave the repository through them.
    if (manifest.private === true || typeof manifest.name !== 'string' || typeof manifest.version !== 'string') {
      packages.push({ ...base, state: 'private' });
      continue;
    }

    const answer = npmFiles(absolute);
    if ('reason' in answer) {
      packages.push({ ...base, reason: answer.reason });
      continue;
    }
    const files = answer.files.filter((path) => isWorkflowFile(posix.normalize(directory === '.' ? path : posix.join(directory.replace(/\\/g, '/'), path))));
    packages.push({ ...base, state: files.length > 0 ? 'leaking' : 'clean', files, total: answer.files.length });
  }
  return packages;
}

/** The files grouped by where they are: `.claude/ (73 files)`, `CLAUDE.md`. */
export function groupPublished(files: string[]): string[] {
  const groups = new Map<string, number>();
  for (const file of files) {
    const slash = file.indexOf('/');
    const key = slash < 0 ? file : `${file.slice(0, slash)}/`;
    groups.set(key, (groups.get(key) ?? 0) + 1);
  }
  return [...groups.entries()]
    .sort(([a, countA], [b, countB]) => countB - countA || a.localeCompare(b))
    .map(([key, count]) => (key.endsWith('/') ? `${key} (${count} file${count === 1 ? '' : 's'})` : key));
}

/** What to do about it, in one line a person can act on. */
export const PUBLISHED_FIX =
  'Name what the package needs in a `files` list in package.json, or list these paths in `.npmignore`. Then look again: npm pack --dry-run';

/** The same finding as the summary of a line that already names the package. */
export function summarizePublished(pack: PublishedPackage): string {
  if (pack.state === 'leaking') {
    return `${pack.files.length} of the workflow's files would go into \`${pack.name}\`, among its ${pack.total} files`;
  }
  if (pack.state === 'clean') return `\`${pack.name}\` would be published without the workflow's files`;
  if (pack.state === 'private') return `\`${pack.name}\` is private and is not published`;
  return `could not be looked at: ${pack.reason}`;
}

/** One line that says what was found, for a report. */
export function describePublished(pack: PublishedPackage): string {
  const where = pack.directory === '.' ? `The package \`${pack.name}\`` : `The package \`${pack.name}\` in ${pack.directory}`;
  if (pack.state === 'leaking') {
    return `${where} would be published with ${pack.files.length} of the workflow's files among its ${pack.total}`;
  }
  if (pack.state === 'clean') return `${where} would be published without the workflow's files`;
  if (pack.state === 'private') return `${where} is private and is not published`;
  return `${where} could not be looked at: ${pack.reason}`;
}
