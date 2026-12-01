import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  exitCode,
  nextStep,
  parseReviewFile,
  parseVerificationFile,
  readDeliveryState,
} from '../dist/core/delivery.js';
import { buildStepMap } from '../dist/core/steps.js';
import { parseConfig, serializeConfig } from '../dist/config.js';
import { parseReview } from '../dist/core/reviews.js';
import { deliveryBlockers, splitCommand } from '../dist/commands/run.js';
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

const DIR = '.docs/changes/password-recovery';

/** A project with one plan, in the state the files describe. */
function project(files = {}, config = 'project: Demo\nbacklog: null\n') {
  const root = tempRepo();
  writeText(join(root, 'collab-swarm.yml'), config);
  for (const [path, content] of Object.entries(files)) writeText(join(root, DIR, path), content);
  return root;
}

const SETTINGS = { command: null, approvePlan: 'ask', maxRounds: 3 };
const next = (files, options = {}) => {
  const root = project(files);
  return nextStep(readDeliveryState(root, '.docs/changes', 'password-recovery', options.blockers ?? []), {
    settings: { ...SETTINGS, ...(options.settings ?? {}) },
    planApproved: options.approved,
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

  it('stops for a gate, an open question or a blocking document finding, whatever the stage', () => {
    const stop = next({ 'plan.yml': PLAN('implementation', 'in-progress') }, { blockers: ['GATE-2 Customer API contract is open'] });
    assert.equal(stop.reason, 'blocked');
    assert.match(stop.message, /GATE-2 Customer API contract is open/);
    const waiting = next({ 'plan.yml': PLAN('requirements', 'blocked') }, { blockers: ['DECISION-2 has neither an answer nor a working assumption'] });
    assert.equal(waiting.reason, 'blocked');
    assert.match(waiting.message, /DECISION-2 has neither an answer/);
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

  it('exits 2 at a gate for a person, and goes on with --approved', () => {
    const root = project(READY);
    const waiting = cli(root, 'run', 'password-recovery');
    assert.equal(waiting.status, 2);
    assert.match(waiting.stderr, /The plan for "Password recovery" is ready, and no code is written yet/);
    assert.match(cli(root, 'run', 'password-recovery', '--approved', '--next').stdout, /Build the ticket "Request a reset"/);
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

describe('the delivery loop in a project', () => {
  it('keeps its settings in collab-swarm.yml, and writes none when they are the defaults', () => {
    const config = parseConfig('project: Demo\nrun:\n  command: claude -p {prompt}\n  approve:\n    plan: auto\n  maxRounds: 2\n');
    assert.deepEqual(config.run, { command: 'claude -p {prompt}', approvePlan: 'auto', maxRounds: 2 });
    assert.deepEqual(parseConfig(serializeConfig(config)).run, config.run);
    assert.deepEqual(parseConfig('project: Demo').run, { command: null, approvePlan: 'ask', maxRounds: 3 });
    assert.doesNotMatch(serializeConfig(parseConfig('project: Demo')), /^run:/m);
  });

  it('ships a delivery lead and a verifier whose steps each say when they are done', () => {
    const map = buildStepMap(loadPacks(process.cwd(), []), { plansDir: '.docs/changes' });
    for (const [name, role, count] of [['run-delivery', 'coordinator', 5], ['verify-feature', 'stage', 5]]) {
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
    const workflow = readFileSync(join(ASSETS, 'workflow', 'WORKFLOW.md'), 'utf8');
    assert.match(workflow, /^## Delivery loop$/m);
    assert.match(readFileSync(join(ASSETS, 'skills', 'code-review', 'SKILL.md'), 'utf8'), /ARTIFACTS\.md#review-file/);
    assert.match(readFileSync(join(ASSETS, 'skills', 'verify-feature', 'SKILL.md'), 'utf8'), /Reading the code is not a check/);
    assert.match(readFileSync(join(ASSETS, 'skills', 'run-delivery', 'SKILL.md'), 'utf8'), /You never edit `plan\.yml` to say a feature is done/);
  });

  it('tells every agent what it may do alone, and where to stop', () => {
    const block = renderMemoryBlock(buildContext(tempRepo(), parseConfig('project: Demo'), '0.0.0'), '.agents/workflow');
    assert.match(block, /^## Working without a person$/m);
    assert.match(block, /\| Do it without asking \| Stop and ask \|/);
    assert.match(block, /\*\*A file says it is done, not an agent\.\*\*/);
    assert.match(block, /\*\*Stop where the program stops\.\*\*/);
    assert.match(block, /`Deliver <feature>`/);
  });
});
