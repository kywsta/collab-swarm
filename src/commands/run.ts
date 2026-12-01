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
  type ReleaseState,
  type Step,
} from '../core/delivery.js';
import { Git } from '../core/git.js';
import { planFile, readPlan, stamp, writePlan } from '../core/plan.js';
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
export function readRelease(root: string, config: Config): ReleaseState | null {
  const git = new Git(root);
  if (!git.available) return null;
  const branch = git.currentBranch;
  const base = {
    branch,
    head: git.text(['rev-parse', 'HEAD']).trim(),
    dirty: git.text(['status', '--porcelain']).trim() !== '',
    onDefaultBranch: branch === config.git.defaultBranch,
  };
  if (Object.keys(config.repositories).length > 0 || !git.hasRemote(config.git.remote)) return { ...base, pullRequest: null };
  const result = spawnSync('gh', ['pr', 'view', branch, '--json', 'url,state,mergeable,statusCheckRollup'], { cwd: root, encoding: 'utf8' });
  if (result.error) return { ...base, pullRequest: null };
  if (result.status !== 0) {
    return { ...base, pullRequest: /no pull requests? found/i.test(result.stderr ?? '') ? 'none' : null };
  }
  return { ...base, pullRequest: parsePullRequest(result.stdout ?? '') };
}

/** Splits a command template into arguments, keeping quoted parts whole; no shell is involved. */
export function splitCommand(template: string): string[] {
  const parts: string[] = [];
  for (const match of template.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)) parts.push(match[1] ?? match[2] ?? match[3]!);
  return parts;
}

function startAgent(root: string, template: string, prompt: string): number {
  const [program, ...rest] = splitCommand(template);
  if (!program) throw new CliError(`\`run.command\` in ${CONFIG_FILE} is empty.`);
  const named = rest.some((part) => part.includes('{prompt}'));
  const args = named ? rest.map((part) => part.replaceAll('{prompt}', prompt)) : [...rest, prompt];
  // No input is passed: an agent that waits for a pipe to close would hold every step up.
  const result = spawnSync(program, args, { cwd: root, stdio: ['ignore', 'inherit', 'inherit'] });
  if (result.error) throw new CliError(`Could not start \`${program}\`: ${result.error.message}`, 1, `Check \`run.command\` in ${CONFIG_FILE}.`);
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

export async function run(args: Args): Promise<number> {
  const { config, root } = loadConfig();
  const slug = args.positional[0];
  if (!slug) {
    throw new CliError('Name the feature to deliver.', 64, `${INVOCATION} run <slug> — the slug of a claimed row; \`${INVOCATION} status\` lists them.`);
  }
  const read = (): DeliveryState => {
    const state = readDeliveryState(root, config.plans, slug, deliveryBlockers(root, config, slug));
    // The pull request is looked at only once there is finished work to send.
    return state.plan?.stage === 'complete' ? { ...state, release: readRelease(root, config) } : state;
  };
  // One `--approved` lets the loop through one gate: the one it last stopped at.
  const options = { settings: config.run, approved: flagBool(args, 'approved') };
  const limit = Number.parseInt(flagString(args, 'steps') ?? '', 10) || DEFAULT_STEPS;
  const dryRun = flagBool(args, 'dry-run') || flagBool(args, 'next');

  let state = read();
  if (flagBool(args, 'json')) {
    const next = nextStep(state, options);
    out(JSON.stringify({ feature: slug, plan: state.dir, stage: state.plan?.stage ?? null, status: state.plan?.status ?? null, next: describe(next) }, null, 2));
    return next.kind === 'stop' ? exitCode(next) : 0;
  }

  let failedChecks = 0;
  let buildRepairs = 0;
  for (let number = 1; number <= limit; number++) {
    const next = nextStep(state, options);
    if (next.kind === 'stop') return printStop(next);
    printStep(next, number);
    if (next.gate) options.approved = false;

    if (next.step === 'repair' && state.plan?.stage === 'complete' && !dryRun && config.run.command !== null) {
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
      if (failedChecks >= config.run.maxRounds || config.run.command === null) {
        fail(`The project checks fail${failedChecks > 1 ? ` after ${failedChecks} repairs` : ''}, so the plan is not complete.`);
        out(`  ${style.dim('Next:')} Repair what \`${INVOCATION} check\` reports, then run again.`);
        return 1;
      }
      const code = startAgent(root, config.run.command, [
        `The \`${slug}\` plan in \`${state.dir}/\` is reviewed and verified, and the full project checks fail. Run \`${INVOCATION} check\`, repair what it reports test-first, and stop when it passes.`,
        'Change no plan file, and mark nothing complete: the program does that when the checks pass.',
      ].join('\n\n'));
      if (code !== 0) {
        fail(`The agent ended with exit code ${code}.`);
        return 1;
      }
      continue;
    }

    if (dryRun || config.run.command === null) {
      out();
      out(next.prompt!);
      out();
      if (!dryRun) {
        info(`No agent is configured, so nothing was started. Give the instructions above to an agent with a fresh context, then run this command again.`);
        out(`  ${style.dim(`To let the loop start agents itself, set \`run.command\` in ${CONFIG_FILE}, for example: claude -p {prompt}`)}`);
      }
      return 0;
    }

    const before = fingerprint(state);
    const code = startAgent(root, config.run.command, next.prompt!);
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
