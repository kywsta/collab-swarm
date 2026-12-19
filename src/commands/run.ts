import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { flagBool, flagString, type Args } from '../cli.js';
import { CONFIG_FILE, loadConfig, type Config } from '../config.js';
import {
  exitCode,
  fingerprint,
  nextStep,
  readDeliveryState,
  type DeliveryState,
  type Next,
  type PullRequest,
  type PullRequestReview,
  type ReleaseState,
  type RepositoryDeliveryStatus,
  type RepositoryRelease,
  type ReviewComment,
  type Step,
} from '../core/delivery.js';
import { Git } from '../core/git.js';
import { planFile, readPlan, stamp, writePlan, type Plan } from '../core/plan.js';
import { Repository } from '../core/repositories.js';
import { readReviews } from '../core/reviews.js';
import { Findings, validatePlan } from '../core/validate.js';
import { loadWorkspace } from '../workspace.js';
import { CliError, fail, heading, info, ok, out, style, warn } from '../util/log.js';
import { INVOCATION } from '../util/program.js';
import { loadRegister } from './board.js';

/** How many steps one invocation may take before it stops and says so. */
const DEFAULT_STEPS = 20;

/**
 * Why a feature must wait for a person before anything is built.
 *
 * A claimed row no longer shows on the board as blocked, so the register is
 * asked directly: a gate that reopened or a question that lost its working
 * assumption stops the loop the same day.
 */
export function deliveryBlockers(root: string, config: Config, slug: string): string[] {
  const blockers: string[] = [];
  let sources = '';
  try {
    const { register } = loadRegister(root, config, { workingTree: true });
    const row = register.row(slug);
    if (row) {
      sources = row.sources;
      for (const id of row.gates) {
        if (register.gateBlocks(id)) blockers.push(`${register.describeGate(id)} is open`);
      }
      for (const id of row.decisions) {
        if (register.decisionBlocks(id)) blockers.push(`${register.describeDecision(id)} has neither an answer nor a working assumption`);
      }
    }
  } catch {
    // No backlog to read: the plan's own files still say what comes next.
  }
  // A document the row is planned from, with a finding that blocks its approval.
  for (const record of readReviews(root)) {
    for (const finding of record.findings) {
      if (!finding.blocking) continue;
      const cited = finding.files.find((file) => sources.includes(file) || sources.includes(file.slice(file.lastIndexOf('/') + 1)));
      if (cited) blockers.push(`${finding.id} of the ${record.scope} document review blocks approval of ${cited}: ${finding.sentence}`);
    }
  }
  return blockers;
}

const FAILED = new Set(['FAILURE', 'ERROR', 'TIMED_OUT', 'CANCELLED', 'ACTION_REQUIRED', 'STARTUP_FAILURE']);
const RUNNING = new Set(['PENDING', 'QUEUED', 'IN_PROGRESS', 'EXPECTED', 'WAITING', 'REQUESTED']);

/** What `gh pr view --json url,state,mergeable,statusCheckRollup` printed, as the loop reads it. */
export function parsePullRequest(json: string): PullRequest | null {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (typeof data.url !== 'string') return null;
  const rollup = Array.isArray(data.statusCheckRollup) ? (data.statusCheckRollup as Record<string, unknown>[]) : [];
  const word = (value: unknown) => (typeof value === 'string' ? value.toUpperCase() : '');
  const failing = rollup.filter((check) => FAILED.has(word(check.conclusion)) || FAILED.has(word(check.state)));
  // A check with no result yet is still running, whatever it calls that.
  const running = rollup.filter(
    (check) => !word(check.conclusion) && (RUNNING.has(word(check.status)) || RUNNING.has(word(check.state))),
  );
  const state = word(data.state);
  const mergeable = word(data.mergeable);
  return {
    url: data.url,
    state: state === 'MERGED' ? 'merged' : state === 'CLOSED' ? 'closed' : 'open',
    checks: rollup.length === 0 ? 'none' : failing.length > 0 ? 'failing' : running.length > 0 ? 'pending' : 'passing',
    failing: failing.map((check) => String(check.name ?? check.context ?? 'a check')),
    mergeable: mergeable === 'MERGEABLE' ? 'yes' : mergeable === 'CONFLICTING' ? 'no' : 'unknown',
  };
}

/**
 * Where a complete feature stands on its way to the default branch.
 *
 * The pull request is read with `gh`. Where that cannot answer — no remote, no
 * `gh`, no sign-in, or a hub whose feature is one pull request per repository —
 * the answer is null, and the loop ends at the complete plan as it did before.
 */
/** Asked of the host once the pull request is known: everything reviewers wrote, with who wrote it and when. */
export const REVIEW_QUERY = `query($url: URI!) {
  resource(url: $url) {
    ... on PullRequest {
      author { login }
      reviewDecision
      reviewThreads(first: 100) {
        nodes {
          isResolved
          path
          line
          comments(first: 100) { nodes { author { login __typename } authorAssociation body url createdAt } }
        }
      }
      reviews(last: 100) { nodes { author { login __typename } authorAssociation state body url submittedAt } }
      comments(last: 100) { nodes { author { login __typename } authorAssociation body url createdAt } }
    }
  }
}`;

const TEAM = new Set(['OWNER', 'MEMBER', 'COLLABORATOR']);

/** How every reply an agent posts begins. The person and the agent write under one name; this line tells them apart. */
export const AGENT_LINE = /^\s*Written by an agent for @\S+\./;
/** How an agent says it read a comment and left it for a person. */
export const HANDOVER = /^\s*Written by an agent for @\S+\.\s+Left for @\S+ to answer\b/;

interface Written {
  author: string;
  bot: boolean;
  team: boolean;
  body: string;
  url: string;
  at: string;
}

const written = (node: unknown, time: 'createdAt' | 'submittedAt'): Written => {
  const data = (node ?? {}) as Record<string, unknown>;
  const author = (data.author ?? {}) as Record<string, unknown>;
  const login = typeof author.login === 'string' ? author.login : '';
  return {
    author: login,
    bot: author.__typename === 'Bot' || login.endsWith('[bot]'),
    team: TEAM.has(String(data.authorAssociation ?? '').toUpperCase()),
    body: typeof data.body === 'string' ? data.body : '',
    url: typeof data.url === 'string' ? data.url : '',
    at: typeof data[time] === 'string' ? (data[time] as string) : '',
  };
};

const nodes = (value: unknown): unknown[] => {
  const list = (value as { nodes?: unknown } | null | undefined)?.nodes;
  return Array.isArray(list) ? list : [];
};

/** The first words of a comment on one line: enough for a person to know which one it is. */
const firstWords = (body: string) => {
  const line = body.replace(/\s+/g, ' ').trim();
  return line.length > 160 ? `${line.slice(0, 157)}...` : line;
};

/**
 * What the host answered to `REVIEW_QUERY`, as the loop reads it.
 *
 * A comment on a line waits while someone other than the pull request's author
 * has the last word in its thread. A review with words of its own, and a
 * comment in the conversation, wait until the person has written in the
 * conversation after them, or an agent has answered them by their link. A
 * comment an agent left for a person keeps waiting, for the person. Automated
 * tools are counted and never answered.
 */
export function parsePullRequestReview(json: string): PullRequestReview | null {
  let request: Record<string, unknown> | null;
  try {
    const parsed = JSON.parse(json) as { data?: { resource?: unknown } };
    request = (parsed.data?.resource ?? null) as Record<string, unknown> | null;
  } catch {
    return null;
  }
  if (request === null || typeof request !== 'object' || !('reviewThreads' in request)) return null;

  const ours = String(((request.author ?? {}) as Record<string, unknown>).login ?? '');
  const waiting: (ReviewComment & { at: string })[] = [];
  let answered = 0;
  let automated = 0;
  const wait = (item: Written, place: string, handed = false) =>
    waiting.push({ author: item.author, place, url: item.url, text: firstWords(item.body), team: item.team, handed, at: item.at });

  for (const node of nodes(request.reviewThreads)) {
    const thread = node as Record<string, unknown>;
    if (thread.isResolved === true) continue;
    const comments = nodes(thread.comments).map((comment) => written(comment, 'createdAt'));
    const last = comments[comments.length - 1];
    if (last === undefined) continue;
    const place = `${String(thread.path ?? 'a file')}${typeof thread.line === 'number' ? `:${thread.line}` : ''}`;
    if (last.author !== ours) {
      if (last.bot) automated += 1;
      else wait(last, place);
      continue;
    }
    // The author's side has the last word. When that word is an agent's "left for a person", the comment before it still waits.
    const asked = [...comments].reverse().find((comment) => comment.author !== ours && !comment.bot);
    if (HANDOVER.test(last.body) && asked !== undefined) wait(asked, place, true);
    else answered += 1;
  }

  // In the conversation nothing is threaded. A person's later comment answers everything before it;
  // an agent's answers only the comment whose link it names.
  const conversation = nodes(request.comments).map((comment) => written(comment, 'createdAt'));
  const mine = conversation.filter((comment) => comment.author === ours);
  const consider = (item: Written, place: string) => {
    if (item.bot) {
      automated += 1;
      return;
    }
    const later = mine.filter((comment) => comment.at > item.at);
    if (later.some((comment) => !AGENT_LINE.test(comment.body))) return;
    const naming = later.filter((comment) => item.url !== '' && comment.body.includes(item.url));
    if (naming.some((comment) => !HANDOVER.test(comment.body))) return;
    wait(item, place, naming.length > 0);
  };
  for (const comment of conversation) {
    if (comment.author !== ours) consider(comment, 'the conversation');
  }
  for (const node of nodes(request.reviews)) {
    const review = written(node, 'submittedAt');
    const state = String((node as Record<string, unknown>).state ?? '').toUpperCase();
    if (review.author === ours || review.body.trim() === '') continue;
    if (state !== 'CHANGES_REQUESTED' && state !== 'COMMENTED') continue;
    consider(review, 'the review');
  }

  const decision = String(request.reviewDecision ?? '').toUpperCase();
  return {
    decision: decision === 'APPROVED' ? 'approved' : decision === 'CHANGES_REQUESTED' ? 'changes-requested' : decision === 'REVIEW_REQUIRED' ? 'review-required' : 'none',
    waiting: waiting.sort((a, b) => a.at.localeCompare(b.at)).map(({ at: _at, ...comment }) => comment),
    answered,
    automated,
  };
}

interface PullRequestLookup {
  pullRequest: PullRequest | 'none' | null;
  /** True when `gh` itself is missing or not authenticated, so no repository can be queried. */
  fatal: boolean;
  detail?: string;
}

const AUTH_ERROR = /not logged into|gh auth login|authentication|bad credentials|unauthorized/i;

function inspectPullRequest(cwd: string, branch: string): PullRequestLookup {
  const result = spawnSync('gh', ['pr', 'view', branch, '--json', 'url,state,mergeable,statusCheckRollup'], { cwd, encoding: 'utf8' });
  if (result.error) {
    return { pullRequest: null, fatal: true, detail: `gh could not be run: ${result.error.message}` };
  }
  if (result.status !== 0) {
    const stderr = (result.stderr ?? '').trim();
    if (/no pull requests? found/i.test(stderr)) return { pullRequest: 'none', fatal: false };
    if (AUTH_ERROR.test(stderr)) return { pullRequest: null, fatal: true, detail: 'gh is not signed in' };
    return { pullRequest: null, fatal: false, detail: stderr || 'gh pr view failed' };
  }
  const request = parsePullRequest(result.stdout ?? '');
  if (request === null || request.state !== 'open') return { pullRequest: request, fatal: false };
  // What reviewers wrote is a second question to the host. When it cannot be answered, that is said, not guessed.
  const asked = spawnSync('gh', ['api', 'graphql', '-f', `query=${REVIEW_QUERY}`, '-f', `url=${request.url}`], { cwd, encoding: 'utf8' });
  const review = asked.error || asked.status !== 0 ? null : parsePullRequestReview(asked.stdout ?? '');
  return { pullRequest: { ...request, review }, fatal: false };
}

function deriveRepositoryStatus(params: {
  unavailable: boolean;
  pullRequest: PullRequest | 'none' | null;
  onDefaultBranch: boolean;
  gitMerged: boolean;
  unpushed: boolean;
}): RepositoryDeliveryStatus {
  const { unavailable, pullRequest, onDefaultBranch, gitMerged, unpushed } = params;
  if (unavailable) return 'unavailable';
  if (pullRequest !== null && pullRequest !== 'none') {
    if (pullRequest.state === 'merged') return 'merged';
    if (pullRequest.state === 'closed') return 'closed';
    if (pullRequest.checks === 'failing') return 'ci-failed';
    if (pullRequest.mergeable === 'no') return 'conflict';
    const review = pullRequest.review ?? null;
    if (review !== null && review.waiting.length > 0) return 'review-waiting';
    if (pullRequest.checks === 'pending' || pullRequest.mergeable === 'unknown') return 'ci-pending';
    if (review !== null && (review.decision === 'changes-requested' || review.answered > 0 || review.decision === 'review-required')) {
      return 'review-waiting';
    }
    return 'ready-to-merge';
  }
  if (onDefaultBranch || gitMerged) return 'merged';
  if (pullRequest === 'none') return unpushed ? 'unpushed' : 'no-pr';
  return unpushed ? 'unpushed' : 'no-pr';
}

function hasUnpushedCommits(git: Git, remote: string, defaultBranch: string, branch: string): { head: string | null; unpushed: boolean } {
  const localHead = git.maybe(['rev-parse', '--verify', '--quiet', `refs/heads/${branch}^{commit}`])?.trim() ?? null;
  if (localHead === null) {
    const current = git.maybe(['rev-parse', 'HEAD'])?.trim() ?? null;
    return { head: current, unpushed: false };
  }
  const remoteHead = git.maybe(['rev-parse', '--verify', '--quiet', `refs/remotes/${remote}/${branch}^{commit}`])?.trim() ?? null;
  if (remoteHead === null) {
    const aheadDefault = git.maybe(['rev-list', '--count', `${remote}/${defaultBranch}..${localHead}`]);
    return { head: localHead, unpushed: aheadDefault === null ? true : (Number.parseInt(aheadDefault.trim(), 10) || 0) > 0 };
  }
  const aheadRemote = Number.parseInt(git.text(['rev-list', '--count', `${remoteHead}..${localHead}`]).trim(), 10) || 0;
  return { head: localHead, unpushed: aheadRemote > 0 };
}

function readRepositoryRelease(params: {
  root: string;
  name: string;
  path: string;
  isHub: boolean;
  remote: string;
  defaultBranch: string;
  branch: string;
  baseSha: string | null;
  handle: Repository | null;
  skipGh: boolean;
}): { release: RepositoryRelease; fatalGh: boolean } {
  const { root, name, path, isHub, remote, defaultBranch, branch, baseSha, handle, skipGh } = params;
  const dir = isHub ? root : handle?.dir ?? join(root, path);
  const git = isHub ? new Git(root) : handle?.git ?? new Git(dir);

  if (!isHub && (handle === null || !handle.checkedOut)) {
    const detail = handle === null ? `"${name}" is not under repositories: in ${CONFIG_FILE}` : handle.checkoutHint;
    return {
      release: {
        name,
        path,
        isHub,
        remote,
        defaultBranch,
        branch,
        baseSha,
        head: null,
        dirty: false,
        unpushed: false,
        onDefaultBranch: false,
        state: 'unavailable',
        pullRequest: null,
        detail,
      },
      fatalGh: false,
    };
  }

  const dirty = isHub
    ? git.text(['status', '--porcelain', '--ignore-submodules=all']).trim() !== ''
    : git.text(['status', '--porcelain']).trim() !== '';
  const onDefaultBranch = git.currentBranch === defaultBranch;
  const { head, unpushed } = hasUnpushedCommits(git, remote, defaultBranch, branch);

  if (!git.hasRemote(remote)) {
    return {
      release: {
        name,
        path,
        isHub,
        remote,
        defaultBranch,
        branch,
        baseSha,
        head,
        dirty,
        unpushed,
        onDefaultBranch,
        state: deriveRepositoryStatus({ unavailable: false, pullRequest: null, onDefaultBranch, gitMerged: false, unpushed }),
        pullRequest: null,
        detail: `${path} has no "${remote}" remote`,
      },
      fatalGh: false,
    };
  }

  if (skipGh) {
    return {
      release: {
        name,
        path,
        isHub,
        remote,
        defaultBranch,
        branch,
        baseSha,
        head,
        dirty,
        unpushed,
        onDefaultBranch,
        state: deriveRepositoryStatus({ unavailable: false, pullRequest: null, onDefaultBranch, gitMerged: false, unpushed }),
        pullRequest: null,
        detail: 'gh is unavailable or not signed in',
      },
      fatalGh: true,
    };
  }

  const lookup = inspectPullRequest(dir, branch);
  const gitMerged =
    !isHub &&
    handle !== null &&
    (lookup.pullRequest === 'none' || lookup.pullRequest === null) &&
    !onDefaultBranch &&
    handle.progress(branch, baseSha).state === 'merged';

  return {
    release: {
      name,
      path,
      isHub,
      remote,
      defaultBranch,
      branch,
      baseSha,
      head,
      dirty,
      unpushed,
      onDefaultBranch,
      state: deriveRepositoryStatus({
        unavailable: false,
        pullRequest: lookup.pullRequest,
        onDefaultBranch,
        gitMerged,
        unpushed,
      }),
      pullRequest: lookup.pullRequest,
      ...(lookup.detail ? { detail: lookup.detail } : {}),
    },
    fatalGh: lookup.fatal,
  };
}

export function readRelease(root: string, config: Config, slug?: string, plan?: Plan | null): ReleaseState | null {
  const git = new Git(root);
  if (!git.available) return null;
  const branch = git.currentBranch;
  const isHub = Object.keys(config.repositories).length > 0;
  const base = {
    branch,
    head: git.text(['rev-parse', 'HEAD']).trim(),
    dirty: git.text(['status', '--porcelain', ...(isHub ? ['--ignore-submodules=all'] : [])]).trim() !== '',
    onDefaultBranch: branch === config.git.defaultBranch,
  };

  if (isHub) {
    const featureBranch = slug ? `${config.git.branchPrefix}${slug}` : branch;
    let skipGh = false;
    const repositories: RepositoryRelease[] = [];

    for (const planRepo of plan?.repositories ?? []) {
      const repoConfig = config.repositories[planRepo.name] ?? null;
      const handle = repoConfig ? new Repository(root, repoConfig) : null;
      const { release, fatalGh } = readRepositoryRelease({
        root,
        name: planRepo.name,
        path: repoConfig?.path ?? planRepo.name,
        isHub: false,
        remote: repoConfig?.remote ?? config.git.remote,
        defaultBranch: repoConfig?.defaultBranch ?? config.git.defaultBranch,
        branch: featureBranch,
        baseSha: planRepo.baseSha,
        handle,
        skipGh,
      });
      if (fatalGh) skipGh = true;
      repositories.push(release);
    }

    const { release: hubRelease } = readRepositoryRelease({
      root,
      name: 'hub',
      path: '.',
      isHub: true,
      remote: config.git.remote,
      defaultBranch: config.git.defaultBranch,
      branch: featureBranch,
      baseSha: plan?.implementationBaseSha ?? null,
      handle: null,
      skipGh,
    });
    repositories.push(hubRelease);

    const pullRequest = repositories.every((repo) => repo.pullRequest === null) ? null : hubRelease.pullRequest;
    return { ...base, pullRequest, repositories };
  }

  if (!git.hasRemote(config.git.remote)) return { ...base, pullRequest: null };
  const lookup = inspectPullRequest(root, branch);
  return { ...base, pullRequest: lookup.pullRequest };
}

/** Splits a command template into arguments, keeping quoted parts whole; no shell is involved. */
export function splitCommand(template: string): string[] {
  const parts: string[] = [];
  for (const match of template.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)) parts.push(match[1] ?? match[2] ?? match[3]!);
  return parts;
}

/** Resolves the command template for one step role, falling back to `run.command`. */
export function commandForRole(runConfig: Config['run'], role: Step['role']): string | null {
  if (role === 'checker') return runConfig.commands?.checker ?? runConfig.command;
  if (role === 'maker') return runConfig.commands?.maker ?? runConfig.command;
  return runConfig.command;
}

/** Names the config key supplying a step's command, for accurate error and hint messages. */
function commandKeyForRole(runConfig: Config['run'], role: Step['role']): string {
  if (role === 'checker' && runConfig.commands?.checker) return 'run.commands.checker';
  if (role === 'maker' && runConfig.commands?.maker) return 'run.commands.maker';
  return 'run.command';
}

/**
 * Expands `{prompt}`, `{role}`, and `{step}` in one pass so literal placeholders
 * inside the prompt text itself are never rewritten.
 */
export function formatCommandArgs(
  template: string,
  prompt: string,
  context: { role?: Step['role']; step?: Step['step'] } = {},
): { program: string; args: string[] } {
  const [program, ...rest] = splitCommand(template);
  if (!program) throw new CliError(`Command template in ${CONFIG_FILE} is empty.`);
  const values: Record<string, string> = {
    prompt,
    role: context.role ?? '',
    step: context.step ?? '',
  };
  const substitute = (part: string) => part.replace(/\{(prompt|role|step)\}/g, (_, key: string) => values[key] ?? '');
  const named = rest.some((part) => part.includes('{prompt}'));
  const args = named ? rest.map(substitute) : [...rest.map(substitute), prompt];
  return { program, args };
}

function startAgent(
  root: string,
  template: string,
  prompt: string,
  context: { role?: Step['role']; step?: Step['step']; key?: string } = {},
): number {
  const configKey = context.key ?? 'run.command';
  const [first] = splitCommand(template);
  if (!first) throw new CliError(`\`${configKey}\` in ${CONFIG_FILE} is empty.`);
  const { program, args } = formatCommandArgs(template, prompt, context);
  // No input is passed: an agent that waits for a pipe to close would hold every step up.
  const result = spawnSync(program, args, { cwd: root, stdio: ['ignore', 'inherit', 'inherit'] });
  if (result.error) throw new CliError(`Could not start \`${program}\`: ${result.error.message}`, 1, `Check \`${configKey}\` in ${CONFIG_FILE}.`);
  return result.status ?? 1;
}

/** The project's own checks, run by the program: an agent's "the checks pass" is not what completes a plan. */
async function checksPass(): Promise<{ pass: boolean; ran: boolean }> {
  try {
    const code = await (await import('./check.js')).run({ command: 'check', positional: [], flags: new Map() });
    return { pass: code === 0, ran: true };
  } catch (error) {
    if (error instanceof CliError) return { pass: true, ran: false };
    throw error;
  }
}

const describe = (next: Next) => (next.kind === 'step' ? { ...next } : { ...next, exit: exitCode(next) });

function printStop(next: Extract<Next, { kind: 'stop' }>): number {
  const code = exitCode(next);
  if (code === 0) ok(next.message);
  else if (code === 2) warn(next.message);
  else fail(next.message);
  if (next.next) out(`  ${style.dim('Next:')} ${next.next}`);
  return code;
}

function printStep(step: Step, number: number): void {
  const who = step.role === 'program' ? 'the program' : step.role === 'checker' ? 'a checker, with a fresh context' : 'a maker, with a fresh context';
  heading(`Step ${number} · ${step.title}`);
  info(`Carried out by ${who}`);
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function run(args: Args): Promise<number> {
  const { config, root } = loadConfig();
  const slug = args.positional[0];
  if (!slug) {
    throw new CliError('Name the feature to deliver.', 64, `${INVOCATION} run <slug> — the slug of a claimed row; \`${INVOCATION} status\` lists them.`);
  }
  const read = (): DeliveryState => {
    const state = readDeliveryState(root, config.plans, slug, deliveryBlockers(root, config, slug));
    // The pull request is looked at only once there is finished work to send.
    return state.plan?.stage === 'complete' ? { ...state, release: readRelease(root, config, slug, state.plan) } : state;
  };
  // One `--approved` lets the loop through one gate: the one it last stopped at.
  const options = { settings: config.run, approved: flagBool(args, 'approved') };
  const limit = Number.parseInt(flagString(args, 'steps') ?? '', 10) || DEFAULT_STEPS;
  const dryRun = flagBool(args, 'dry-run') || flagBool(args, 'next');
  const noWait = flagBool(args, 'no-wait');

  let state = read();
  if (flagBool(args, 'json')) {
    const next = nextStep(state, options);
    const payload = {
      feature: slug,
      plan: state.dir,
      stage: state.plan?.stage ?? null,
      status: state.plan?.status ?? null,
      ...(state.release?.repositories ? { repositories: state.release.repositories } : {}),
      next: describe(next),
    };
    out(JSON.stringify(payload, null, 2));
    return next.kind === 'stop' ? exitCode(next) : 0;
  }

  let failedChecks = 0;
  let buildRepairs = 0;
  for (let number = 1; number <= limit; number++) {
    let next = nextStep(state, options);
    if (
      next.kind === 'stop' &&
      next.reason === 'waiting-for-checks' &&
      !dryRun &&
      !noWait &&
      config.run.ciPollSeconds > 0 &&
      config.run.ciTimeoutSeconds > 0
    ) {
      const deadline = Date.now() + config.run.ciTimeoutSeconds * 1000;
      const intervalMs = Math.max(10, Math.round(config.run.ciPollSeconds * 1000));
      info(`${next.message} Polling every ${config.run.ciPollSeconds}s (up to ${config.run.ciTimeoutSeconds}s)...`);
      while (next.kind === 'stop' && next.reason === 'waiting-for-checks' && Date.now() < deadline) {
        const remaining = deadline - Date.now();
        await sleep(Math.min(intervalMs, Math.max(10, remaining)));
        state = read();
        next = nextStep(state, options);
      }
    }
    if (next.kind === 'stop') return printStop(next);
    printStep(next, number);
    if (next.gate) options.approved = false;

    const stepCommand = commandForRole(config.run, next.role);
    if (next.step === 'repair' && state.plan?.stage === 'complete' && !dryRun && stepCommand !== null) {
      if (buildRepairs >= config.run.maxRounds) {
        fail(`After ${buildRepairs} repairs the pull request still cannot be merged.`);
        out(`  ${style.dim('Next:')} A person reads the failing checks and decides what to change.`);
        return 1;
      }
      buildRepairs++;
    }

    if (next.step === 'checks') {
      if (dryRun) {
        info('Would run the project checks and, when they pass, mark the plan complete.');
        return 0;
      }
      const checks = await checksPass();
      if (!checks.ran) warn(`No checks are configured in ${CONFIG_FILE}, so none could be run.`);
      if (checks.pass) {
        const dir = join(root, state.dir);
        const plan = readPlan(dir)!;
        writePlan(dir, { ...plan, stage: 'complete', status: 'complete', updatedAt: stamp() });
        ok(`Marked ${planFile(state.dir)} complete.`);
        state = read();
        continue;
      }
      failedChecks++;
      const repairCommand = commandForRole(config.run, 'maker');
      if (failedChecks >= config.run.maxRounds || repairCommand === null) {
        fail(`The project checks fail${failedChecks > 1 ? ` after ${failedChecks} repairs` : ''}, so the plan is not complete.`);
        out(`  ${style.dim('Next:')} Repair what \`${INVOCATION} check\` reports, then run again.`);
        return 1;
      }
      const code = startAgent(
        root,
        repairCommand,
        [
          `The \`${slug}\` plan in \`${state.dir}/\` is reviewed and verified, and the full project checks fail. Run \`${INVOCATION} check\`, repair what it reports test-first, and stop when it passes.`,
          'Change no plan file, and mark nothing complete: the program does that when the checks pass.',
        ].join('\n\n'),
        { role: 'maker', step: 'repair', key: commandKeyForRole(config.run, 'maker') },
      );
      if (code !== 0) {
        fail(`The agent ended with exit code ${code}.`);
        return 1;
      }
      continue;
    }

    if (dryRun || stepCommand === null) {
      out();
      out(next.prompt!);
      out();
      if (!dryRun) {
        const hasAnyRoleCommand = Boolean(config.run.commands?.maker || config.run.commands?.checker);
        const missingHint =
          next.role === 'checker' || next.role === 'maker'
            ? `\`run.command\` or \`run.commands.${next.role}\``
            : '`run.command`';
        const reason = hasAnyRoleCommand ? `No agent is configured for ${next.role} steps` : 'No agent is configured';
        info(`${reason}, so nothing was started. Give the instructions above to an agent with a fresh context, then run this command again.`);
        out(`  ${style.dim(`To let the loop start agents itself, set ${missingHint} in ${CONFIG_FILE}, for example: claude -p {prompt}`)}`);
      }
      return 0;
    }

    const before = fingerprint(state);
    const code = startAgent(root, stepCommand, next.prompt!, {
      role: next.role,
      step: next.step,
      key: commandKeyForRole(config.run, next.role),
    });
    if (code !== 0) {
      fail(`The agent ended with exit code ${code}. Nothing after this step was started.`);
      return 1;
    }
    state = read();

    // What the agent left behind is checked by the program, not taken on its word.
    const findings = new Findings(root);
    if (state.plan !== null) validatePlan(join(root, state.dir), loadWorkspace(root, config), findings, { repositories: config.repositories });
    if (!findings.ok) {
      fail(`The step left a plan that does not validate:`);
      for (const finding of findings.errors) out(`  ${style.red('·')} ${style.bold(finding.path)}: ${finding.message}`);
      return 1;
    }
    // An agent that raised a new question changed no stage and still did its work: the stop it caused is the answer.
    const after = nextStep(state, options);
    const sameStep = after.kind === 'step' && after.step === next.step && after.title === next.title;
    // A step let through a gate that left everything as it was brings the loop back to that gate.
    const sameGate = next.gate !== undefined && after.kind === 'stop' && after.reason === `approve-${next.gate}`;
    if (fingerprint(state) === before && (sameStep || sameGate)) {
      fail(`The step changed nothing the loop can see: no stage, ticket, finding or result moved.`);
      out(`  ${style.dim('Next:')} Read the agent's reply above. The loop stops rather than repeat a step that made no progress.`);
      return 1;
    }
  }
  warn(`Stopped after ${limit} steps. Run again to continue.`);
  return 2;
}
