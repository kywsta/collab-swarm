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
  const dir = mkdtempSync(join(tmpdir(), 'collab-swarm-refactor-'));
  scratch.push(dir);
  return dir;
};
after(() => scratch.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const env = { ...process.env, NO_COLOR: '1' };
const cli = (cwd, ...args) => spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8', env });
const asset = (...parts) => readFileSync(join(ASSETS, ...parts), 'utf8');
const SKILL = asset('skills', 'refactor', 'SKILL.md');

describe('refactor', () => {
  it('is a skill the user reaches, with seven steps that each say when they are done', () => {
    const map = buildStepMap(loadPacks(process.cwd(), []), { plansDir: '.docs/changes' });
    const skill = map.skills.find((entry) => entry.name === 'refactor');
    assert.equal(skill.role, 'coordinator');
    assert.deepEqual(skill.steps.map((step) => step.number), [1, 2, 3, 4, 5, 6, 7]);
    for (const step of skill.steps) assert.ok(step.doneWhen, `step ${step.number}`);
  });

  it('does not start on a checkout that cannot show whether behaviour changed', () => {
    assert.match(SKILL, /Never refactor on top of work that is not committed/);
    assert.match(SKILL, /Nothing can show that behaviour stayed the same when a check already fails/);
    assert.match(SKILL, /Leave out the files a claimed feature or an open plan is changing/);
  });

  it('proposes a place only with evidence a reader can check', () => {
    assert.match(SKILL, /A candidate is a place where the structure has a cost\. Two kinds of evidence count/);
    assert.match(SKILL, /Code you would have written another way, with no cost you can show/);
    assert.match(SKILL, /\*\*Code that nothing needs\*\*.*Do not invent numbers/);
    assert.match(SKILL, /A difference between copies belongs in the proposal/);
    assert.match(SKILL, /evidence a reader can check: the commits, the places, the search, the rule, or the row/);
    const review = asset('skills', 'code-review', 'SKILL.md');
    for (const smell of ['Divergent Change', 'Shotgun Surgery', 'Duplicated Code', 'Speculative Generality', 'Mysterious Name']) {
      assert.match(SKILL, new RegExp(smell), smell);
      assert.match(review, new RegExp(`\\*\\*${smell}:\\*\\*`), smell);
    }
  });

  it('changes nothing before the user agrees to the list', () => {
    assert.match(SKILL, /Change nothing before the user agrees/);
    assert.match(SKILL, /The answer covers the candidates it names and no others/);
    assert.match(SKILL, /An agreement given before the evidence covers the candidate as the user described it/);
    assert.match(SKILL, /offer that skill\. Do not start it/);
    assert.match(SKILL, /nothing is pushed or merged/);
  });

  it('sends a design change, a public change and a correction somewhere else', () => {
    assert.match(SKILL, /Adds or removes a seam, moves code between layers.*`to-decision-table`/);
    assert.match(SKILL, /Changes something other programs rely on.*\| A plan\./);
    assert.match(SKILL, /Would correct something that looks wrong \| `investigate-defect`\. A refactoring corrects nothing/);
  });

  it('proves the tests would notice, and never bends them to fit', () => {
    assert.match(SKILL, /Make one break in \*\*every place the change will touch\*\*/);
    assert.match(SKILL, /One break that is caught says nothing about the other places/);
    assert.match(SKILL, /without changing a line of an existing test/);
    assert.match(SKILL, /commit them alone, before any change to the code/);
    assert.match(SKILL, /Record what the code does, not what it should do/);
    assert.match(SKILL, /Do not edit a test in the commit that changes the code it protects/);
    assert.match(SKILL, /Copies are merged only after they are shown to be the same/);
    assert.match(SKILL, /Nothing else rides along/);
    assert.match(SKILL, /A step that fails the checks is undone, not patched/);
  });

  it('collects four proofs, and has a checker judge that behaviour is unchanged', () => {
    for (const proof of ['The full checks pass', 'The tests were not bent to fit', 'The product answers as before', 'The public interface is the same']) {
      assert.match(SKILL, new RegExp(`\\| ${proof} \\|`), proof);
    }
    assert.match(SKILL, /have `code-review` run over the diff from the base, by an agent that did not make the change/);
    assert.match(SKILL, /`git diff <base> --numstat` on the test paths shows added lines only/);
    assert.match(SKILL, /compare the exit code, the standard output and the error output/);
    assert.match(SKILL, /\*\*behaviour is unchanged\*\*\. A finding that behaviour changed is blocking/);
  });

  it('links only to places that exist', () => {
    const maintenance = asset('workflow', 'topics', 'small-and-maintenance.md');
    const rulesets = asset('workflow', 'topics', 'rule-sets-and-repositories.md');
    const planning = asset('workflow', 'topics', 'feature-planning.md');
    assert.match(maintenance, /^## Refactoring$/m);
    assert.match(rulesets, /^## Rule sets$/m);
    assert.match(planning, /is a \[refactoring\]\(small-and-maintenance\.md#refactoring\)/);
    assert.match(asset('workflow', 'ARTIFACTS.md'), /^## Small change$/m);
    assert.ok(existsSync(join(ASSETS, 'workflow', 'templates', 'change.md')));
    assert.match(SKILL, /topics\/small-and-maintenance\.md#refactoring/);
    for (const name of ['codebase-design', 'code-review', 'investigate-defect', 'small-change', 'to-backlog', 'deliver-change', 'to-decision-table', 'to-rules', 'tdd']) {
      assert.match(SKILL, new RegExp('`' + name + '`'), name);
      assert.ok(existsSync(join(ASSETS, 'skills', name, 'SKILL.md')), name);
    }
  });

  it('is where its neighbours send a change to structure alone', () => {
    assert.match(asset('skills', 'small-change', 'SKILL.md'), /goes to `refactor`/);
    assert.match(asset('skills', 'tdd', 'SKILL.md'), /restructured with the `refactor` skill/);
  });

  it('is named in every agent guide, which counts an agreed refactoring as a contract', () => {
    const block = renderMemoryBlock(buildContext(tempRepo(), parseConfig('project: Demo'), '0.0.0'), '.agents/workflow');
    assert.match(block, /an agreed `refactor` list\./);
    assert.match(asset('skills', 'code-review', 'SKILL.md'), /For a refactoring, use the candidate the user agreed to from `refactor`/);
    assert.match(block, /`Clean up <area>` \/ `What should we refactor\?`/);
    assert.match(block, /unchanged tests/);
  });

  it('is installed by init, and leaves the guard holding', () => {
    const root = tempRepo();
    spawnSync('git', ['init', '-q', '-b', 'main'], { cwd: root });
    assert.equal(cli(root, 'init', '--yes').status, 0);
    assert.ok(existsSync(join(root, '.agents', 'skills', 'refactor', 'SKILL.md')));
    const guard = cli(root, 'guard');
    assert.equal(guard.status, 0, guard.stdout + guard.stderr);
    const steps = cli(root, 'steps', 'refactor');
    assert.equal(steps.status, 0, steps.stderr);
    assert.match(steps.stdout, /Make the safety net/);
  });
});
