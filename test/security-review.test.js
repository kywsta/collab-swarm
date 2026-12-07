import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { nextStep, parseReviewFile } from '../dist/core/delivery.js';
import { parseConfig } from '../dist/config.js';
import { buildStepMap } from '../dist/core/steps.js';
import { loadPacks } from '../dist/packs.js';
import { buildContext } from '../dist/sync.js';
import { renderMemoryBlock } from '../dist/targets/memory.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const ASSETS = join(HERE, '..', 'assets');
const asset = (...parts) => readFileSync(join(ASSETS, ...parts), 'utf8');
const SKILL = asset('skills', 'security-review', 'SKILL.md');

const scratch = [];
const tempRepo = () => {
  const dir = mkdtempSync(join(tmpdir(), 'collab-swarm-security-'));
  scratch.push(dir);
  return dir;
};
after(() => scratch.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

describe('the security-review skill', () => {
  it('is a review-role skill of the core pack, with six steps that each say when they are done', () => {
    const map = buildStepMap(loadPacks(process.cwd(), []), { plansDir: '.docs/changes' });
    const skill = map.skills.find((entry) => entry.name === 'security-review');
    assert.equal(skill.role, 'review');
    assert.deepEqual(skill.steps.map((step) => step.number), [1, 2, 3, 4, 5, 6]);
    for (const step of skill.steps) assert.ok(step.doneWhen, `step ${step.number}`);
    assert.deepEqual(map.skills.filter((entry) => entry.role === 'review').map((entry) => entry.name), ['security-review']);
  });

  it('says when a diff has nothing for it, and counts that as a result', () => {
    for (const touched of ['Who the caller is', 'What a caller may do', 'Money, or something done once', 'Personal data', 'Input from outside', 'Secrets and configuration', 'Dependencies']) {
      assert.match(SKILL, new RegExp(`\\| ${touched} \\|`), touched);
    }
    assert.match(SKILL, /say "nothing in this diff for a security review" in one line, with what the diff does touch, and stop\. That is a result/);
  });

  it('starts from what the project itself says must hold', () => {
    assert.match(SKILL, /Write the claims down before you read the code for faults/);
    assert.match(SKILL, /Each line of "what they must never be able to do" is a claim/);
    assert.match(SKILL, /\| Product requirements, `Data and privacy` \|/);
    assert.match(SKILL, /Say that they are yours and not the project's, and name the missing document in the report/);
    assert.match(asset('workflow', 'templates', 'product-requirements.md'), /\| Role \| What they do in the product \| What they must never be able to do \|/);
  });

  it('follows a claim to the side the user cannot change, for every way in, for this record', () => {
    assert.match(SKILL, /On the side the user cannot change\. A check in a screen, an app or a page is a courtesy to the user, not a check/);
    assert.match(SKILL, /One way in without it is enough to break the claim/);
    assert.match(SKILL, /A signed-in customer is not allowed to read every customer's order/);
    for (const kind of ['Who the caller is', 'What comes from outside', 'Money and things done once', 'Secrets', 'Personal data', 'What the product gives away', 'Limits', 'Configuration', 'Dependencies']) {
      assert.match(SKILL, new RegExp(`\\| ${kind} \\| `), kind);
    }
    assert.match(SKILL, /A fault that was there before the diff is reported apart, as older than this change/);
    assert.match(SKILL, /A diff stands on older code: the sign-in and the checks in front of the new lines\. Read those too/);
    assert.match(SKILL, /It stands in the way of the feature when the feature makes it reachable, or makes what it gives worse/);
    assert.match(SKILL, /A role, a price or a result that arrives in the request is the caller's word/);
  });

  it('counts a finding only with a path, and lets only a shown or traced one block', () => {
    assert.match(SKILL, /A finding is a path, not a pattern/);
    assert.match(SKILL, /\| `Shown` \|.*\| Yes \|/);
    assert.match(SKILL, /Also a path you showed only after placing a record by hand that no caller can create today/);
    assert.match(SKILL, /or its last step lies outside the repository, such as who reads a log/);
    assert.match(SKILL, /One finding for each cause/);
    assert.match(SKILL, /\| `Traced` \|.*\| Yes \|/);
    assert.match(SKILL, /\| `Suspected` \|.*\| No\./);
    assert.match(SKILL, /A list of patterns that might be dangerous is not a review/);
  });

  it('holds four limits while it proves something', () => {
    assert.match(SKILL, /\*\*Only a local copy\.\*\* The product started on this machine, with its sample data, is a local copy\. Never try anything against production, a shared test system, or a system that belongs to someone else/);
    assert.match(SKILL, /\*\*Before you run the product or its tests, read its settings and what it writes to its log when it starts\.\*\*/);
    assert.match(SKILL, /A product that prints its settings prints its secrets into your session/);
    assert.match(SKILL, /\*\*Change no code\.\*\*/);
    assert.match(SKILL, /\*\*Never print a secret\.\*\* Say where it is and what kind it is/);
    assert.match(SKILL, /\*\*Take nothing\.\*\*/);
  });

  it('sends an exposed secret to the user at once, and never accepts a risk itself', () => {
    assert.match(SKILL, /It must be replaced by a new one where it was issued: removing it from the file does not make it secret again, and it stays in the Git history/);
    assert.match(SKILL, /Only the owner decides\. It is a row in the decision table.*You never accept a risk yourself/);
    assert.match(SKILL, /\| \*\*First\*\* \| An exposed secret, and a fault that can be used today against the running product\. Where no person is present, "at once" means first in the report \|/);
    assert.match(SKILL, /Everyone who can read that place has it, the team included/);
  });

  it('gives the table of claims also when nothing was found, and says what it did not look at', () => {
    assert.match(SKILL, /A review that says only "no findings" cannot be told from a review that did not look/);
    assert.match(SKILL, /\| Claim \| Holds \| Where the code makes it true, or where it fails \|/);
    assert.match(SKILL, /\| \*\*Not looked at\*\* \|/);
    assert.match(SKILL, /`Holds` is `Yes`, `No`, `Not built`, or `Yes, while` with the condition it rests on/);
    assert.match(SKILL, /\| \*\*Steps of each proof\*\* \|/);
    assert.match(SKILL, /It is not a test by attack, and it does not replace one/);
  });

  it('does not write how to use a fault where anyone can read it', () => {
    assert.match(SKILL, /\| Anyone \| The title, the location and the severity\. Not the path, not the proof \| Everything \|/);
    assert.match(SKILL, /\*\*A title names the promise that is broken, not the way to break it\.\*\*/);
    assert.match(SKILL, /\*\*An exposed secret is not named in the file at all\*\* until the user says it is replaced\. Its place is the whole path/);
    assert.match(SKILL, /\*\*A failed claim gives its place and no reason\.\*\*/);
    assert.match(asset('workflow', 'ARTIFACTS.md'), /An exposed secret has no row at all until it is replaced/);
    assert.match(asset('workflow', 'ARTIFACTS.md'), /A security finding is written in full only where the team alone can read the repository/);
  });

  it('links only to places that exist', () => {
    const loop = asset('workflow', 'topics', 'delivery-loop.md');
    const plain = asset('workflow', 'topics', 'plain-names.md');
    assert.match(loop, /^## Review and completion$/m);
    assert.match(loop, /^## Delivery loop$/m);
    assert.match(asset('workflow', 'ARTIFACTS.md'), /^## Review file$/m);
    assert.match(SKILL, /topics\/delivery-loop\.md#review-and-completion/);
    assert.match(SKILL, /topics\/plain-names\.md#plain-names/);
    assert.match(plain, /^## Plain names$/m);
    assert.match(SKILL, /ARTIFACTS\.md#review-file/);
    for (const name of ['code-review', 'small-change', 'investigate-defect', 'to-decision-table', 'upkeep']) {
      assert.match(SKILL, new RegExp('`' + name + '`'), name);
      assert.ok(existsSync(join(ASSETS, 'skills', name, 'SKILL.md')), name);
    }
  });
});

describe('the security review in the workflow', () => {
  it('is run by the loop\'s review step, and writes into the same file under its own axis', () => {
    const state = { slug: 'pay', dir: '.docs/changes/pay', plan: { title: 'Pay', stage: 'implementation', status: 'in-progress' }, tickets: [{ slug: 'one', title: 'One', status: 'done', dependsOn: [] }], review: null, verification: null, unreadable: [], blockers: [], release: null };
    const step = nextStep(state, { settings: { command: null, approvePlan: 'auto', approvePullRequest: 'ask', approveReplies: 'ask', approveMerge: 'ask', mergeMethod: null, maxRounds: 3 } });
    assert.equal(step.step, 'review');
    assert.equal(step.role, 'checker');
    assert.match(step.prompt, /Run the `code-review` skill/);
    assert.match(step.prompt, /`security-review` applies when the diff touches sign-in, permissions, money, personal data, input from outside, secrets, configuration or dependencies/);
    assert.match(step.prompt, /Its findings go into the same file, with its own name in the `Axis` column/);
  });

  it('has its blocking findings stop the feature like any other', () => {
    const file = parseReviewFile('# Review: Pay\n\n| Item | Value |\n| --- | --- |\n| Round | 1 |\n\n## Findings\n\n| Finding | Axis | Severity | Where | Problem | Status |\n| --- | --- | --- | --- | --- | --- |\n| Any customer can read any order | Security | Blocking | `orders/read.ts` | The order is not checked against the caller | Open |\n| No limit on sign-in codes | Security | Advisory | `signin/code.ts` | Suspected | Open |\n');
    assert.deepEqual(file, { round: 1, open: ['Any customer can read any order'], repaired: [], unknown: [] });
  });

  it('is named in the contract, the review file format and the review skill', () => {
    const loop = asset('workflow', 'topics', 'delivery-loop.md');
    assert.match(loop, /The core pack has one: `security-review`/);
    assert.match(loop, /with `code-review`, and with `security-review` where the diff calls for it/);
    assert.match(asset('workflow', 'ARTIFACTS.md'), /`Security` for `security-review`/);
    assert.match(asset('skills', 'code-review', 'SKILL.md'), /such as `security-review`, adds its findings to the same file under its own axis/);
  });

  it('is named in every agent guide', () => {
    const block = renderMemoryBlock(buildContext(tempRepo(), parseConfig('project: Demo'), '0.0.0'), '.agents/workflow');
    assert.match(block, /`Review the security of <area>` \/ `Is <feature> safe\?`/);
    assert.match(block, /concrete exploit paths only/);
  });
});
