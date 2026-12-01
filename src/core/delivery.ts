/**
 * What the delivery loop does next.
 *
 * An agent that plans, builds, reviews and verifies in one sitting judges its
 * own work, and says "done" when it is tired. The loop splits a feature into
 * steps, gives each to an agent that starts fresh, and decides the next step
 * from the plan's files alone — the stage in `plan.yml`, the ticket statuses,
 * the findings in `review.md`, the results in `verification.md`. No agent's
 * word moves a feature forward: a file a program can read does.
 *
 * Everything here is a pure reading of those files, so the same answer comes
 * back whether a script asks, a person asks, or a coordinating agent asks.
 */

import { join } from 'node:path';
import type { RunConfig } from '../config.js';
import { readTextOrNull } from '../util/fs.js';
import { isSettled, readPlan, readTickets, readyTickets, type Plan, type Ticket } from './plan.js';
import { SEPARATOR_ROW, cells, normalizeHeader } from './register.js';

export const REVIEW_FILE = 'review.md';
export const VERIFICATION_FILE = 'verification.md';

const plain = (cell: string) =>
  cell
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`~]/g, '')
    .trim();

/** The rows of the first table that has every wanted column, keyed by normalised header. */
function tableRows(text: string, wanted: string[]): Record<string, string>[] | null {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  for (let index = 0; index < lines.length - 1; index++) {
    const line = lines[index]!.trim();
    if (!line.startsWith('|') || !SEPARATOR_ROW.test(lines[index + 1]!.trim())) continue;
    const header = cells(line).map(normalizeHeader);
    if (!wanted.every((name) => header.includes(name))) continue;
    const rows: Record<string, string>[] = [];
    for (let at = index + 2; at < lines.length && lines[at]!.trim().startsWith('|'); at++) {
      const values = cells(lines[at]!);
      rows.push(Object.fromEntries(header.map((name, column) => [name, plain(values[column] ?? '')])));
    }
    return rows;
  }
  return null;
}

/** The `Round` value of a file's `Item | Value` table; 1 when it has none. */
function roundOf(text: string): number {
  const row = tableRows(text, ['item', 'value'])?.find((entry) => entry.item!.toLowerCase() === 'round');
  const value = Number.parseInt(row?.value ?? '', 10);
  return Number.isFinite(value) && value >= 1 ? value : 1;
}

const first = (value: string) => value.trim().toLowerCase().split(/[\s,.:;]/)[0] ?? '';

// ---------------------------------------------------------------------------
// review.md

export interface ReviewFile {
  round: number;
  /** Blocking findings nobody has repaired yet, by their name in the file. */
  open: string[];
  /** Blocking findings an agent says it repaired, which no reviewer has confirmed. */
  repaired: string[];
  /** Rows whose status is none of the known words. */
  unknown: string[];
}

export function parseReviewFile(text: string): ReviewFile | null {
  const rows = tableRows(text, ['finding', 'severity', 'status']);
  if (rows === null) return null;
  const review: ReviewFile = { round: roundOf(text), open: [], repaired: [], unknown: [] };
  for (const row of rows) {
    const name = row.finding || '(unnamed)';
    const status = first(row.status ?? '');
    if (!['open', 'repaired', 'confirmed', 'dismissed'].includes(status)) review.unknown.push(name);
    // An advisory finding is reported, never a reason to stop.
    if (first(row.severity ?? '') !== 'blocking') continue;
    if (status === 'repaired') review.repaired.push(name);
    else if (status !== 'confirmed' && status !== 'dismissed') review.open.push(name);
  }
  return review;
}

// ---------------------------------------------------------------------------
// verification.md

export interface VerificationFile {
  round: number;
  /** How many criteria the file lists. */
  criteria: number;
  failed: string[];
  /** Criteria an agent says it repaired, which the verifier has not checked again. */
  repaired: string[];
  /** Criteria no agent could check: a person must, or must accept them. */
  unchecked: string[];
  unknown: string[];
}

export function parseVerificationFile(text: string): VerificationFile | null {
  const rows = tableRows(text, ['criterion', 'result']);
  if (rows === null) return null;
  const file: VerificationFile = { round: roundOf(text), criteria: rows.length, failed: [], repaired: [], unchecked: [], unknown: [] };
  for (const row of rows) {
    const name = row.criterion || '(unnamed)';
    const result = (row.result ?? '').trim().toLowerCase();
    if (result.startsWith('pass') || result.startsWith('accepted')) continue;
    if (result.startsWith('fail')) file.failed.push(name);
    else if (result.startsWith('repaired')) file.repaired.push(name);
    else if (result.startsWith('not checked')) file.unchecked.push(name);
    else file.unknown.push(name);
  }
  return file;
}

// ---------------------------------------------------------------------------
// The state of one feature

export interface DeliveryState {
  slug: string;
  /** The plan directory, relative to the repository root. */
  dir: string;
  plan: Plan | null;
  tickets: Ticket[];
  review: ReviewFile | null;
  verification: VerificationFile | null;
  /** Files that are there and hold no table the loop can read. */
  unreadable: string[];
  /** Reasons the feature must wait for a person, from the board and from open document reviews. */
  blockers: string[];
}

export function readDeliveryState(root: string, plansDir: string, slug: string, blockers: string[] = []): DeliveryState {
  const dir = `${plansDir.replace(/\/+$/, '')}/${slug}`;
  const absolute = join(root, dir);
  const review = readTextOrNull(join(absolute, REVIEW_FILE));
  const verification = readTextOrNull(join(absolute, VERIFICATION_FILE));
  const parsedReview = review === null ? null : parseReviewFile(review);
  const parsedVerification = verification === null ? null : parseVerificationFile(verification);
  return {
    slug,
    dir,
    plan: readPlan(absolute),
    tickets: readTickets(absolute),
    review: parsedReview,
    verification: parsedVerification,
    unreadable: [
      ...(review !== null && parsedReview === null ? [REVIEW_FILE] : []),
      ...(verification !== null && parsedVerification === null ? [VERIFICATION_FILE] : []),
    ],
    blockers,
  };
}

/** Everything a step may change, as one string: an agent that leaves it unchanged did nothing. */
export const fingerprint = (state: DeliveryState): string =>
  JSON.stringify([
    state.plan?.stage,
    state.plan?.status,
    state.tickets.map((ticket) => `${ticket.slug}:${ticket.status}`),
    state.review && [state.review.round, state.review.open, state.review.repaired],
    state.verification && [state.verification.round, state.verification.criteria, state.verification.failed, state.verification.repaired, state.verification.unchecked],
  ]);

// ---------------------------------------------------------------------------
// The next step

export type StepKind = 'plan' | 'implement' | 'review' | 'repair' | 'verify' | 'checks';

export interface Step {
  kind: 'step';
  step: StepKind;
  /** What the step does, in one line a person reads. */
  title: string;
  /** The role that carries it out: a maker or a checker. */
  role: 'maker' | 'checker' | 'program';
  /** The whole instruction for an agent that knows nothing else; null for a step the program does itself. */
  prompt: string | null;
}

export type StopReason = 'done' | 'no-plan' | 'approve-plan' | 'blocked' | 'needs-person' | 'round-limit' | 'unreadable';

export interface Stop {
  kind: 'stop';
  reason: StopReason;
  message: string;
  /** What a person does to let the loop continue; empty when it is finished. */
  next: string;
}

export type Next = Step | Stop;

/** 0 finished, 2 waiting for a person, 1 something went wrong. */
export const exitCode = (stop: Stop): number =>
  stop.reason === 'done' ? 0 : stop.reason === 'round-limit' || stop.reason === 'unreadable' || stop.reason === 'no-plan' ? 1 : 2;

const list = (names: string[]) => names.map((name) => `"${name}"`).join(', ');

const SHARED = [
  'You are one step of a delivery loop. Another agent, with a fresh context, does the next step, so leave the plan files exactly as true as the work is.',
  'Follow the workflow contract and the golden rules in the agent guide. Do not start any other step.',
  'If you cannot finish, say why in your reply, set `status: blocked` in `plan.yml`, and stop. Never mark something done that is not.',
].join(' ');

function step(stepKind: StepKind, role: Step['role'], title: string, instructions: string[] | null): Step {
  return { kind: 'step', step: stepKind, role, title, prompt: instructions === null ? null : [...instructions, SHARED].join('\n\n') };
}

const stop = (reason: StopReason, message: string, next = ''): Stop => ({ kind: 'stop', reason, message, next });

export interface NextOptions {
  settings: RunConfig;
  /** The person running the loop has read the plan and said yes. */
  planApproved?: boolean;
}

export function nextStep(state: DeliveryState, options: NextOptions): Next {
  const { plan, tickets, review, verification, slug, dir } = state;
  const { settings } = options;

  if (plan === null) {
    return stop('no-plan', `No plan at ${dir}/plan.yml.`, `Claim the row first: npx collab-swarm claim ${slug}`);
  }
  if (plan.stage === 'complete') {
    return stop('done', `"${plan.title}" is complete: every ticket is settled, the review is clean, and every acceptance criterion is verified.`, 'Commit the plan files that changed, then open the pull request.');
  }
  if (state.blockers.length > 0) {
    return stop('blocked', `"${plan.title}" must wait: ${state.blockers.join('; ')}.`, 'Close the gate, answer the question, or settle the finding. Then run again.');
  }
  // A plan an agent marked blocked, with nothing in the delivery plan blocking it any more: the
  // questions were probably answered. The step is offered again, and told to check that first.
  const resume = plan.status === 'blocked' ? RESUME : null;
  const offer = (next: Next): Next =>
    resume !== null && next.kind === 'step' && next.prompt !== null ? { ...next, prompt: `${resume}\n\n${next.prompt}` } : next;
  return offer(stepFor(state, options));
}

const RESUME =
  'The plan says `status: blocked`, and nothing in the delivery plan blocks this feature now. First read why it was blocked: the open questions in the requirements, and the decision table. ' +
  'When each one has an answer or a working assumption, set `status: in-progress` and carry on with the step below, building on those answers. ' +
  'When something still blocks it, change nothing, and say exactly what is needed and who decides.';

function stepFor(state: DeliveryState, options: NextOptions): Next {
  const { tickets, review, verification, slug, dir } = state;
  const plan = state.plan!;
  const { settings } = options;

  // Planning: one pass, by one agent, up to a plan a person can read.
  if (plan.stage === 'requirements' || plan.stage === 'specification' || (plan.stage === 'tickets' && plan.status !== 'ready')) {
    return step('plan', 'maker', `Write the plan: requirements, specification and tickets`, [
      `Run the \`deliver-change\` skill for the feature \`${slug}\`, whose plan is in \`${dir}/\`.`,
      'Make the plan only: `to-requirements`, then `to-spec`, then `to-tickets`. Set the plan to `stage: tickets` and `status: ready`, run `npx collab-swarm validate`, and stop. Write no feature code.',
      'A question the sources do not answer is recorded with `to-decision-table`. Plan on a working assumption when the decision table has one; otherwise set `status: blocked`.',
    ]);
  }
  if (plan.stage === 'tickets') {
    if (settings.approvePlan === 'ask' && !options.planApproved) {
      return stop('approve-plan', `The plan for "${plan.title}" is ready, and no code is written yet.`, `Read ${dir}/requirements.md, specification.md and the tickets. Then run again with --approved, or change the plan first.`);
    }
  }

  if (plan.stage === 'tickets' || plan.stage === 'implementation') {
    const ready = readyTickets(tickets);
    if (ready.length > 0) {
      const ticket = ready[0]!;
      return step('implement', 'maker', `Build the ticket "${ticket.title}"`, [
        `Resume the \`${slug}\` plan in \`${dir}/\` with the \`deliver-change\` skill, for one ticket only: \`${ticket.slug}\` ("${ticket.title}").`,
        'When the plan is still at `stage: tickets`, set `stage: implementation`, `status: in-progress` and `implementation_base_sha` first.',
        'Build the ticket with the `implement` skill, test-first. Run the project checks for it. Mark the ticket `done` only when its behaviour and its checks pass, and commit the work the way this repository commits.',
        'Do not start another ticket, and do not review your own work.',
      ]);
    }
    const waiting = tickets.filter((ticket) => !isSettled(ticket.status));
    if (waiting.length > 0) {
      return stop('needs-person', `No ticket of "${plan.title}" can start: ${list(waiting.map((ticket) => ticket.title))} ${waiting.length === 1 ? 'is' : 'are'} blocked or waiting on a blocked ticket.`, 'Unblock or defer the tickets, then run again.');
    }
  }

  // Review: a checker that built none of it. Its findings live in a file, so a repair is checked by someone else.
  if (state.unreadable.length > 0) {
    return stop('unreadable', `${state.unreadable.map((file) => `${dir}/${file}`).join(' and ')} ${state.unreadable.length === 1 ? 'has' : 'have'} no table the loop can read.`, 'Repair the file, or delete it so that step runs again.');
  }
  if (review === null || review.repaired.length > 0) {
    const again = review !== null;
    return step('review', 'checker', again ? `Review again: confirm ${review!.repaired.length} repaired finding${review!.repaired.length === 1 ? '' : 's'}` : 'Review the whole feature diff', [
      `Run the \`code-review\` skill for the \`${slug}\` plan in \`${dir}/\`. You built none of this feature: review it as a stranger would.`,
      'When the plan is still at `stage: implementation`, set `stage: review` first.',
      again
        ? `\`${dir}/${REVIEW_FILE}\` exists. For each finding with the status \`Repaired\`, read the code again: set it to \`Confirmed\` when the problem is gone, or back to \`Open\` with one sentence saying what is still wrong. Add any new finding the repairs caused. Add 1 to \`Round\`.`
        : `Write every finding to \`${dir}/${REVIEW_FILE}\` in the review file format of the workflow's ARTIFACTS.md, with \`Round\` 1. A review with no findings still writes the file, with an empty table.`,
      'Repair nothing. Change no code. Commit the file you wrote and the stage change in `plan.yml`, the way this repository commits, so the next step starts from a clean checkout.',
    ]);
  }
  if (review.unknown.length > 0) {
    return stop('unreadable', `${dir}/${REVIEW_FILE} has a status the loop cannot read for ${list(review.unknown)}.`, 'Use Open, Repaired, Confirmed or Dismissed.');
  }
  if (review.open.length > 0) {
    if (review.round >= settings.maxRounds) {
      return stop('round-limit', `After ${review.round} review rounds, ${review.open.length} blocking finding${review.open.length === 1 ? ' is' : 's are'} still open: ${list(review.open)}.`, `A person decides: repair them, or dismiss them in ${dir}/${REVIEW_FILE} with a reason.`);
    }
    return step('repair', 'maker', `Repair ${review.open.length} blocking review finding${review.open.length === 1 ? '' : 's'}`, [
      `The review of the \`${slug}\` plan found blocking problems. They are the rows of \`${dir}/${REVIEW_FILE}\` with the severity \`Blocking\` and the status \`Open\`: ${list(review.open)}.`,
      'Repair each one test-first, with the `implement` skill\'s discipline, run the project checks, and commit the repair. Set the status of each finding you repaired to `Repaired`. Do not change a finding\'s wording, and do not set anything to `Confirmed`: the reviewer does that.',
      'A finding you believe is wrong stays `Open`; say why in your reply.',
    ]);
  }

  // Verification: the real product, against each acceptance criterion.
  if (verification === null || verification.repaired.length > 0) {
    const again = verification !== null;
    return step('verify', 'checker', again ? `Verify again: ${verification!.repaired.length} repaired criteri${verification!.repaired.length === 1 ? 'on' : 'a'}` : 'Verify every acceptance criterion against the running product', [
      `Run the \`verify-feature\` skill for the \`${slug}\` plan in \`${dir}/\`. You built none of this feature.`,
      again
        ? `\`${dir}/${VERIFICATION_FILE}\` exists. Check again every criterion whose result is \`Repaired\`, and any criterion the repair could have touched. Add 1 to \`Round\`.`
        : `Write the result to \`${dir}/${VERIFICATION_FILE}\`, with \`Round\` 1.`,
      'Repair nothing. Change no code. Commit the file you wrote and the stage change in `plan.yml`, the way this repository commits, so the next step starts from a clean checkout.',
    ]);
  }
  if (verification.unknown.length > 0) {
    return stop('unreadable', `${dir}/${VERIFICATION_FILE} has a result the loop cannot read for ${list(verification.unknown)}.`, 'Use Pass, Fail, Repaired, Not checked or Accepted.');
  }
  if (verification.criteria === 0) {
    return stop('unreadable', `${dir}/${VERIFICATION_FILE} lists no criterion, and the requirements have acceptance criteria.`, 'Delete the file so the verification runs again.');
  }
  if (verification.failed.length > 0) {
    if (verification.round >= settings.maxRounds) {
      return stop('round-limit', `After ${verification.round} verification rounds, ${verification.failed.length} acceptance criteri${verification.failed.length === 1 ? 'on still fails' : 'a still fail'}: ${list(verification.failed)}.`, 'A person decides what to change: the code, the criterion, or the plan.');
    }
    return step('repair', 'maker', `Repair ${verification.failed.length} failed acceptance criteri${verification.failed.length === 1 ? 'on' : 'a'}`, [
      `The verification of the \`${slug}\` plan failed for: ${list(verification.failed)}. \`${dir}/${VERIFICATION_FILE}\` says how each was checked and what happened.`,
      'Repair each one test-first, with the `implement` skill\'s discipline, run the project checks, and commit the repair. Set the result of each criterion you repaired to `Repaired`. Do not set anything to `Pass`: the verifier does that.',
    ]);
  }
  if (verification.unchecked.length > 0) {
    return stop('needs-person', `No agent could check ${verification.unchecked.length} acceptance criteri${verification.unchecked.length === 1 ? 'on' : 'a'}: ${list(verification.unchecked)}.`, `Check ${verification.unchecked.length === 1 ? 'it' : 'them'} yourself, and write "Accepted by <name>" as the result in ${dir}/${VERIFICATION_FILE}. Then run again.`);
  }

  return step('checks', 'program', 'Run the full project checks, then mark the plan complete', null);
}
