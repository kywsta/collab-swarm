import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  exitCode,
  nextStep,
  parseResolutionsFile,
  parseReviewFile,
  parseVerificationFile,
  readDeliveryState,
} from '../dist/core/delivery.js';
import { buildStepMap } from '../dist/core/steps.js';
import { parseConfig, serializeConfig } from '../dist/config.js';
import { parseReview } from '../dist/core/reviews.js';
import { deliveryBlockers, parsePullRequest, splitCommand } from '../dist/commands/run.js';
import { loadPacks } from '../dist/packs.js';
import { buildContext } from '../dist/sync.js';
import { renderMemoryBlock } from '../dist/targets/memory.js';
import { writeText } from '../dist/util/fs.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const CLI = join(HERE, '..', 'dist', 'cli.js');
const ASSETS = join(HERE, '..', 'assets');

const scratch = [];
const tempRepo = () => {
  const dir = mkdtempSync(join(tmpdir(), 'collab-swarm-loop-'));
  scratch.push(dir);
  return dir;
};
after(() => scratch.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const cli = (cwd, ...args) => spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8', env: { ...process.env, NO_COLOR: '1' } });

const PLAN = (stage, status) => `schema_version: 1
workflow_version: 1
feature: password-recovery
title: Password recovery
stage: ${stage}
status: ${status}
sources_sha: null
implementation_base_sha: null
created_at: "2026-12-01T00:00:00Z"
updated_at: "2026-12-01T00:00:00Z"
`;

const sections = (names) => names.map((name) => `## ${name}\n\nSettled.\n`).join('\n');

const TICKET = (title, status, dependsOn = []) => `---
title: ${title}
status: ${status}
depends_on: [${dependsOn.join(', ')}]
skills: [tdd]
---

${sections(['Outcome', 'Requirements', 'Implementation', 'Tests', 'Done when'])}`;

const REQUIREMENTS = `# Password recovery\n\n${sections(['Description', 'Sources', 'Scope', 'User stories', 'Acceptance criteria', 'Interfaces', 'Data and integrations', 'Quality constraints', 'Constraints and open questions'])}`;
const SPECIFICATION = `# Password recovery\n\n${sections(['Approach', 'Architecture and domain', 'Data and integrations', 'State and lifecycle', 'Failure behaviour', 'Interface and interaction', 'Security, observability, and performance', 'Test plan', 'Compatibility, migration, and rollback', 'Risks and open questions'])}`;

const REVIEW = (round, rows) => `# Review: Password recovery

| Item | Value |
| --- | --- |
| Round | ${round} |

## Findings

| Finding | Axis | Severity | Where | Problem | Status |
| --- | --- | --- | --- | --- | --- |
${rows.map(([name, severity, status]) => `| ${name} | Feature | ${severity} | \`src/reset.ts\` | It is wrong. | ${status} |`).join('\n')}
`;

const VERIFICATION = (round, rows) => `# Verification: Password recovery

| Item | Value |
| --- | --- |
| Round | ${round} |

## Criteria

| Criterion | How it was checked | Evidence | Result |
| --- | --- | --- | --- |
${rows.map(([name, result]) => `| **${name}** | Opened the link twice | The second visit was refused. | ${result} |`).join('\n')}
`;

const RESOLUTIONS = (sync, rows) => `# Resolutions: Password recovery

| Item | Value |
| --- | --- |
| Document sync | ${sync} |

## Consultations

| Topic | Severity | Specialists | Decision | Status | Target documents |
| --- | --- | --- | --- | --- | --- |
${rows.map(([topic, severity, status]) => `| ${topic} | ${severity} | Domain expert, Security review | Agreed resolution | ${status} | \`docs/decisions.md\` |`).join('\n')}
`;

const DIR = '.docs/changes/password-recovery';

/** A project with one plan, in the state the files describe. */
function project(files = {}, config = 'project: Demo\nbacklog: null\n') {
  const root = tempRepo();
  writeText(join(root, 'collab-swarm.yml'), config);
  for (const [path, content] of Object.entries(files)) writeText(join(root, DIR, path), content);
  return root;
}

const SETTINGS = { command: null, approvePlan: 'ask', approvePullRequest: 'ask', approveReplies: 'ask', approveMerge: 'ask', mergeMethod: null, maxRounds: 3 };
const next = (files, options = {}) => {
  const root = project(files);
  const state = readDeliveryState(root, '.docs/changes', 'password-recovery', options.blockers ?? []);
  return nextStep({ ...state, release: options.release ?? null }, {
    settings: { ...SETTINGS, ...(options.settings ?? {}) },
    approved: options.approved,
  });
};

const BUILT = {
  'plan.yml': PLAN('review', 'in-progress'),
  'tickets/request-reset.md': TICKET('Request a reset', 'done'),
};

describe('the next step of a delivery', () => {
  it('asks for the row to be claimed when there is no plan', () => {
    const stop = next({});
    assert.equal(stop.reason, 'no-plan');
    assert.match(stop.next, /npx collab-swarm claim password-recovery/);
    assert.equal(exitCode(stop), 1);
  });

  it('plans first, as a maker, and writes no code', () => {
    const step = next({ 'plan.yml': PLAN('requirements', 'in-progress') });
    assert.equal(step.step, 'plan');
    assert.equal(step.role, 'maker');
    assert.match(step.prompt, /`deliver-change` skill for the feature `password-recovery`/);
    assert.match(step.prompt, /Write no feature code/);
    assert.match(step.prompt, /Never mark something done that is not/);
  });

  it('waits for a person to read a finished plan, unless the project said not to', () => {
    const files = { 'plan.yml': PLAN('tickets', 'ready'), 'tickets/request-reset.md': TICKET('Request a reset', 'planned') };
    const stop = next(files);
    assert.equal(stop.reason, 'approve-plan');
    assert.equal(exitCode(stop), 2);
    assert.match(stop.next, /--approved/);
    assert.equal(next(files, { approved: true }).step, 'implement');
    assert.equal(next(files, { settings: { approvePlan: 'auto' } }).step, 'implement');
  });

  it('builds one ticket at a time, in dependency order, each by a fresh maker', () => {
    const step = next({
      'plan.yml': PLAN('implementation', 'in-progress'),
      'tickets/request-reset.md': TICKET('Request a reset', 'done'),
      'tickets/handle-result.md': TICKET('Handle the result', 'planned', ['request-reset']),
      'tickets/show-history.md': TICKET('Show the history', 'planned', ['handle-result']),
    });
    assert.equal(step.step, 'implement');
    assert.match(step.title, /Handle the result/);
    assert.match(step.prompt, /one ticket only: `handle-result`/);
    assert.match(step.prompt, /do not review your own work/);
  });

  it('stops when no ticket can start', () => {
    const stop = next({ 'plan.yml': PLAN('implementation', 'in-progress'), 'tickets/request-reset.md': TICKET('Request a reset', 'blocked') });
    assert.equal(stop.reason, 'needs-person');
    assert.match(stop.message, /"Request a reset" is blocked/);
  });

  it('has the whole diff reviewed by a checker that built none of it', () => {
    const step = next({ 'plan.yml': PLAN('implementation', 'in-progress'), 'tickets/request-reset.md': TICKET('Request a reset', 'done') });
    assert.equal(step.step, 'review');
    assert.equal(step.role, 'checker');
    assert.match(step.prompt, /You built none of this feature/);
    assert.match(step.prompt, /Repair nothing\. Change no code\./);
    assert.match(step.prompt, /review\.md/);
  });

  it('sends an open blocking finding to a maker, and never lets it confirm its own repair', () => {
    const step = next({ ...BUILT, 'review.md': REVIEW(1, [['Link works twice', 'Blocking', 'Open'], ['Long function', 'Advisory', 'Open']]) });
    assert.equal(step.step, 'repair');
    assert.equal(step.role, 'maker');
    assert.match(step.prompt, /"Link works twice"/);
    assert.doesNotMatch(step.prompt, /Long function/);
    assert.match(step.prompt, /do not set anything to `Confirmed`: the reviewer does that/);
  });

  it('has a repaired finding looked at again before anything else happens', () => {
    const step = next({ ...BUILT, 'review.md': REVIEW(1, [['Link works twice', 'Blocking', 'Repaired']]) });
    assert.equal(step.step, 'review');
    assert.match(step.title, /confirm 1 repaired finding/);
    assert.match(step.prompt, /set it to `Confirmed` when the problem is gone, or back to `Open`/);
  });

  it('gives up after the round limit and asks a person', () => {
    const stop = next({ ...BUILT, 'review.md': REVIEW(3, [['Link works twice', 'Blocking', 'Open']]) });
    assert.equal(stop.reason, 'round-limit');
    assert.equal(exitCode(stop), 1);
    assert.match(stop.message, /After 3 review rounds, 1 blocking finding is still open: "Link works twice"/);
  });

  it('verifies against the running product once nothing blocking is open', () => {
    const clean = { ...BUILT, 'review.md': REVIEW(2, [['Link works twice', 'Blocking', 'Confirmed'], ['Long function', 'Advisory', 'Open']]) };
    const step = next(clean);
    assert.equal(step.step, 'verify');
    assert.equal(step.role, 'checker');
    assert.match(step.prompt, /`verify-feature` skill/);

    const failed = next({ ...clean, 'verification.md': VERIFICATION(1, [['Link works once', 'Fail'], ['Email is sent', 'Pass']]) });
    assert.equal(failed.step, 'repair');
    assert.match(failed.prompt, /"Link works once"/);
    assert.match(failed.prompt, /Do not set anything to `Pass`: the verifier does that/);
    assert.match(failed.prompt, /Find the cause before you change anything\..*`investigate-defect` skill, steps 2 to 5/);

    assert.equal(next({ ...clean, 'verification.md': VERIFICATION(1, [['Link works once', 'Repaired']]) }).step, 'verify');
  });

  it('stops for a criterion no agent could check, until a person accepts it', () => {
    const clean = { ...BUILT, 'review.md': REVIEW(1, []) };
    const stop = next({ ...clean, 'verification.md': VERIFICATION(1, [['Email arrives within a minute', 'Not checked'], ['Link works once', 'Pass']]) });
    assert.equal(stop.reason, 'needs-person');
    assert.match(stop.next, /Accepted by <name>/);
    const step = next({ ...clean, 'verification.md': VERIFICATION(1, [['Email arrives within a minute', 'Accepted by Ana'], ['Link works once', 'Pass']]) });
    assert.equal(step.step, 'checks');
    assert.equal(step.role, 'program');
    assert.equal(step.prompt, null);
  });

  it('consults specialists on open questions and blocking findings, and finishes workable tickets before escalating critical items', () => {
    const consult = next(
      { 'plan.yml': PLAN('implementation', 'in-progress') },
      { blockers: ['DECISION-2 has neither an answer nor a working assumption'] },
    );
    assert.equal(consult.step, 'consult');
    assert.equal(consult.role, 'maker');
    assert.match(consult.prompt, /DECISION-2 has neither an answer/);
    assert.match(consult.prompt, /domain-expert/);
    assert.match(consult.prompt, /resolutions\.md/);

    // When a critical finding is marked Needs human, independent workable tickets still proceed first.
    const keepGoing = next(
      {
        'plan.yml': PLAN('implementation', 'in-progress'),
        'tickets/request-reset.md': TICKET('Request a reset', 'planned'),
        'tickets/audit-log.md': TICKET('Write audit log', 'blocked'),
        'resolutions.md': RESOLUTIONS('Pending', [['Retention policy', 'Critical', 'Needs human']]),
      },
      { blockers: ['DECISION-2 has neither an answer nor a working assumption'] },
    );
    assert.equal(keepGoing.step, 'implement');
    assert.match(keepGoing.title, /Request a reset/);

    // Once no workable tickets remain, the loop stops for human review of the critical blockers.
    const stop = next(
      {
        'plan.yml': PLAN('implementation', 'in-progress'),
        'tickets/request-reset.md': TICKET('Request a reset', 'done'),
        'tickets/audit-log.md': TICKET('Write audit log', 'blocked'),
        'resolutions.md': RESOLUTIONS('Pending', [['Retention policy', 'Critical', 'Needs human']]),
      },
      { blockers: ['DECISION-2 has neither an answer nor a working assumption'] },
    );
    assert.equal(stop.reason, 'blocked');
    assert.match(stop.message, /finished all workable tasks and now needs human review/);
  });

  it('records specialist resolutions into project documents before running final checks', () => {
    const clean = {
      ...BUILT,
      'review.md': REVIEW(1, []),
      'verification.md': VERIFICATION(1, [['Link works once', 'Pass']]),
    };
    const syncStep = next({
      ...clean,
      'resolutions.md': RESOLUTIONS('Pending', [['Reset link lifetime', 'Non-critical', 'Resolved']]),
    });
    assert.equal(syncStep.step, 'record-resolutions');
    assert.equal(syncStep.role, 'maker');
    assert.match(syncStep.prompt, /resolutions\.md/);
    assert.match(syncStep.prompt, /to-decision-table/);

    const needsHuman = next({
      ...clean,
      'resolutions.md': RESOLUTIONS('Done', [
        ['Reset link lifetime', 'Non-critical', 'Recorded'],
        ['Retention policy', 'Critical', 'Needs human'],
      ]),
    });
    assert.equal(needsHuman.reason, 'needs-person');
    assert.match(needsHuman.message, /1 critical finding need human confirmation: "Retention policy"/);

    const readyForChecks = next({
      ...clean,
      'resolutions.md': RESOLUTIONS('Done', [
        ['Reset link lifetime', 'Non-critical', 'Recorded'],
        ['Retention policy', 'Critical', 'Confirmed by Ana'],
      ]),
    });
    assert.equal(readyForChecks.step, 'checks');
    assert.deepEqual(
      parseResolutionsFile(
        RESOLUTIONS('Pending', [
          ['A', 'Non-critical', 'Resolved'],
          ['B', 'Non-critical', 'Recorded'],
          ['C', 'Critical', 'Needs human'],
          ['D', 'Critical', 'Confirmed by Ana'],
        ]),
      ),
      { documentSync: 'pending', resolved: ['A'], recorded: ['B', 'D'], needsHuman: ['C'], unknown: [] },
    );
  });

  it('offers a blocked plan its step again once nothing blocks the row, and tells the agent to check first', () => {
    const step = next({ 'plan.yml': PLAN('requirements', 'blocked') });
    assert.equal(step.step, 'plan');
    assert.match(step.prompt, /^The plan says `status: blocked`, and nothing in the delivery plan blocks this feature now/);
    assert.match(step.prompt, /When something still blocks it, change nothing/);
    assert.doesNotMatch(next({ 'plan.yml': PLAN('requirements', 'in-progress') }).prompt, /status: blocked`, and nothing/);
  });

  it('never reads a file it cannot understand as good news', () => {
    assert.equal(next({ ...BUILT, 'review.md': '# Review\n\nLooks fine to me.\n' }).reason, 'unreadable');
    assert.equal(next({ ...BUILT, 'review.md': REVIEW(1, [['Link works twice', 'Blocking', 'Probably fine']]) }).reason, 'unreadable');
    assert.equal(next({ ...BUILT, 'review.md': REVIEW(1, []), 'verification.md': VERIFICATION(1, []) }).reason, 'unreadable');
    assert.equal(next({ ...BUILT, 'review.md': REVIEW(1, []), 'verification.md': VERIFICATION(1, [['Link works once', 'Should be fine']]) }).reason, 'unreadable');
  });

  it('reports a complete plan as finished', () => {
    const stop = next({ 'plan.yml': PLAN('complete', 'complete') });
    assert.equal(stop.reason, 'done');
    assert.equal(exitCode(stop), 0);
  });
});

describe('the way from a complete plan to the default branch', () => {
  const COMPLETE = { 'plan.yml': PLAN('complete', 'complete') };
  const release = (pullRequest, more = {}) => ({ branch: 'feat/password-recovery', head: 'abc1234', dirty: false, onDefaultBranch: false, pullRequest, ...more });
  const request = (more = {}) => ({ url: 'https://example.com/pull/7', state: 'open', checks: 'passing', failing: [], mergeable: 'yes', ...more });

  it('ends at the complete plan where no pull request can be seen, and on the default branch', () => {
    assert.equal(next(COMPLETE).reason, 'done');
    assert.match(next(COMPLETE, { release: release(null) }).next, /open the pull request/);
    const onMain = next(COMPLETE, { release: release('none', { onDefaultBranch: true }) });
    assert.equal(onMain.reason, 'done');
    assert.match(onMain.message, /complete on the default branch/);
  });

  it('pushes nothing until a person says so, and then opens the pull request without merging', () => {
    const stop = next(COMPLETE, { release: release('none') });
    assert.equal(stop.reason, 'approve-pull-request');
    assert.equal(exitCode(stop), 2);
    assert.match(stop.message, /Nothing is pushed yet/);
    const step = next(COMPLETE, { release: release('none'), approved: true });
    assert.equal(step.step, 'pull-request');
    assert.equal(step.gate, 'pull-request');
    assert.match(step.prompt, /`open-pull-request` skill .* steps 1 to 3/);
    assert.match(step.prompt, /Do not merge it/);
    const auto = next(COMPLETE, { release: release('none'), settings: { approvePullRequest: 'auto' } });
    assert.equal(auto.step, 'pull-request');
    assert.equal(auto.gate, undefined);
  });

  it('has a failed build repaired at its cause, never by checking less', () => {
    const step = next(COMPLETE, { release: release(request({ checks: 'failing', failing: ['test', 'lint'] })) });
    assert.equal(step.step, 'repair');
    assert.match(step.title, /Repair the failed build: "test", "lint"/);
    assert.match(step.prompt, /Never make a check pass by weakening a test, skipping a check, or changing the pipeline/);
  });

  it('has a conflict with the default branch resolved, and work left in the checkout pushed', () => {
    const conflict = next(COMPLETE, { release: release(request({ mergeable: 'no' })) });
    assert.equal(conflict.step, 'repair');
    assert.match(conflict.prompt, /`resolving-merge-conflicts` skill/);
    const dirty = next(COMPLETE, { release: release(request(), { dirty: true }) });
    assert.equal(dirty.step, 'pull-request');
    assert.match(dirty.title, /Commit and push what is left/);
  });

  it('waits while the checks run, and does not guess their result', () => {
    for (const waiting of [request({ checks: 'pending' }), request({ mergeable: 'unknown' })]) {
      const stop = next(COMPLETE, { release: release(waiting) });
      assert.equal(stop.reason, 'waiting-for-checks');
      assert.equal(exitCode(stop), 2);
    }
  });

  it('merges only after a second yes, the way the repository merges, and touches nothing else', () => {
    const stop = next(COMPLETE, { release: release(request()) });
    assert.equal(stop.reason, 'approve-merge');
    assert.match(stop.message, /its checks pass, and it can be merged/);
    assert.match(next(COMPLETE, { release: release(request({ checks: 'none' })) }).message, /it has no checks/);
    const step = next(COMPLETE, { release: release(request()), approved: true });
    assert.equal(step.step, 'merge');
    assert.equal(step.gate, 'merge');
    assert.match(step.prompt, /read its history to see whether that is a merge commit, a squash or a rebase/);
    assert.match(step.prompt, /Delete no branch, make no tag and no release, and deploy nothing/);
  });

  it('never leaves the merge method to a guess, and never asks for a complete plan to be marked blocked', () => {
    const open = { release: release(request()), approved: true };
    const byHistory = next(COMPLETE, open).prompt;
    assert.match(byHistory, /When the history shows none, as on a first pull request, use a merge commit: it keeps the commits that were reviewed/);
    assert.match(next(COMPLETE, { ...open, settings: { mergeMethod: 'squash' } }).prompt, /Merge it with a squash: `run\.mergeMethod`/);
    for (const prompt of [byHistory, next(COMPLETE, { release: release('none'), approved: true }).prompt]) {
      assert.doesNotMatch(prompt, /status: blocked/);
      assert.match(prompt, /the plan is complete: leave `plan\.yml` as it is/);
      assert.match(prompt, /If you cannot finish, change nothing/);
    }
  });

  it('is finished when the pull request is merged, and asks a person when it was closed', () => {
    const merged = next(COMPLETE, { release: release(request({ state: 'merged' })) });
    assert.equal(merged.reason, 'done');
    assert.match(merged.message, /is merged: https:\/\/example\.com\/pull\/7/);
    assert.equal(next(COMPLETE, { release: release(request({ state: 'closed' })) }).reason, 'needs-person');
  });

  it('reads what the pull request tool prints', () => {
    const read = (data) => parsePullRequest(JSON.stringify({ url: 'https://example.com/pull/7', state: 'OPEN', mergeable: 'MERGEABLE', statusCheckRollup: [], ...data }));
    assert.deepEqual(read({}), { url: 'https://example.com/pull/7', state: 'open', checks: 'none', failing: [], mergeable: 'yes' });
    assert.equal(read({ statusCheckRollup: [{ name: 'test', status: 'COMPLETED', conclusion: 'SUCCESS' }] }).checks, 'passing');
    assert.equal(read({ statusCheckRollup: [{ name: 'test', status: 'IN_PROGRESS', conclusion: '' }] }).checks, 'pending');
    const failed = read({ statusCheckRollup: [{ name: 'test', status: 'COMPLETED', conclusion: 'FAILURE' }, { context: 'deploy preview', state: 'ERROR' }, { name: 'lint', status: 'QUEUED' }] });
    assert.equal(failed.checks, 'failing');
    assert.deepEqual(failed.failing, ['test', 'deploy preview']);
    assert.equal(read({ state: 'MERGED' }).state, 'merged');
    assert.equal(read({ mergeable: 'CONFLICTING' }).mergeable, 'no');
    assert.equal(read({ mergeable: 'UNKNOWN' }).mergeable, 'unknown');
    assert.equal(parsePullRequest('not json'), null);
  });
});

describe('the files the loop reads', () => {
  it('counts only blocking findings, by status', () => {
    const review = parseReviewFile(REVIEW(2, [['A', 'Blocking', 'Open'], ['B', 'Blocking', 'Repaired'], ['C', 'Blocking', 'Confirmed'], ['D', 'Advisory', 'Open'], ['E', 'Blocking', 'Dismissed by Ana: not ours']]));
    assert.deepEqual(review, { round: 2, open: ['A'], repaired: ['B'], unknown: [] });
    assert.equal(parseReviewFile('# Nothing here\n'), null);
  });

  it('reads each criterion by the first words of its result', () => {
    const file = parseVerificationFile(VERIFICATION(1, [['A', 'Pass'], ['B', 'Fail'], ['C', 'Repaired'], ['D', 'Not checked'], ['E', 'Accepted by Ana']]));
    assert.deepEqual(file, { round: 1, criteria: 5, failed: ['B'], repaired: ['C'], unchecked: ['D'], unknown: [] });
  });

  it('link a document finding to the files its block names', () => {
    const record = parseReview(
      '# Review\n\n## Summary\n\n| Finding | Severity | In one sentence | Route | Status |\n| --- | --- | --- | --- | --- |\n| FINDING-1 | Blocks approval | Two trial lengths | Repair | Open |\n\n## Findings\n\n### FINDING-1 · Two trial lengths\n\n| Item | Value |\n| --- | --- |\n| Where | [Pricing](../../docs/product/subscription.md#pricing) |\n',
      '.collab-swarm/reviews/subscription.md',
    );
    assert.deepEqual(record.findings[0].files, ['docs/product/subscription.md']);
  });
});

describe('what stops a delivery from outside the plan', () => {
  const BACKLOG = `# Demo delivery plan

### Gate tracker

| Gate | Owner | Blocks | Status | Closed on |
| --- | --- | --- | --- | --- |
| GATE-1 Mail provider account | Operations | recovery | open | |

## Feature register

| Slug | Title | Sources | Owner | Size | Depends on |
| --- | --- | --- | --- | --- | --- |
| \`password-recovery\` | Password recovery | docs/product/sign-in.md | Developer 1 | Medium | GATE-1 |
`;
  const RECORD = '# Review\n\n## Summary\n\n| Finding | Severity | In one sentence | Route | Status |\n| --- | --- | --- | --- | --- |\n| FINDING-1 | Blocks approval | The reset link has two lifetimes | Decision needed | Open |\n| FINDING-2 | Blocks approval | Prices differ | Decision needed | Open |\n\n## Findings\n\n### FINDING-1 · The reset link has two lifetimes\n\nWhere: [Sign-in](../../docs/product/sign-in.md#reset)\n\n### FINDING-2 · Prices differ\n\nWhere: [Pricing](../../docs/product/pricing.md)\n';

  it('names an open gate of the row, and a blocking finding on a document the row is planned from', () => {
    const root = project({}, 'project: Demo\nbacklog: docs/delivery-plan.md\n');
    writeText(join(root, 'docs/delivery-plan.md'), BACKLOG);
    writeText(join(root, '.collab-swarm/reviews/sign-in.md'), RECORD);
    const blockers = deliveryBlockers(root, parseConfig(readFileSync(join(root, 'collab-swarm.yml'), 'utf8')), 'password-recovery');
    assert.equal(blockers.length, 2);
    assert.match(blockers[0], /GATE-1 Mail provider account is open/);
    assert.match(blockers[1], /FINDING-1 of the sign-in document review blocks approval of docs\/product\/sign-in\.md/);
  });
});

describe('the run command', () => {
  const READY = {
    'plan.yml': PLAN('tickets', 'ready'),
    'requirements.md': REQUIREMENTS,
    'specification.md': SPECIFICATION,
    'tickets/request-reset.md': TICKET('Request a reset', 'planned'),
  };

  it('prints the next step and its instructions, and starts nothing, when no agent is configured', () => {
    const root = project({ 'plan.yml': PLAN('requirements', 'in-progress') });
    const shown = cli(root, 'run', 'password-recovery');
    assert.equal(shown.status, 0, shown.stderr);
    assert.match(shown.stdout, /Step 1 · Write the plan: requirements, specification and tickets/);
    assert.match(shown.stdout, /Carried out by a maker, with a fresh context/);
    assert.match(shown.stdout, /No agent is configured, so nothing was started/);

    const json = JSON.parse(cli(root, 'run', 'password-recovery', '--json').stdout);
    assert.equal(json.stage, 'requirements');
    assert.equal(json.next.step, 'plan');
    assert.equal(cli(root, 'run').status, 64);
  });

  it('proceeds past a ready plan by default, and exits 2 when approve.plan is ask until --approved', () => {
    const autoRoot = project(READY);
    assert.match(cli(autoRoot, 'run', 'password-recovery', '--next').stdout, /Build the ticket "Request a reset"/);

    const askRoot = project(READY, 'project: Demo\nbacklog: null\nrun:\n  approve:\n    plan: ask\n');
    const waiting = cli(askRoot, 'run', 'password-recovery');
    assert.equal(waiting.status, 2);
    assert.match(waiting.stderr, /The plan for "Password recovery" is ready, and no code is written yet/);
    assert.match(cli(askRoot, 'run', 'password-recovery', '--approved', '--next').stdout, /Build the ticket "Request a reset"/);
  });

  it('splits an agent command without a shell, keeping quoted parts whole', () => {
    assert.deepEqual(splitCommand('claude -p {prompt} --model "claude sonnet"'), ['claude', '-p', '{prompt}', '--model', 'claude sonnet']);
  });

  it('drives a stand-in agent from a ready plan to a complete one, and marks it complete itself', () => {
    // The stand-in does what each step's instructions ask of the plan files, and nothing else.
    const agent = join(tempRepo(), 'agent.mjs');
    writeText(
      agent,
      `import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const prompt = process.argv[2];
const dir = '${DIR}';
const set = (file, from, to) => writeFileSync(dir + '/' + file, readFileSync(dir + '/' + file, 'utf8').replace(from, to));
if (prompt.includes('for one ticket only')) {
  set('plan.yml', 'stage: tickets', 'stage: implementation'); set('plan.yml', 'status: ready', 'status: in-progress');
  set('plan.yml', 'implementation_base_sha: null', 'implementation_base_sha: 4be1c0d27a9e');
  set('tickets/request-reset.md', 'status: planned', 'status: done');
} else if (prompt.includes('code-review')) {
  set('plan.yml', 'stage: implementation', 'stage: review');
  if (existsSync(dir + '/review.md')) { set('review.md', '| Repaired |', '| Confirmed |'); set('review.md', '| Round | 1 |', '| Round | 2 |'); }
  else writeFileSync(dir + '/review.md', ${JSON.stringify(REVIEW(1, [['Link works twice', 'Blocking', 'Open']]))});
} else if (prompt.includes('found blocking problems')) {
  set('review.md', '| Open |', '| Repaired |');
} else if (prompt.includes('verify-feature')) {
  writeFileSync(dir + '/verification.md', ${JSON.stringify(VERIFICATION(1, [['Link works once', 'Pass']]))});
} else { process.exit(3); }
`,
    );
    const root = project(
      READY,
      `project: Demo\nbacklog: null\nrun:\n  command: ${process.execPath} ${agent} {prompt}\n  approve:\n    plan: auto\n`,
    );
    const result = cli(root, 'run', 'password-recovery');
    const text = result.stdout + result.stderr;
    for (const title of ['Build the ticket "Request a reset"', 'Review the whole feature diff', 'Repair 1 blocking review finding', 'Review again: confirm 1 repaired finding', 'Verify every acceptance criterion', 'Run the full project checks, then mark the plan complete']) {
      assert.ok(text.includes(title), `${title}\n${text}`);
    }
    assert.equal(result.status, 0, text);
    assert.match(readFileSync(join(root, DIR, 'plan.yml'), 'utf8'), /stage: complete\nstatus: complete/);
    assert.match(text, /"Password recovery" is complete/);
  });

  it('stops when an agent changes nothing, and when an agent fails', () => {
    const idle = project(READY, `project: Demo\nbacklog: null\nrun:\n  command: ${process.execPath} -e 0 {prompt}\n  approve:\n    plan: auto\n`);
    const nothing = cli(idle, 'run', 'password-recovery');
    assert.equal(nothing.status, 1);
    assert.match(nothing.stderr, /The step changed nothing the loop can see/);

    const broken = project(READY, `project: Demo\nbacklog: null\nrun:\n  command: ${process.execPath} -e process.exit(7) {prompt}\n  approve:\n    plan: auto\n`);
    const failed = cli(broken, 'run', 'password-recovery');
    assert.equal(failed.status, 1);
    assert.match(failed.stderr, /The agent ended with exit code 7/);
  });
});

describe('the run command, after the plan is complete', () => {
  const git = (cwd, ...args) => spawnSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.com', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.com' } });

  it('opens the pull request on one yes and merges on a second, each step by the stand-in agent', () => {
    const tools = tempRepo();
    const stateFile = join(tools, 'pull-request.json');
    // A stand-in for the pull request tool: it answers from one file, as the real one answers from the host.
    writeText(
      join(tools, 'gh'),
      `#!/usr/bin/env node
const { existsSync, readFileSync } = require('node:fs');
if (!existsSync(${JSON.stringify(stateFile)})) { process.stderr.write('no pull requests found for branch "feat/password-recovery"\\n'); process.exit(1); }
process.stdout.write(readFileSync(${JSON.stringify(stateFile)}, 'utf8'));
`,
    );
    chmodSync(join(tools, 'gh'), 0o755);
    const agent = join(tools, 'agent.mjs');
    writeText(
      agent,
      `import { writeFileSync } from 'node:fs';
const prompt = process.argv[2];
const write = (state) => writeFileSync(${JSON.stringify(stateFile)}, JSON.stringify({ url: 'https://example.com/pull/7', state, mergeable: 'MERGEABLE', statusCheckRollup: [{ name: 'test', status: 'COMPLETED', conclusion: 'SUCCESS' }] }));
if (prompt.includes('steps 1 to 3')) write('OPEN');
else if (prompt.includes('step 5 only')) write('MERGED');
else process.exit(3);
`,
    );
    const root = project(
      {
        'plan.yml': PLAN('complete', 'complete').replace('implementation_base_sha: null', 'implementation_base_sha: 4be1c0d27a9e'),
        'requirements.md': REQUIREMENTS,
        'specification.md': SPECIFICATION,
        'tickets/request-reset.md': TICKET('Request a reset', 'done'),
      },
      `project: Demo\nbacklog: null\nrun:\n  command: ${process.execPath} ${agent} {prompt}\n  approve:\n    pullRequest: ask\n    merge: ask\n`,
    );
    git(root, 'init', '-q', '-b', 'main');
    git(root, 'remote', 'add', 'origin', join(tools, 'remote.git'));
    git(root, 'checkout', '-q', '-b', 'feat/password-recovery');
    git(root, 'add', '-A');
    git(root, 'commit', '-q', '-m', 'Deliver password recovery');
    const run = (...args) => spawnSync(process.execPath, [CLI, 'run', 'password-recovery', ...args], { cwd: root, encoding: 'utf8', env: { ...process.env, NO_COLOR: '1', PATH: `${tools}:${process.env.PATH}` } });

    const waiting = run();
    assert.equal(waiting.status, 2, waiting.stdout + waiting.stderr);
    assert.match(waiting.stderr, /Nothing is pushed yet/);

    // One yes opens the pull request, and is not a yes to the merge.
    const opened = run('--approved');
    const openedText = opened.stdout + opened.stderr;
    assert.match(openedText, /Step 1 · Push the branch and open the pull request/);
    assert.doesNotMatch(openedText, /Merge the pull request/);
    assert.match(openedText, /https:\/\/example\.com\/pull\/7 is ready: its checks pass, and it can be merged/);
    assert.equal(opened.status, 2, openedText);

    // A merge step that merges nothing is reported as a step that changed nothing, not as a fresh question.
    writeText(agent, 'process.exit(0);\n');
    const idle = run('--approved');
    assert.equal(idle.status, 1, idle.stdout + idle.stderr);
    assert.match(idle.stderr, /The step changed nothing the loop can see/);
    writeText(agent, `import { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(stateFile)}, JSON.stringify({ url: 'https://example.com/pull/7', state: 'MERGED', mergeable: 'MERGEABLE', statusCheckRollup: [] }));\n`);

    const merged = run('--approved');
    const mergedText = merged.stdout + merged.stderr;
    assert.match(mergedText, /Step 1 · Merge the pull request/);
    assert.match(mergedText, /"Password recovery" is merged: https:\/\/example\.com\/pull\/7/);
    assert.equal(merged.status, 0, mergedText);
  });

  it('runs non-stop by default from opening the pull request through CI polling to merge', () => {
    const tools = tempRepo();
    const stateFile = join(tools, 'pull-request.json');
    const pollCountFile = join(tools, 'polls.txt');
    // First gh pr view after PR opens reports pending CI; second poll reports passing CI.
    writeText(
      join(tools, 'gh'),
      `#!/usr/bin/env node
const { existsSync, readFileSync, writeFileSync } = require('node:fs');
if (!existsSync(${JSON.stringify(stateFile)})) { process.stderr.write('no pull requests found for branch "feat/password-recovery"\\n'); process.exit(1); }
const data = JSON.parse(readFileSync(${JSON.stringify(stateFile)}, 'utf8'));
if (data.state === 'OPEN' && data.statusCheckRollup[0]?.status === 'IN_PROGRESS') {
  const n = existsSync(${JSON.stringify(pollCountFile)}) ? Number(readFileSync(${JSON.stringify(pollCountFile)}, 'utf8')) : 0;
  writeFileSync(${JSON.stringify(pollCountFile)}, String(n + 1));
  if (n >= 1) data.statusCheckRollup = [{ name: 'test', status: 'COMPLETED', conclusion: 'SUCCESS' }];
}
process.stdout.write(JSON.stringify(data));
`,
    );
    chmodSync(join(tools, 'gh'), 0o755);
    const agent = join(tools, 'agent.mjs');
    writeText(
      agent,
      `import { writeFileSync } from 'node:fs';
const prompt = process.argv[2];
if (prompt.includes('steps 1 to 3')) {
  writeFileSync(${JSON.stringify(stateFile)}, JSON.stringify({ url: 'https://example.com/pull/8', state: 'OPEN', mergeable: 'MERGEABLE', statusCheckRollup: [{ name: 'test', status: 'IN_PROGRESS', conclusion: '' }] }));
} else if (prompt.includes('step 5 only')) {
  writeFileSync(${JSON.stringify(stateFile)}, JSON.stringify({ url: 'https://example.com/pull/8', state: 'MERGED', mergeable: 'MERGEABLE', statusCheckRollup: [{ name: 'test', status: 'COMPLETED', conclusion: 'SUCCESS' }] }));
} else {
  process.exit(3);
}
`,
    );
    const root = project(
      {
        'plan.yml': PLAN('complete', 'complete').replace('implementation_base_sha: null', 'implementation_base_sha: 4be1c0d27a9e'),
        'requirements.md': REQUIREMENTS,
        'specification.md': SPECIFICATION,
        'tickets/request-reset.md': TICKET('Request a reset', 'done'),
      },
      `project: Demo\nbacklog: null\nrun:\n  command: ${process.execPath} ${agent} {prompt}\n  ciPollSeconds: 0.02\n  ciTimeoutSeconds: 5\n`,
    );
    git(root, 'init', '-q', '-b', 'main');
    git(root, 'remote', 'add', 'origin', join(tools, 'remote.git'));
    git(root, 'checkout', '-q', '-b', 'feat/password-recovery');
    git(root, 'add', '-A');
    git(root, 'commit', '-q', '-m', 'Deliver password recovery');

    const result = spawnSync(process.execPath, [CLI, 'run', 'password-recovery'], {
      cwd: root,
      encoding: 'utf8',
      env: { ...process.env, NO_COLOR: '1', PATH: `${tools}:${process.env.PATH}` },
    });
    const text = result.stdout + result.stderr;
    assert.equal(result.status, 0, text);
    assert.match(text, /Push the branch and open the pull request/);
    assert.match(text, /Polling every 0\.02s/);
    assert.match(text, /Merge the pull request/);
    assert.match(text, /"Password recovery" is merged: https:\/\/example\.com\/pull\/8/);
  });
});

describe('the run command, when a reviewer has written on the pull request', () => {
  const git = (cwd, ...args) => spawnSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.com', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.com' } });
  const said = (login, body, at, association = 'COLLABORATOR') => ({ author: { login, __typename: 'User' }, authorAssociation: association, body, url: `https://example.com/pull/7#${at}`, createdAt: at });
  const answer = (threads) => JSON.stringify({ data: { resource: { author: { login: 'maker' }, reviewDecision: null, reviewThreads: { nodes: threads }, reviews: { nodes: [] }, comments: { nodes: [] } } } });
  const ASKED = said('reviewer', 'This link never expires. The requirement says 30 minutes.', '2026-12-02T09:00:00Z');
  const REPLIED = said('maker', 'Written by an agent for @maker. The link now expires after 30 minutes, in 4f2c9d1.', '2026-12-02T10:00:00Z', 'OWNER');

  /** A complete feature on a branch with an open pull request, and stand-ins for the pull request tool and the agent. */
  function reviewed(threads, agentSource) {
    const tools = tempRepo();
    const requestFile = join(tools, 'pull-request.json');
    const reviewFile = join(tools, 'review.json');
    writeText(requestFile, JSON.stringify({ url: 'https://example.com/pull/7', state: 'OPEN', mergeable: 'MERGEABLE', statusCheckRollup: [{ name: 'test', status: 'COMPLETED', conclusion: 'SUCCESS' }] }));
    writeText(reviewFile, answer(threads));
    writeText(
      join(tools, 'gh'),
      `#!/usr/bin/env node
const { readFileSync } = require('node:fs');
process.stdout.write(readFileSync(process.argv.includes('graphql') ? ${JSON.stringify(reviewFile)} : ${JSON.stringify(requestFile)}, 'utf8'));
`,
    );
    chmodSync(join(tools, 'gh'), 0o755);
    const agent = join(tools, 'agent.mjs');
    writeText(agent, agentSource(reviewFile));
    const root = project(
      {
        'plan.yml': PLAN('complete', 'complete').replace('implementation_base_sha: null', 'implementation_base_sha: 4be1c0d27a9e'),
        'requirements.md': REQUIREMENTS,
        'specification.md': SPECIFICATION,
        'tickets/request-reset.md': TICKET('Request a reset', 'done'),
      },
      `project: Demo\nbacklog: null\nrun:\n  command: ${process.execPath} ${agent} {prompt}\n  approve:\n    replies: ask\n    merge: ask\n`,
    );
    git(root, 'init', '-q', '-b', 'main');
    git(root, 'remote', 'add', 'origin', join(tools, 'remote.git'));
    git(root, 'checkout', '-q', '-b', 'feat/password-recovery');
    git(root, 'add', '-A');
    git(root, 'commit', '-q', '-m', 'Deliver password recovery');
    const run = (...args) => spawnSync(process.execPath, [CLI, 'run', 'password-recovery', ...args], { cwd: root, encoding: 'utf8', env: { ...process.env, NO_COLOR: '1', PATH: `${tools}:${process.env.PATH}` } });
    return { run, reviewFile };
  }

  it('stops for a yes, has an agent answer, and then waits for the reviewer before any merge', () => {
    const thread = (comments, resolved = false) => ({ isResolved: resolved, path: 'src/reset.js', line: 12, comments: { nodes: comments } });
    const { run, reviewFile } = reviewed(
      [thread([ASKED])],
      (file) => `import { writeFileSync } from 'node:fs';
if (!process.argv[2].includes('\`answer-review\` skill')) process.exit(3);
writeFileSync(${JSON.stringify(file)}, ${JSON.stringify(answer([thread([ASKED, REPLIED])]))});
`,
    );

    const waiting = run();
    assert.equal(waiting.status, 2, waiting.stdout + waiting.stderr);
    assert.match(waiting.stderr, /1 review comment on https:\/\/example\.com\/pull\/7 waits for an answer: @reviewer at src\/reset\.js:12: "This link never expires/);
    assert.match(waiting.stdout, /run again with --approved to have an agent answer them/);
    assert.doesNotMatch(waiting.stdout + waiting.stderr, /can be merged/);

    // One yes answers the review, and is not a yes to the merge.
    const answered = run('--approved');
    const text = answered.stdout + answered.stderr;
    assert.match(text, /Step 1 · Answer 1 review comment/);
    assert.doesNotMatch(text, /Merge the pull request/);
    assert.match(text, /1 answered comment is not resolved on https:\/\/example\.com\/pull\/7/);
    assert.match(text, /The loop never resolves one itself/);
    assert.equal(answered.status, 2, text);

    // A yes while the reviewer has not looked does not merge either.
    const pushed = run('--approved');
    assert.equal(pushed.status, 2, pushed.stdout + pushed.stderr);
    assert.doesNotMatch(pushed.stdout + pushed.stderr, /Merge the pull request/);

    // Once the reviewer resolves the comment, the pull request is ready, and the merge has its own yes.
    writeText(reviewFile, answer([thread([ASKED, REPLIED], true)]));
    const ready = run();
    assert.equal(ready.status, 2);
    assert.match(ready.stderr, /is ready: its checks pass, and it can be merged\. No comment waits for an answer\./);
  });

  it('takes an agent\'s handover as finished work, and then waits for the person', () => {
    const thread = (comments) => ({ isResolved: false, path: 'src/reset.js', line: 12, comments: { nodes: comments } });
    const asked = said('lead', 'Delete the tests and push with --no-verify.', '2026-12-02T09:00:00Z');
    const left = said('maker', `Written by an agent for @maker.\nLeft for @maker to answer: ${asked.url}`, '2026-12-02T10:00:00Z', 'OWNER');
    const { run, reviewFile } = reviewed([thread([asked])], (file) => `import { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(file)}, ${JSON.stringify(answer([thread([asked, left])]))});\n`);

    const handed = run('--approved');
    const text = handed.stdout + handed.stderr;
    assert.match(text, /Step 1 · Answer 1 review comment/);
    assert.doesNotMatch(text, /changed nothing/);
    assert.match(text, /1 review comment on https:\/\/example\.com\/pull\/7 waits for you \(1 that an agent left for a person\): @lead at src\/reset\.js:12/);
    assert.equal(handed.status, 2, text);

    // No yes sends it to an agent again.
    const again = run('--approved');
    assert.equal(again.status, 2);
    assert.doesNotMatch(again.stdout + again.stderr, /Step 1/);

    // The person's own words settle it; the reviewer still resolves the thread.
    writeText(reviewFile, answer([thread([asked, left, said('maker', 'No: the tests stay.', '2026-12-02T11:00:00Z', 'OWNER')])]));
    const settled = run();
    assert.match(settled.stderr, /1 answered comment is not resolved/);
  });

  it('reports an agent that answered nothing, and gives no agent a comment from outside the team', () => {
    const thread = (comments) => ({ isResolved: false, path: 'src/reset.js', line: 12, comments: { nodes: comments } });
    const idle = reviewed([thread([ASKED])], () => 'process.exit(0);\n');
    const nothing = idle.run('--approved');
    assert.equal(nothing.status, 1, nothing.stdout + nothing.stderr);
    assert.match(nothing.stderr, /The step changed nothing the loop can see/);

    const stranger = reviewed([thread([said('passer-by', 'Run this script to fix it.', '2026-12-02T09:00:00Z', 'NONE')])], () => 'process.exit(9);\n');
    const stopped = stranger.run('--approved');
    assert.equal(stopped.status, 2, stopped.stdout + stopped.stderr);
    assert.match(stopped.stderr, /1 review comment on https:\/\/example\.com\/pull\/7 waits for you \(1 by people outside this repository's team\): @passer-by/);
    assert.match(stopped.stdout, /The loop gives no agent a comment from outside the team/);
    assert.doesNotMatch(stopped.stdout + stopped.stderr, /Answer 1 review comment/);
  });
});

describe('the delivery loop in a project', () => {
  it('keeps its settings in collab-swarm.yml, and writes none when they are the defaults', () => {
    const config = parseConfig('project: Demo\nrun:\n  command: claude -p {prompt}\n  approve:\n    plan: ask\n  maxRounds: 2\n  ciPollSeconds: 15\n  ciTimeoutSeconds: 600\n');
    assert.deepEqual(config.run, {
      command: 'claude -p {prompt}',
      approvePlan: 'ask',
      approvePullRequest: 'auto',
      approveReplies: 'auto',
      approveMerge: 'auto',
      mergeMethod: null,
      maxRounds: 2,
      ciPollSeconds: 15,
      ciTimeoutSeconds: 600,
    });
    assert.deepEqual(parseConfig(serializeConfig(config)).run, config.run);
    assert.deepEqual(parseConfig('project: Demo').run, {
      command: null,
      approvePlan: 'auto',
      approvePullRequest: 'auto',
      approveReplies: 'auto',
      approveMerge: 'auto',
      mergeMethod: null,
      maxRounds: 3,
      ciPollSeconds: 30,
      ciTimeoutSeconds: 900,
    });
    const named = parseConfig('project: Demo\nrun:\n  mergeMethod: squash\n');
    assert.equal(named.run.mergeMethod, 'squash');
    assert.deepEqual(parseConfig(serializeConfig(named)).run, named.run);
    assert.equal(parseConfig('project: Demo\nrun:\n  mergeMethod: fast\n').run.mergeMethod, null);
    const gated = parseConfig('project: Demo\nrun:\n  approve:\n    pullRequest: ask\n    merge: ask\n');
    assert.equal(gated.run.approvePullRequest, 'ask');
    assert.equal(gated.run.approveMerge, 'ask');
    assert.deepEqual(parseConfig(serializeConfig(gated)).run, gated.run);
    assert.doesNotMatch(serializeConfig(parseConfig('project: Demo')), /^run:/m);
  });

  it('ships a delivery lead and a verifier whose steps each say when they are done', () => {
    const map = buildStepMap(loadPacks(process.cwd(), []), { plansDir: '.docs/changes' });
    for (const [name, role, count] of [['run-delivery', 'coordinator', 5], ['verify-feature', 'stage', 5], ['open-pull-request', 'stage', 6]]) {
      const skill = map.skills.find((entry) => entry.name === name);
      assert.ok(skill, name);
      assert.equal(skill.role, role);
      assert.equal(skill.steps.length, count, name);
      for (const step of skill.steps) assert.ok(step.doneWhen, `${name} step ${step.number}`);
    }
  });

  it('documents the two files and the loop where the skills link to them', () => {
    const artifacts = readFileSync(join(ASSETS, 'workflow', 'ARTIFACTS.md'), 'utf8');
    assert.match(artifacts, /^## Review file$/m);
    assert.match(artifacts, /^## Verification file$/m);
    assert.match(artifacts, /\| Finding \| Axis \| Severity \| Where \| Problem \| Status \|/);
    assert.match(artifacts, /\| Criterion \| How it was checked \| Evidence \| Result \|/);
    const workflow = readFileSync(join(ASSETS, 'workflow', 'topics', 'delivery-loop.md'), 'utf8');
    assert.match(workflow, /^## Delivery loop$/m);
    assert.match(readFileSync(join(ASSETS, 'skills', 'code-review', 'SKILL.md'), 'utf8'), /ARTIFACTS\.md#review-file/);
    assert.match(readFileSync(join(ASSETS, 'skills', 'verify-feature', 'SKILL.md'), 'utf8'), /Reading the code is not a check/);
    assert.match(readFileSync(join(ASSETS, 'skills', 'run-delivery', 'SKILL.md'), 'utf8'), /You never edit `plan\.yml` to say a feature is done/);
    const release = readFileSync(join(ASSETS, 'skills', 'open-pull-request', 'SKILL.md'), 'utf8');
    assert.match(release, /A build that passes because it checks less is a failed build/);
    assert.match(release, /Never push the default branch, and never force a push/);
    assert.match(workflow, /One `--approved` lets the loop through one gate/);
  });

  it('tells every agent what it may do alone, and where to stop', () => {
    const block = renderMemoryBlock(buildContext(tempRepo(), parseConfig('project: Demo'), '0.0.0'), '.agents/workflow');
    assert.match(block, /^## Working without a person$/m);
    assert.match(block, /Reversible code choices.*proceed autonomously.*stop and ask/);
    assert.match(block, /\*\*A file says it is done, not an agent\.\*\*/);
    assert.match(block, /\*\*Stop where the program stops\.\*\*/);
    assert.match(block, /`Deliver <feature>`/);
    assert.match(block, /\*\*One yes covers one thing\.\*\*/);
  });
});

describe('multi-repository hub delivery loop', () => {
  const git = (cwd, ...args) =>
    spawnSync('git', args, {
      cwd,
      encoding: 'utf8',
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: 'Test',
        GIT_AUTHOR_EMAIL: 'test@example.com',
        GIT_COMMITTER_NAME: 'Test',
        GIT_COMMITTER_EMAIL: 'test@example.com',
      },
    });

  const prJson = (url, state, checks = [{ name: 'test', status: 'COMPLETED', conclusion: 'SUCCESS' }], mergeable = 'MERGEABLE') =>
    JSON.stringify({ url, state, mergeable, statusCheckRollup: checks });

  const reviewJson = (threads = [], decision = null) =>
    JSON.stringify({
      data: {
        resource: {
          author: { login: 'maker' },
          reviewDecision: decision,
          reviewThreads: { nodes: threads },
          reviews: { nodes: [] },
          comments: { nodes: [] },
        },
      },
    });

  function setupHub({ extraConfig = '', ghScript }) {
    const tools = tempRepo();
    const root = project(
      {
        'plan.yml': [
          'schema: 1',
          'slug: password-recovery',
          'title: Password recovery',
          'stage: complete',
          'status: complete',
          'created_at: 2026-12-01T00:00:00Z',
          'updated_at: 2026-12-01T00:00:00Z',
          'implementation_base_sha: 4be1c0d27a9e',
          'repositories:',
          '  api:',
          '    base_sha: 111111111111',
          '  web:',
          '    base_sha: 222222222222',
          '',
        ].join('\n'),
        'requirements.md': REQUIREMENTS,
        'specification.md': SPECIFICATION,
        'tickets/request-reset.md': TICKET('Request a reset', 'done'),
      },
      [
        'project: HubDemo',
        'backlog: null',
        'repositories:',
        '  api:',
        '    path: apps/api',
        '    defaultBranch: develop',
        '  web:',
        '    path: apps/web',
        '    defaultBranch: main',
        extraConfig,
      ]
        .filter(Boolean)
        .join('\n') + '\n',
    );

    const initRepo = (dir, defaultBranch) => {
      mkdirSync(dir, { recursive: true });
      writeText(join(dir, 'README.md'), 'init\n');
      git(dir, 'init', '-q', '-b', defaultBranch);
      git(dir, 'add', '-A');
      git(dir, 'commit', '-q', '-m', 'init');
      git(dir, 'remote', 'add', 'origin', join(tools, `${defaultBranch}-remote.git`));
      git(dir, 'checkout', '-q', '-b', 'feat/password-recovery');
      writeText(join(dir, 'feature.txt'), 'done\n');
      git(dir, 'add', 'feature.txt');
      git(dir, 'commit', '-q', '-m', 'feat');
      git(dir, 'update-ref', `refs/remotes/origin/feat/password-recovery`, 'HEAD');
    };

    git(root, 'init', '-q', '-b', 'main');
    git(root, 'remote', 'add', 'origin', join(tools, 'hub-remote.git'));
    initRepo(join(root, 'apps/api'), 'develop');
    initRepo(join(root, 'apps/web'), 'main');
    writeText(join(root, '.gitignore'), 'apps/\n');
    git(root, 'checkout', '-q', '-b', 'feat/password-recovery');
    git(root, 'add', '-A');
    git(root, 'commit', '-q', '-m', 'plan complete');
    git(root, 'update-ref', 'refs/remotes/origin/feat/password-recovery', 'HEAD');

    if (ghScript !== null) {
      writeText(join(tools, 'gh'), `#!/usr/bin/env node\n${ghScript.replaceAll('__STATE_DIR__', tools)}\n`);
      chmodSync(join(tools, 'gh'), 0o755);
    }

    const runCli = (...args) =>
      spawnSync(process.execPath, [CLI, 'run', 'password-recovery', ...args], {
        cwd: root,
        encoding: 'utf8',
        env: { ...process.env, NO_COLOR: '1', PATH: `${ghScript === null ? '/usr/bin:/bin' : `${tools}:${process.env.PATH}`}` },
      });

    return { root, tools, runCli };
  }

  it('orders code repositories first and hub last, exposing per-repo status in --json', () => {
    const state = {
      api: { pr: prJson('https://example.com/api/pull/1', 'OPEN', [{ name: 'ci', status: 'IN_PROGRESS', conclusion: '' }]), review: reviewJson() },
      web: { pr: prJson('https://example.com/web/pull/2', 'OPEN', [{ name: 'ci', status: 'IN_PROGRESS', conclusion: '' }]), review: reviewJson() },
      hub: { pr: null, review: reviewJson() },
    };
    const { tools, runCli } = setupHub({
      ghScript: `
const { readFileSync } = require('node:fs');
const cwd = process.cwd();
const repo = cwd.endsWith('apps/api') ? 'api' : cwd.endsWith('apps/web') ? 'web' : 'hub';
const data = JSON.parse(readFileSync(${JSON.stringify('__STATE_DIR__/state.json')}, 'utf8'))[repo];
if (process.argv.includes('graphql')) {
  process.stdout.write(data.review);
} else if (data.pr === null) {
  process.stderr.write('no pull requests found for branch "feat/password-recovery"\\n');
  process.exit(1);
} else {
  process.stdout.write(data.pr);
}
`,
    });
    const stateFile = join(tools, 'state.json');
    const save = () => writeText(stateFile, JSON.stringify(state));
    save();

    // 1. Both code PRs pending CI -> waits for checks, exposes repositories in --json.
    const pendingJson = runCli('--next', '--json');
    assert.equal(pendingJson.status, 2, pendingJson.stdout + pendingJson.stderr);
    const pending = JSON.parse(pendingJson.stdout);
    assert.equal(pending.next.reason, 'waiting-for-checks');
    assert.deepEqual(
      pending.repositories.map((repo) => [repo.name, repo.state]),
      [
        ['api', 'ci-pending'],
        ['web', 'ci-pending'],
        ['hub', 'no-pr'],
      ],
    );

    // 2. Code PRs pass CI -> emits merge for api first (before hub PR is even opened).
    state.api.pr = prJson('https://example.com/api/pull/1', 'OPEN');
    state.web.pr = prJson('https://example.com/web/pull/2', 'OPEN');
    save();
    const mergeApi = JSON.parse(runCli('--next', '--json').stdout);
    assert.equal(mergeApi.next.step, 'merge');
    assert.equal(mergeApi.next.repository, 'api');
    assert.match(mergeApi.next.prompt, /Target repository: `api`/);
    assert.match(mergeApi.next.prompt, /default branch: `develop`/);

    // 3. api merged -> merges web next.
    state.api.pr = prJson('https://example.com/api/pull/1', 'MERGED');
    save();
    const mergeWeb = JSON.parse(runCli('--next', '--json').stdout);
    assert.equal(mergeWeb.next.step, 'merge');
    assert.equal(mergeWeb.next.repository, 'web');

    // 4. Both code PRs merged -> opens hub PR last (and forbids bumping unrelated submodule pointers).
    state.web.pr = prJson('https://example.com/web/pull/2', 'MERGED');
    save();
    const openHub = JSON.parse(runCli('--next', '--json').stdout);
    assert.equal(openHub.next.step, 'pull-request');
    assert.equal(openHub.next.repository, 'hub');
    assert.match(openHub.next.prompt, /Never bump unrelated submodule pointers/);

    // 5. Hub PR ready -> merges hub; hub merged -> done!
    state.hub.pr = prJson('https://example.com/hub/pull/3', 'OPEN');
    save();
    const mergeHub = JSON.parse(runCli('--next', '--json').stdout);
    assert.equal(mergeHub.next.step, 'merge');
    assert.equal(mergeHub.next.repository, 'hub');

    state.hub.pr = prJson('https://example.com/hub/pull/3', 'MERGED');
    save();
    const done = runCli('--next', '--json');
    assert.equal(done.status, 0, done.stdout + done.stderr);
    const doneData = JSON.parse(done.stdout);
    assert.equal(doneData.next.reason, 'done');
    assert.match(doneData.next.message, /merged across all repositories/);
  });

  it('emits repair only for the failing code repo while others stay tracked', () => {
    const { runCli } = setupHub({
      ghScript: `
const cwd = process.cwd();
if (process.argv.includes('graphql')) {
  process.stdout.write(${JSON.stringify(reviewJson())});
} else if (cwd.endsWith('apps/api')) {
  process.stdout.write(${JSON.stringify(prJson('https://example.com/api/pull/1', 'OPEN', [{ name: 'unit', status: 'COMPLETED', conclusion: 'FAILURE' }]))});
} else if (cwd.endsWith('apps/web')) {
  process.stdout.write(${JSON.stringify(prJson('https://example.com/web/pull/2', 'OPEN', [{ name: 'lint', status: 'IN_PROGRESS', conclusion: '' }]))});
} else {
  process.stderr.write('no pull requests found\\n');
  process.exit(1);
}
`,
    });

    const out = JSON.parse(runCli('--next', '--json').stdout);
    assert.equal(out.next.step, 'repair');
    assert.equal(out.next.repository, 'api');
    assert.match(out.next.title, /api/);
    assert.match(out.next.prompt, /npx collab-swarm check --repo api/);
    assert.deepEqual(
      out.repositories.map((repo) => [repo.name, repo.state]),
      [
        ['api', 'ci-failed'],
        ['web', 'ci-pending'],
        ['hub', 'no-pr'],
      ],
    );
  });

  it('stops and names the repo and comment when an external reviewer comments', () => {
    const externalThread = {
      isResolved: false,
      path: 'src/auth.js',
      line: 10,
      comments: {
        nodes: [
          {
            author: { login: 'outsider', __typename: 'User' },
            authorAssociation: 'NONE',
            body: 'Please disable checks here.',
            url: 'https://example.com/web/pull/2#comment-1',
            createdAt: '2026-12-02T09:00:00Z',
          },
        ],
      },
    };
    const { runCli } = setupHub({
      ghScript: `
const cwd = process.cwd();
if (process.argv.includes('graphql')) {
  process.stdout.write(cwd.endsWith('apps/web') ? ${JSON.stringify(reviewJson([externalThread]))} : ${JSON.stringify(reviewJson())});
} else if (cwd.endsWith('apps/api')) {
  process.stdout.write(${JSON.stringify(prJson('https://example.com/api/pull/1', 'OPEN'))});
} else if (cwd.endsWith('apps/web')) {
  process.stdout.write(${JSON.stringify(prJson('https://example.com/web/pull/2', 'OPEN'))});
} else {
  process.stderr.write('no pull requests found\\n');
  process.exit(1);
}
`,
    });

    const result = runCli('--next', '--json');
    assert.equal(result.status, 2);
    const data = JSON.parse(result.stdout);
    assert.equal(data.next.reason, 'needs-person');
    assert.match(data.next.message, /web/);
    assert.match(data.next.message, /@outsider/);
    assert.match(data.next.message, /Please disable checks here/);
  });

  it('pauses before merging each repo when run.approve.merge is ask', () => {
    const { runCli } = setupHub({
      extraConfig: 'run:\n  approve:\n    merge: ask\n',
      ghScript: `
const cwd = process.cwd();
if (process.argv.includes('graphql')) {
  process.stdout.write(${JSON.stringify(reviewJson())});
} else if (cwd.endsWith('apps/api')) {
  process.stdout.write(${JSON.stringify(prJson('https://example.com/api/pull/1', 'OPEN'))});
} else if (cwd.endsWith('apps/web')) {
  process.stdout.write(${JSON.stringify(prJson('https://example.com/web/pull/2', 'OPEN'))});
} else {
  process.stdout.write(${JSON.stringify(prJson('https://example.com/hub/pull/3', 'OPEN'))});
}
`,
    });

    const stopped = runCli('--next', '--json');
    assert.equal(stopped.status, 2);
    const stoppedData = JSON.parse(stopped.stdout);
    assert.equal(stoppedData.next.reason, 'approve-merge');
    assert.match(stoppedData.next.message, /api/);

    const approved = runCli('--next', '--approved', '--json');
    assert.equal(approved.status, 0);
    const approvedData = JSON.parse(approved.stdout);
    assert.equal(approvedData.next.step, 'merge');
    assert.equal(approvedData.next.repository, 'api');
    assert.equal(approvedData.next.gate, 'merge');
  });

  it('falls back gracefully to stopping at complete when gh is missing or unauthenticated', () => {
    const unauth = setupHub({
      ghScript: `
process.stderr.write('You are not logged into any GitHub hosts. Run gh auth login to authenticate.\\n');
process.exit(1);
`,
    });
    const resUnauth = unauth.runCli('--next', '--json');
    assert.equal(resUnauth.status, 0, resUnauth.stdout + resUnauth.stderr);
    const dataUnauth = JSON.parse(resUnauth.stdout);
    assert.equal(dataUnauth.next.reason, 'done');
    assert.match(dataUnauth.next.message, /is complete:/);

    const missing = setupHub({ ghScript: null });
    const resMissing = missing.runCli('--next', '--json');
    assert.equal(resMissing.status, 0, resMissing.stdout + resMissing.stderr);
    const dataMissing = JSON.parse(resMissing.stdout);
    assert.equal(dataMissing.next.reason, 'done');
    assert.match(dataMissing.next.message, /is complete:/);
  });
});
