import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { buildStepMap } from '../dist/core/steps.js';
import { Findings, validatePlan } from '../dist/core/validate.js';
import { parseConfig, serializeConfig } from '../dist/config.js';
import { HOOK_MARKER } from '../dist/commands/hooks.js';
import { loadPacks } from '../dist/packs.js';
import { buildContext } from '../dist/sync.js';
import { renderMemoryBlock } from '../dist/targets/memory.js';
import { writeText } from '../dist/util/fs.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const CLI = join(HERE, '..', 'dist', 'cli.js');
const ASSETS = join(HERE, '..', 'assets');

const scratch = [];
const tempRepo = () => {
  const dir = mkdtempSync(join(tmpdir(), 'collab-swarm-upkeep-'));
  scratch.push(dir);
  return dir;
};
after(() => scratch.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const env = { ...process.env, NO_COLOR: '1', GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.com', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.com' };
const cli = (cwd, ...args) => spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8', env });
const git = (cwd, ...args) => spawnSync('git', args, { cwd, encoding: 'utf8', env });

/** A project as `init` leaves it, in a Git checkout. */
function project() {
  const root = tempRepo();
  git(root, 'init', '-q', '-b', 'main');
  const made = cli(root, 'init', '--yes');
  assert.equal(made.status, 0, made.stderr);
  return root;
}

const sections = (names) => names.map((name) => `## ${name}\n\nSettled.\n`).join('\n');
const PLAN = `schema_version: 1
workflow_version: 1
feature: password-recovery
title: Password recovery
stage: complete
status: complete
sources_sha: null
implementation_base_sha: 4be1c0d27a9e
created_at: "2026-12-01T00:00:00Z"
updated_at: "2026-12-01T00:00:00Z"
`;
const FILES = {
  'plan.yml': PLAN,
  'requirements.md': `# Password recovery\n\n${sections(['Description', 'Sources', 'Scope', 'User stories', 'Acceptance criteria', 'Interfaces', 'Data and integrations', 'Quality constraints', 'Constraints and open questions'])}`,
  'specification.md': `# Password recovery\n\n${sections(['Approach', 'Architecture and domain', 'Data and integrations', 'State and lifecycle', 'Failure behaviour', 'Interface and interaction', 'Security, observability, and performance', 'Test plan', 'Compatibility, migration, and rollback', 'Risks and open questions'])}`,
  'tickets/request-reset.md': `---\ntitle: Request a reset\nstatus: done\ndepends_on: []\nskills: [tdd]\n---\n\n${sections(['Outcome', 'Requirements', 'Implementation', 'Tests', 'Done when'])}`,
};
const REVIEW = (status) => `# Review\n\n## Findings\n\n| Finding | Axis | Severity | Where | Problem | Status |\n| --- | --- | --- | --- | --- | --- |\n| Link works twice | Feature | Blocking | \`src/reset.ts\` | It is wrong. | ${status} |\n`;
const VERIFICATION = (result) => `# Verification\n\n## Criteria\n\n| Criterion | How it was checked | Evidence | Result |\n| --- | --- | --- | --- |\n| **Link works once** | Opened it twice | The second visit was refused. | ${result} |\n`;

function planErrors(extra) {
  const root = tempRepo();
  const dir = join(root, '.docs/changes/password-recovery');
  for (const [path, content] of Object.entries({ ...FILES, ...extra })) writeText(join(dir, path), content);
  const findings = new Findings(root);
  validatePlan(dir, loadPacks(root, []), findings, {});
  return findings.errors.map((finding) => `${finding.path}: ${finding.message}`);
}

describe('a complete plan', () => {
  it('validates as before when it has no review or verification file', () => {
    assert.deepEqual(planErrors({}), []);
  });

  it('validates when its files agree that the work is done', () => {
    assert.deepEqual(planErrors({ 'review.md': REVIEW('Confirmed'), 'verification.md': VERIFICATION('Pass') }), []);
    assert.deepEqual(planErrors({ 'review.md': REVIEW('Dismissed by Ana: not ours'), 'verification.md': VERIFICATION('Accepted by Ana') }), []);
  });

  it('does not validate while a blocking finding is open, or repaired and not confirmed', () => {
    for (const status of ['Open', 'Repaired']) {
      const errors = planErrors({ 'review.md': REVIEW(status) });
      assert.equal(errors.length, 1, status);
      assert.match(errors[0], /review\.md: the plan is complete, and 1 blocking finding is not confirmed: "Link works twice"/);
    }
  });

  it('does not validate while a criterion failed, was only repaired, or was never checked', () => {
    for (const result of ['Fail', 'Repaired', 'Not checked']) {
      const errors = planErrors({ 'verification.md': VERIFICATION(result) });
      assert.equal(errors.length, 1, result);
      assert.match(errors[0], /verification\.md: the plan is complete, and 1 acceptance criterion is neither passed nor accepted: "Link works once"/);
    }
    assert.match(planErrors({ 'verification.md': '# Verification\n\nAll good.\n' })[0], /has no criteria table/);
  });
});

describe('the guard', () => {
  it('holds in a project init has just set up', () => {
    const root = project();
    const result = cli(root, 'guard');
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /✓ Workflow contract: every plan follows it/);
    assert.match(result.stdout, /✓ Agent files: up to date/);
    assert.match(result.stdout, /✓ Documents: links, identifiers and decisions hold/);
    assert.match(result.stdout, /The guard holds/);
  });

  it('names what does not hold, and how to look closer', () => {
    const root = project();
    writeText(join(root, '.claude/workflow/WORKFLOW.md'), '# Edited by hand\n');
    writeText(join(root, 'docs/decisions.md'), `${readFileSync(join(root, 'docs/decisions.md'), 'utf8')}\nSee [the plan](nowhere.md).\n`);
    const result = cli(root, 'guard');
    assert.equal(result.status, 1);
    assert.match(result.stdout, /✗ Agent files: 1 file is stale/);
    assert.match(result.stdout, /\.claude\/workflow\/WORKFLOW\.md was edited by hand/);
    assert.match(result.stdout, /✗ Documents: 1 problem/);
    assert.match(result.stdout, /Look closer: npx collab-swarm sync/);
    assert.match(result.stderr, /The guard does not hold: agent files, documents/);

    const json = JSON.parse(cli(root, 'guard', '--json').stdout);
    assert.equal(json.ok, false);
    assert.deepEqual(json.parts.map((part) => [part.name, part.ok]), [['Workflow contract', true], ['Agent files', false], ['Documents', false]]);
  });

  it('looks at open document findings only when asked to', () => {
    const root = project();
    writeText(join(root, '.collab-swarm/reviews/check-in.md'), '# Review\n\n## Summary\n\n| Finding | Severity | In one sentence | Route | Status |\n| --- | --- | --- | --- | --- |\n| FINDING-1 | Blocks approval | Two trial lengths | Repair | Open |\n\n### FINDING-1 · Two trial lengths\n');
    assert.equal(cli(root, 'guard').status, 0);
    const result = cli(root, 'guard', '--reviews');
    assert.equal(result.status, 1);
    assert.match(result.stdout, /✗ Document reviews: 1 open finding blocks approval/);
  });

  it('runs the project checks with --checks', () => {
    const root = project();
    writeText(join(root, 'collab-swarm.yml'), `${readFileSync(join(root, 'collab-swarm.yml'), 'utf8').replace(/^checks:.*$/m, 'checks:\n  - name: broken\n    run: node -e "process.exit(1)"')}`);
    const result = cli(root, 'guard', '--checks');
    assert.equal(result.status, 1, result.stdout);
    assert.match(result.stdout, /✗ Project checks: at least one fails/);
  });
});

describe('the Git hooks', () => {
  it('are installed only when asked, run the guard, and are removed again', () => {
    const root = project();
    const hooks = join(root, '.git/hooks');
    assert.equal(existsSync(join(hooks, 'pre-commit')), false);
    assert.match(cli(root, 'hooks').stdout, /pre-commit not installed/);

    const installed = cli(root, 'hooks', 'install');
    assert.equal(installed.status, 0, installed.stderr);
    for (const [name, command] of [['pre-commit', 'collab-swarm guard\n'], ['pre-push', 'collab-swarm guard --checks\n']]) {
      const text = readFileSync(join(hooks, name), 'utf8');
      assert.ok(text.includes(HOOK_MARKER), name);
      assert.ok(text.endsWith(command), name);
      assert.ok(statSync(join(hooks, name)).mode & 0o100, `${name} can be run`);
    }
    assert.match(cli(root, 'hooks').stdout, /✓ pre-commit runs `npx collab-swarm guard`/);

    assert.equal(cli(root, 'hooks', 'remove').status, 0);
    assert.equal(existsSync(join(hooks, 'pre-commit')), false);
    assert.equal(existsSync(join(hooks, 'pre-push')), false);
  });

  it('never touch a hook another tool wrote, and say which line to add', () => {
    const root = project();
    const file = join(root, '.git/hooks/pre-commit');
    writeText(file, '#!/bin/sh\nnpx lint-staged\n');
    const installed = cli(root, 'hooks', 'install');
    assert.equal(installed.status, 0);
    assert.equal(readFileSync(file, 'utf8'), '#!/bin/sh\nnpx lint-staged\n');
    assert.match(installed.stderr, /pre-commit already exists and was not written by collab-swarm/);
    assert.match(installed.stdout, /npx collab-swarm guard \|\| exit 1/);
    assert.ok(existsSync(join(root, '.git/hooks/pre-push')));

    cli(root, 'hooks', 'remove');
    assert.equal(readFileSync(file, 'utf8'), '#!/bin/sh\nnpx lint-staged\n');
    assert.equal(existsSync(join(root, '.git/hooks/pre-push')), false);
  });

  it('follow the hooks directory Git is configured with', () => {
    const root = project();
    git(root, 'config', 'core.hooksPath', '.githooks');
    assert.equal(cli(root, 'hooks', 'install').status, 0);
    assert.ok(existsSync(join(root, '.githooks/pre-commit')));
    assert.equal(existsSync(join(root, '.git/hooks/pre-commit')), false);
  });

  it('installs and removes the optional post-checkout worktree hook only with --worktree', () => {
    const root = project();
    const hooks = join(root, '.git/hooks');
    assert.equal(cli(root, 'hooks', 'install').status, 0);
    assert.equal(existsSync(join(hooks, 'post-checkout')), false);

    const installed = cli(root, 'hooks', 'install', '--worktree');
    assert.equal(installed.status, 0, installed.stderr);
    const text = readFileSync(join(hooks, 'post-checkout'), 'utf8');
    assert.ok(text.includes(HOOK_MARKER));
    assert.match(text, /0000000000000000000000000000000000000000/);
    assert.ok(text.endsWith('collab-swarm pull --fresh\n'));
    assert.match(cli(root, 'hooks').stdout, /✓ post-checkout runs `npx collab-swarm pull --fresh` on new worktrees/);

    assert.equal(cli(root, 'hooks', 'remove').status, 0);
    assert.equal(existsSync(join(hooks, 'post-checkout')), false);
  });
});

describe('upkeep', () => {
  it('lists everything it looked at, and what needs looking after', () => {
    const root = project();
    const result = cli(root, 'upkeep');
    assert.equal(result.status, 0, result.stderr);
    for (const name of ['Workflow contract', 'Agent files', 'Documents', 'Document warnings', 'Document reviews', 'Rule sets', 'Delivery history', 'Git hooks']) {
      assert.ok(result.stdout.includes(name), name);
    }
    assert.match(result.stdout, /! Git hooks: pre-commit and pre-push do not run the guard in this checkout/);
    assert.match(result.stdout, /Next: npx collab-swarm hooks install/);
    assert.match(result.stdout, /No `upkeep:` commands are configured/);

    cli(root, 'hooks', 'install');
    const clear = cli(root, 'upkeep', '--check');
    assert.equal(clear.status, 0, clear.stdout);
    assert.match(clear.stdout, /Nothing needs looking after/);
  });

  it("runs the project's own commands, and reports a failing one as something to look at", () => {
    const root = project();
    cli(root, 'hooks', 'install');
    writeText(
      join(root, 'collab-swarm.yml'),
      `${readFileSync(join(root, 'collab-swarm.yml'), 'utf8')}upkeep:\n  - name: dependencies\n    run: node -e "console.log('left-pad 1.0.0 is behind 3.0.0'); process.exit(1)"\n  - name: security\n    run: node -e "process.exit(0)"\n  - name: not for this stack\n    run: node -e "process.exit(1)"\n    when: Cargo.toml\n`,
    );
    const result = cli(root, 'upkeep');
    assert.equal(result.status, 0);
    assert.match(result.stdout, /! dependencies: `node -e .*` ended with exit code 1/);
    assert.match(result.stdout, /left-pad 1\.0\.0 is behind 3\.0\.0/);
    assert.match(result.stdout, /✓ security: nothing to report/);
    assert.doesNotMatch(result.stdout, /not for this stack/);
    assert.match(result.stdout, /1 thing needs looking after/);

    assert.equal(cli(root, 'upkeep', '--check').status, 1);
    const json = JSON.parse(cli(root, 'upkeep', '--json').stdout);
    assert.equal(json.ok, false);
    assert.equal(json.items.find((item) => item.name === 'dependencies').state, 'attention');
  });

  it('keeps its commands in collab-swarm.yml', () => {
    const config = parseConfig('project: Demo\nupkeep:\n  - name: security\n    run: npm audit --audit-level=high\n    when: package.json\n');
    assert.deepEqual(config.upkeep, [{ name: 'security', run: 'npm audit --audit-level=high', when: 'package.json' }]);
    assert.deepEqual(parseConfig(serializeConfig(config)).upkeep, config.upkeep);
    assert.doesNotMatch(serializeConfig(parseConfig('project: Demo')), /^upkeep:/m);
  });

  it('has a skill that sorts what the report finds, and never upgrades a major version on its own', () => {
    const map = buildStepMap(loadPacks(process.cwd(), []), { plansDir: '.docs/changes' });
    const skill = map.skills.find((entry) => entry.name === 'upkeep');
    assert.equal(skill.role, 'stage');
    assert.deepEqual(skill.steps.map((step) => step.number), [1, 2, 3, 4, 5]);
    for (const step of skill.steps) assert.ok(step.doneWhen, `step ${step.number}`);
    const text = readFileSync(join(ASSETS, 'skills', 'upkeep', 'SKILL.md'), 'utf8');
    assert.match(text, /Never upgrade a major version here/);
    assert.match(text, /Tell the user at once, in the first line of the report/);
    assert.match(text, /topics\/rule-sets-and-repositories\.md#guard-hooks-and-upkeep/);
    assert.match(readFileSync(join(ASSETS, 'workflow', 'topics', 'rule-sets-and-repositories.md'), 'utf8'), /^## Guard, hooks and upkeep$/m);
  });

  it('is named in every agent guide, with the rule that a hook is not skipped', () => {
    const block = renderMemoryBlock(buildContext(tempRepo(), parseConfig('project: Demo'), '0.0.0'), '.agents/workflow');
    assert.match(block, /`Look after the repository`/);
    assert.match(block, /\*\*A hook is not skipped\.\*\* Never pass `--no-verify`/);
  });
});
