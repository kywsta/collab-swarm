import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { buildStepMap } from '../dist/core/steps.js';
import { parseConfig } from '../dist/config.js';
import { loadPacks } from '../dist/packs.js';
import { buildContext } from '../dist/sync.js';
import { renderMemoryBlock } from '../dist/targets/memory.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const CLI = join(HERE, '..', 'dist', 'cli.js');
const ASSETS = join(HERE, '..', 'assets');

const scratch = [];
const tempRepo = () => {
  const dir = mkdtempSync(join(tmpdir(), 'collab-swarm-defect-'));
  scratch.push(dir);
  return dir;
};
after(() => scratch.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const env = { ...process.env, NO_COLOR: '1' };
const cli = (cwd, ...args) => spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8', env });
const asset = (...parts) => readFileSync(join(ASSETS, ...parts), 'utf8');
const SKILL = asset('skills', 'investigate-defect', 'SKILL.md');

describe('investigate-defect', () => {
  it('is a skill the user reaches, with six steps that each say when they are done', () => {
    const map = buildStepMap(loadPacks(process.cwd(), []), { plansDir: '.docs/changes' });
    const skill = map.skills.find((entry) => entry.name === 'investigate-defect');
    assert.equal(skill.role, 'coordinator');
    assert.deepEqual(skill.steps.map((step) => step.number), [1, 2, 3, 4, 5, 6]);
    for (const step of skill.steps) assert.ok(step.doneWhen, `step ${step.number}`);
  });

  it('proposes no fix for a problem it did not see', () => {
    assert.match(SKILL, /See the problem yourself, in this session, before you read the code for causes/);
    assert.match(SKILL, /Never propose a fix for a problem you did not see/);
    assert.match(SKILL, /A problem that appears only sometimes is not reproduced until/);
  });

  it('sends a report that is really a decision away before any code is read', () => {
    assert.match(SKILL, /A source describes the behaviour the reporter calls wrong \| It is not a defect: the product does what was decided\..*`to-decision-table`/);
    assert.match(SKILL, /Two sources disagree about it \|.*`review-documents`/);
    assert.match(SKILL, /No source describes the behaviour, right or wrong \|.*`new-feature`/);
    assert.match(SKILL, /Take the first row that fits/);
    assert.match(SKILL, /To hand over is to end the investigation here/);
    assert.match(SKILL, /Start that skill only when the user agrees/);
    assert.match(SKILL, /Do not read the product code for causes yet/);
  });

  it('names a cause only when it explains the report, can be switched, and says why nothing caught it', () => {
    assert.match(SKILL, /It explains when the problem appears, and also when it does not/);
    assert.match(SKILL, /You made it appear and disappear in this session by changing only this place/);
    assert.match(SKILL, /You can name the missing test, the missing check, or the test that checked the wrong thing/);
    assert.match(SKILL, /search the repository for the same mistake in other places/);
  });

  it('changes no product code, and leaves the failing test for the commit that repairs it', () => {
    assert.match(SKILL, /this skill changes no product code/);
    assert.match(SKILL, /a probe, or the removal of one, must never destroy it/);
    assert.match(SKILL, /Run the test with the probe from step 4 that switched the problem off\. It passes/);
    assert.match(SKILL, /Undo the probe\. Run the test again\. It fails/);
    assert.match(SKILL, /`npx collab-swarm check --ci`, which changes no file/);
    assert.match(SKILL, /End with `git bisect reset`/);
    assert.match(SKILL, /Do not commit it alone/);
    assert.match(SKILL, /no product code was changed/);
  });

  it('sends damaged data and a privacy problem to the user first', () => {
    assert.match(SKILL, /Never repair stored data yourself: the owner decides how/);
    assert.match(SKILL, /Do not put the steps in a public issue or a public pull request/);
    assert.match(SKILL, /Whoever makes the repair runs the steps from step 2 again against the real product/);
    assert.match(SKILL, /any record that is no longer true/);
  });

  it('never lets a maker in the delivery loop pass its own repair', () => {
    assert.match(SKILL, /^## Inside the delivery loop$/m);
    assert.match(SKILL, /set nothing to `Pass` or `Confirmed`: the checker does that/);
  });

  it('links only to places that exist', () => {
    const maintenance = asset('workflow', 'topics', 'small-and-maintenance.md');
    const planning = asset('workflow', 'topics', 'feature-planning.md');
    const loop = asset('workflow', 'topics', 'delivery-loop.md');
    assert.match(maintenance, /^## Defects$/m);
    assert.match(loop, /^## Project checks$/m);
    assert.match(loop, /^## Delivery loop$/m);
    assert.match(SKILL, /topics\/small-and-maintenance\.md#defects/);
    assert.match(planning, /is a \[defect\]\(small-and-maintenance\.md#defects\)/);
    for (const name of ['small-change', 'deliver-change', 'to-backlog', 'to-decision-table', 'review-documents', 'new-feature', 'tdd']) {
      assert.match(SKILL, new RegExp('`' + name + '`'), name);
      assert.ok(existsSync(join(ASSETS, 'skills', name, 'SKILL.md')), name);
    }
  });

  it('is where its neighbours send a problem with no known cause', () => {
    assert.match(asset('skills', 'small-change', 'SKILL.md'), /`investigate-defect` comes first/);
    assert.match(asset('skills', 'quick-question', 'SKILL.md'), /hand it to `investigate-defect`/);
  });

  it('is named in every agent guide', () => {
    const block = renderMemoryBlock(buildContext(tempRepo(), parseConfig('project: Demo'), '0.0.0'), '.agents/workflow');
    assert.match(block, /`<X> is broken`/);
    assert.match(block, /`investigate-defect`: reproduce and prove with failing test/);
  });

  it('is installed by init, and leaves the guard holding', () => {
    const root = tempRepo();
    spawnSync('git', ['init', '-q', '-b', 'main'], { cwd: root });
    assert.equal(cli(root, 'init', '--yes').status, 0);
    assert.ok(existsSync(join(root, '.agents', 'skills', 'investigate-defect', 'SKILL.md')));
    const guard = cli(root, 'guard');
    assert.equal(guard.status, 0, guard.stdout + guard.stderr);
    const steps = cli(root, 'steps', 'investigate-defect');
    assert.equal(steps.status, 0, steps.stderr);
    assert.match(steps.stdout, /Reproduce it/);
  });
});
