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
  const dir = mkdtempSync(join(tmpdir(), 'collab-swarm-release-'));
  scratch.push(dir);
  return dir;
};
after(() => scratch.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const env = { ...process.env, NO_COLOR: '1' };
const cli = (cwd, ...args) => spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8', env });
const asset = (...parts) => readFileSync(join(ASSETS, ...parts), 'utf8');
const SKILL = asset('skills', 'release', 'SKILL.md');

describe('release', () => {
  it('is a skill with seven steps that each say when they are done', () => {
    const map = buildStepMap(loadPacks(process.cwd(), []), { plansDir: '.docs/changes' });
    const skill = map.skills.find((entry) => entry.name === 'release');
    assert.equal(skill.role, 'stage');
    assert.deepEqual(skill.steps.map((step) => step.number), [1, 2, 3, 4, 5, 6, 7]);
    for (const step of skill.steps) assert.ok(step.doneWhen, `step ${step.number}`);
  });

  it('reads the method from the last release, and records a first one as a decision', () => {
    assert.match(SKILL, /Do not bring a release method with you/);
    assert.match(SKILL, /Search the repository for the current version number/);
    assert.match(SKILL, /Whether pushing a tag publishes a package, builds an installer or deploys/);
    assert.match(SKILL, /record it as a row of the decision table with `to-decision-table`/);
  });

  it('does not release from a branch, from work that is not committed, or past a failing check', () => {
    assert.match(SKILL, /Never release from a branch, or with work that is not committed/);
    assert.match(SKILL, /`npx collab-swarm guard --checks`/);
    assert.match(SKILL, /A release is not the place to repair a failing check/);
    assert.match(SKILL, /A check that could not be run is said so\. It is never counted as passed/);
    assert.match(SKILL, /List the files inside and compare them with the last release/);
  });

  it('writes the notes from the records, and reads a commit for what it changes', () => {
    assert.match(SKILL, /Build the list from the records, never from memory/);
    assert.match(SKILL, /Compare the commits with the change log, in both directions/);
    assert.match(SKILL, /Read what each commit changes, not only its message/);
    for (const kind of ['Breaking', 'Added', 'Changed', 'Fixed', 'Internal']) assert.match(SKILL, new RegExp(`\\| \\*\\*${kind}\\*\\* \\|`), kind);
    assert.match(SKILL, /every breaking item says what the user must do/);
  });

  it('shows the whole plan before it changes anything, and a yes covers what was shown', () => {
    assert.match(SKILL, /Nothing is changed before the yes of step 4, in this checkout or outside it/);
    assert.match(SKILL, /\| \*\*The plan\*\* \| Every step from steps 5 to 7, in order/);
    assert.match(SKILL, /\*\*A yes covers the steps the user saw in the plan\*\*/);
    assert.match(SKILL, /as long as the plan holds no surprise about that step/);
    assert.match(SKILL, /given after the user was told in this conversation that the step publishes or deploys/);
    assert.match(SKILL, /the push of the tag is that step/);
    assert.match(SKILL, /A yes to "push the tag" from a user who was not told what the push starts does not cover it/);
    assert.match(SKILL, /When the push of the tag must wait for a yes, do not create the tag either/);
  });

  it('never moves a pushed tag, and looks before it tries a failed step again', () => {
    assert.match(SKILL, /\*\*A pushed tag is never moved or deleted\.\*\*/);
    assert.match(SKILL, /A tag that was never pushed may be made again/);
    assert.match(SKILL, /\*\*A tag is never made on a commit the checks did not pass on\.\*\*/);
    assert.match(SKILL, /Never run an outward step a second time without looking/);
    assert.match(SKILL, /On the commit that is on the default branch after the merge/);
  });

  it('leaves older versions as they are, and checks the release from outside', () => {
    assert.match(SKILL, /Leave every mention of an older version as it is/);
    assert.match(SKILL, /Every place that is left must be one you can explain/);
    assert.match(SKILL, /Get the release the way a user would, in a fresh directory outside this checkout/);
    assert.match(SKILL, /\| \*\*Waiting for you\*\* \|/);
    assert.match(SKILL, /"Prepared, not released"/);
    assert.match(SKILL, /The way the last release did it: the same heading form/);
  });

  it('carries what its first real release showed', () => {
    assert.match(SKILL, /Read the diff after the command: when it changed anything but the version, put that file back and change the line by hand/);
    assert.match(SKILL, /Compare the files you changed with the files the last release changed/);
    assert.match(SKILL, /Where users install straight from the tag, the tag publishes by itself, with no pipeline/);
    assert.match(SKILL, /or when users install straight from the tag, the push of the tag is that step/);
    assert.match(SKILL, /Report such a check as "could not be run as named", with the command you ran in its place/);
  });

  it('links only to places that exist', () => {
    const releases = asset('workflow', 'topics', 'releases-and-feedback.md');
    const repos = asset('workflow', 'topics', 'rule-sets-and-repositories.md');
    assert.match(releases, /^## Releases$/m);
    assert.match(repos, /^## Code repositories$/m);
    assert.match(SKILL, /topics\/releases-and-feedback\.md#releases/);
    assert.match(SKILL, /topics\/rule-sets-and-repositories\.md#code-repositories/);
    for (const name of ['to-decision-table', 'open-pull-request', 'wizard']) {
      assert.match(SKILL, new RegExp('`' + name + '`'), name);
      assert.ok(existsSync(join(ASSETS, 'skills', name, 'SKILL.md')), name);
    }
    assert.match(asset('skills', 'open-pull-request', 'SKILL.md'), /A release is made with the \[?`release`(?:\]\([^)]+\))? skill, when the user asks for one/);
  });

  it('is named in every agent guide', () => {
    const block = renderMemoryBlock(buildContext(tempRepo(), parseConfig('project: Demo'), '0.0.0'), '.agents/workflow');
    assert.match(block, /`Release <version>` \/ `What would the next release contain\?`/);
    assert.match(block, /publish\/deploy only on yes/);
  });

  it('is installed by init, and leaves the guard holding', () => {
    const root = tempRepo();
    spawnSync('git', ['init', '-q', '-b', 'main'], { cwd: root });
    assert.equal(cli(root, 'init', '--yes').status, 0);
    assert.ok(existsSync(join(root, '.agents', 'skills', 'release', 'SKILL.md')));
    const guard = cli(root, 'guard');
    assert.equal(guard.status, 0, guard.stdout + guard.stderr);
    const steps = cli(root, 'steps', 'release');
    assert.equal(steps.status, 0, steps.stderr);
    assert.match(steps.stdout, /Check the release from outside/);
  });
});
