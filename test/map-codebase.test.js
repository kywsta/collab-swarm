import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { auditDocuments } from '../dist/core/audit.js';
import { parseConfig } from '../dist/config.js';
import { buildStepMap } from '../dist/core/steps.js';
import { loadPacks } from '../dist/packs.js';
import { buildContext } from '../dist/sync.js';
import { renderMemoryBlock } from '../dist/targets/memory.js';
import { writeText } from '../dist/util/fs.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const ASSETS = join(HERE, '..', 'assets');
const asset = (...parts) => readFileSync(join(ASSETS, ...parts), 'utf8');
const SKILL = asset('skills', 'map-codebase', 'SKILL.md');
const HANDOVER = asset('skills', 'map-codebase', 'references', 'HANDOVER-GUIDE.md');
const FULL_SKILL = `${SKILL}\n\n${HANDOVER}`;
const FORMAT = asset('skills', 'map-codebase', 'CODEBASE-MAP-FORMAT.md');
const TEMPLATE = asset('workflow', 'templates', 'codebase-map.md');
const DOCUMENTS = asset('workflow', 'DOCUMENTS.md');
const WORKFLOW = asset('workflow', 'WORKFLOW.md');

const scratch = [];
const tempRepo = () => {
  const dir = mkdtempSync(join(tmpdir(), 'collab-swarm-map-'));
  scratch.push(dir);
  return dir;
};
after(() => scratch.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const CONFIG = `project: Demo
backlog: null
sources:
  product:
    label: Product requirements
    paths:
      - docs/product-requirements/**/*.md
    use: What the product does
  map:
    label: Codebase map
    paths:
      - docs/codebase-map.md
    use: What the code does today where no document says it yet
`;

const headingsOf = (text) => [...text.matchAll(/^## (.+)$/gm)].map((match) => match[1].replace(/\s+—.*$/, '').trim());

describe('the map-codebase skill', () => {
  it('has six steps that each say when they are done, and coordinates other skills', () => {
    const map = buildStepMap(loadPacks(process.cwd(), []), { plansDir: '.docs/changes' });
    const skill = map.skills.find((entry) => entry.name === 'map-codebase');
    assert.equal(skill.role, 'coordinator');
    assert.deepEqual(skill.steps.map((step) => step.number), [1, 2, 3, 4, 5, 6]);
    for (const step of skill.steps) assert.ok(step.doneWhen, `step ${step.number}`);
  });

  it('holds three rules from the first step to the last', () => {
    for (const rule of ['The code shows what is, not what was meant', 'The code never shows why', 'Only the owner turns an observation into a requirement']) {
      assert.match(SKILL, new RegExp(`\\| \\*\\*${rule}\\*\\* \\|`), rule);
    }
    assert.match(SKILL, /A mistake that was never noticed looks exactly like a rule/);
    assert.match(SKILL, /It changes no code and repairs nothing\. It writes one document, the map, and names it under `sources:`/);
  });

  it('builds the map from ways in that are registered, and counts them', () => {
    for (const kind of ['A request from a person or a program', 'A screen', 'A command', 'A job on a schedule', 'A message from another system', 'A rule inside the database']) {
      assert.match(SKILL, new RegExp(`\\| ${kind} \\|`), kind);
    }
    assert.match(SKILL, /\*\*Find a way in where it is registered, not by the name of a file\.\*\* A handler that nothing registers is not a way in/);
    assert.match(SKILL, /A map with no count cannot be told from a map that missed half the product/);
    assert.match(SKILL, /\*\*List what no way in reaches\.\*\*/);
    assert.match(SKILL, /\| Every way in is counted once \| The ways in of all rows, of the areas that are still one row, and under `Not mapped`, add up to the count from step 2 \|/);
    assert.match(SKILL, /\*\*Count each way in once\.\*\* A job that a schedule and a person can both start is one/);
    assert.match(SKILL, /\*\*A command that serves only the developers is not a way in\*\*: the tests, the build, a formatter\. The command that starts the product is one/);
    assert.match(SKILL, /Whether it is installed on the machine is a question for a person/);
  });

  it('writes observations with a proof, and no requirement', () => {
    assert.match(SKILL, /The words "must", "should" and "may" belong to a requirement, and a map has none of them/);
    for (const proof of ['Tested', 'Tried', 'Read', 'Named']) assert.match(SKILL, new RegExp(`\\| \`${proof}\` \\|`), proof);
    assert.match(SKILL, /\*\*A rule is a row of its own\*\*/);
    assert.match(SKILL, /\*\*The checks of form of one action are one rule\*\*/);
    assert.match(SKILL, /The code's own words, such as a message a caller reads, are kept as they are, in quotation marks/);
    assert.match(SKILL, /\| `Tried` \| You did it on a local copy in this session and saw the result\. No test of the project guards it \|/);
    assert.match(SKILL, /A row whose parts have different proofs takes the weakest of them, or is split in two/);
    assert.match(SKILL, /\| No row explains without a source \| No row says why the code is as it is, except as a quotation with its place\. Where the evidence leans is not such a reason \|/);
  });

  it('keeps four limits while it reads and runs', () => {
    for (const limit of ['Read the settings before you run anything', 'Change no code', 'Never print a secret', "Copy no person's data"]) {
      assert.match(SKILL, new RegExp(`- \\*\\*${limit}\\.\\*\\*`), limit);
    }
    assert.match(SKILL, /Name the field, never a value/);
  });

  it('turns what does not fit into a question, and chooses no reading', () => {
    for (const kind of ['Code that no way in reaches', 'Two ways in, two rules', 'A document and the code disagree', 'A test and the code disagree', 'Promised, and not there', 'Started, and not finished', 'A rule in one place only', 'A number with no reason', 'A case nobody seems to have thought of']) {
      assert.match(SKILL, new RegExp(`\\| ${kind} \\|`), kind);
    }
    assert.match(SKILL, /You do not choose a reading\. Where the evidence leans one way, say so and say why/);
    assert.match(SKILL, /That is evidence\. It is still not the answer/);
    assert.match(SKILL, /or stop the product for everyone, is not examined here\. Give it one line under `Not mapped`, and name `security-review`/);
    assert.match(SKILL, /Where anyone can read the repository, that line holds the place and the kind only/);
    assert.match(SKILL, /it stays a question, and the question names `security-review` too/);
    assert.match(SKILL, /\| Where the evidence leans \| To one reading, with the reason in one sentence\. Or to neither \|/);
  });

  it('says what holds when one area is mapped in full, and when a project has no documents', () => {
    assert.match(SKILL, /A project has no documents when `sources:` names no business requirements, no product requirements and no entity relationship document/);
    assert.match(SKILL, /\*\*The count of ways in is for the whole repository\*\*/);
    assert.match(SKILL, /\*\*A way in belongs to one area, and is counted there\.\*\*/);
    assert.match(SKILL, /\*\*What you notice outside the scope\*\* is one line under `Not mapped`\. It is not followed/);
    assert.match(FORMAT, /The count is for the whole repository, also when one area is mapped in full/);
    assert.match(FORMAT, /\*\*In a map of one area\*\*, they hold only what that area touches/);
  });

  it('lets only the owner answer, and stops when only the map was asked for', () => {
    for (const answer of ['Wanted', 'Wanted, changed', 'Not wanted', 'Unused', 'Open']) assert.match(SKILL, new RegExp(`\\| \`${answer}\` \\|`), answer);
    assert.match(SKILL, /\*\*An answer is the owner's\.\*\* You never fill one in/);
    assert.match(SKILL, /\*\*A yes to the whole map\*\* covers the rows that name no question, in every table of the map\. Each question needs an answer of its own/);
    assert.match(SKILL, /\*\*A row that a question is about names it\*\*: the identifier stands at the end of the row/);
    assert.match(SKILL, /\*\*When you cannot tell a rule from a mistake, make it a question\.\*\* A yes to the whole map confirms every row that names no question/);
    assert.match(SKILL, /\*\*No answer is not a yes\.\*\* A row nobody answered stays `Seen`, and nothing is written from it/);
    assert.match(SKILL, /A request that only asks for the map, such as "map this codebase", ends with this message\. Stop there/);
    assert.match(SKILL, /Writing an observation needs no yes, because it changes the meaning of no document/);
    for (const part of ['First', 'What was read', 'What the product does today', 'Questions the code raises', 'What only a person knows', 'How to answer']) assert.match(SKILL, new RegExp(`\\| \\*\\*${part}\\*\\* \\|`), part);
    assert.match(SKILL, /the map's header says "Not named yet"/);
  });

  it('hands each answered row to the skill that owns the next step, and writes no document itself', () => {
    assert.match(SKILL, /references\/HANDOVER-GUIDE\.md/);
    assert.match(FULL_SKILL, /This skill writes none of the documents below/);
    for (const skill of ['small-change', 'investigate-defect', 'new-feature', 'to-decision-table', 'security-review', 'to-rules', 'to-business-requirements']) {
      assert.match(FULL_SKILL, new RegExp(`\`${skill}\``), skill);
    }
    assert.match(FULL_SKILL, /\| `Unused` \| `small-change` where removing it fits one ticket, and `new-feature` where it does not\. Removing code is a change like any other, and this skill removes nothing \|/);
    assert.match(FULL_SKILL, /To hand over is to name the skill and the rows it gets, in the map and in the report\. Run only what the user asked for in this session, and `to-decision-table` for each `Open` row/);
    assert.match(FULL_SKILL, /\| A question \| The reading the owner chose, in their words\. The five values are for rows, not for questions \|/);
    assert.match(FULL_SKILL, /A row the reading does not settle stays `Seen`, and you say which/);
    assert.match(FULL_SKILL, /no working assumption that the owner did not give/);
    assert.match(FULL_SKILL, /\| A question the owner answered by choosing how the product behaves \| `to-decision-table`, as a decision in force with the owner's name and the date\. Who decided then outlives the map \|/);
    assert.match(FULL_SKILL, /says so after its answer: "Next: `small-change`"/);
    assert.match(SKILL, /A `Wanted, changed` row says after its link that the code does not do this yet, until the repair is delivered/);
    assert.match(SKILL, /\*\*A yes to the whole map is a thin yes\.\*\* A document skill still shows what it will write, and gets its own yes/);
    assert.match(FULL_SKILL, /\| \*\*Worth a second look\*\* \|/);
    assert.match(FULL_SKILL, /\| Decision table \| The choices the code already made, for `to-decision-table` to gather\. It shows the list first, and keeps only a choice that is hard to reverse \| The reason, who decided, and when\. A reason nobody knows is written as "Reason not recorded" \|/);
    assert.match(asset('skills', 'to-decision-table', 'SKILL.md'), /A choice found only in the code has no recorded reason: write "Reason not recorded" and who confirmed the choice, never a reason that only sounds likely/);
    assert.match(SKILL, /\*\*A finished map is removed\.\*\*/);
    assert.match(SKILL, /\*\*A row that is `Written` is no longer evidence\.\*\* The document is/);
  });

  it('links only to places that exist', () => {
    const contracts = asset('workflow', 'topics', 'document-contracts.md');
    const planning = asset('workflow', 'topics', 'feature-planning.md');
    const plain = asset('workflow', 'topics', 'plain-names.md');
    assert.match(contracts, /^## A product built before its documents$/m);
    assert.match(SKILL, /topics\/document-contracts\.md#a-product-built-before-its-documents/);
    assert.match(planning, /document-contracts\.md#a-product-built-before-its-documents/);
    assert.match(SKILL, /\(#4-collect-what-does-not-fit\)/);
    assert.match(SKILL, /^## 4\. Collect what does not fit$/m);
    assert.match(SKILL, /topics\/plain-names\.md#plain-names/);
    assert.match(plain, /^## Plain names$/m);
  });
});

describe('the format and the template of a codebase map', () => {
  it('have the same sections, in the same order', () => {
    const shape = /```markdown\n# <Product> codebase map\n([\s\S]*?)```/.exec(FORMAT)[1];
    assert.deepEqual(headingsOf(TEMPLATE), headingsOf(shape));
    assert.equal(headingsOf(TEMPLATE).length, 10);
  });

  it('give every table of observations an answer that starts as Seen', () => {
    const rows = TEMPLATE.split('\n').filter((line) => /\| Seen \|$/.test(line));
    assert.equal(rows.length, 7);
    for (const answer of ['Seen', 'Wanted', 'Wanted, changed: <the owner\'s words>', 'Not wanted', 'Unused']) assert.ok(FORMAT.includes(`\`${answer}\``), answer);
    assert.match(FORMAT, /`Written: \[Borrow a book\]\(product-requirements\/lending\.md#borrow-a-book\)`/);
  });

  it('say that the map is a working document, and when it ends', () => {
    assert.match(FORMAT, /It is a working document, not one of the project's documents/);
    assert.match(FORMAT, /it is deleted when its last row has found a home/);
    assert.match(TEMPLATE, /Nothing here is a requirement until the owner has answered it/);
    assert.match(FORMAT, /An identifier is `CODE-QUESTION-<number>`\. It is given once, and never reused/);
  });

  it('write no requirement word in an example row', () => {
    const examples = [...FORMAT.matchAll(/^\| (?:\*\*|A member|A loan|CODE-QUESTION).*$/gm)].map((match) => match[0]);
    assert.ok(examples.length >= 4);
    for (const row of examples) assert.doesNotMatch(row, /\b(?:must|should|may)\b/, row);
  });
});

describe('a codebase map in a project', () => {
  const MAP = (answer) => `# Demo codebase map\n\n## What the product does today\n\n### Loans\n\n| What can be done | Who | Ways in | Where it starts | Proof | Answer |\n| --- | --- | --- | --- | --- | --- |\n| A member can borrow a book | Member | \`POST /loans\` | \`src/loans.js:14\` | Tested | ${answer} |\n\n## Questions the code raises\n\n| Identifier | What the code does | Answer |\n| --- | --- | --- |\n| CODE-QUESTION-1 | The fourth loan is refused | Seen |\n`;
  const PRODUCT = '# Demo product requirements\n\n## Capabilities\n\n### Borrow a book\n\nA member borrows a book.\n';

  function audit(mapText) {
    const root = tempRepo();
    writeText(join(root, 'collab-swarm.yml'), CONFIG);
    writeText(join(root, 'docs', 'product-requirements', 'lending.md'), PRODUCT);
    writeText(join(root, 'docs', 'codebase-map.md'), mapText);
    return auditDocuments(root, parseConfig(CONFIG)).findings;
  }

  it('passes the audit while its rows are only seen', () => {
    assert.deepEqual(audit(MAP('Seen')), []);
  });

  it('has the link of a written row checked by the audit', () => {
    assert.deepEqual(audit(MAP('Written: [Borrow a book](product-requirements/lending.md#borrow-a-book)')), []);
    const broken = audit(MAP('Written: [Borrow a book](product-requirements/lending.md#lend-a-book)'));
    assert.equal(broken.length, 1);
    assert.equal(broken[0].path, 'docs/codebase-map.md');
  });

  it('is named in the agent guide with the skill that writes it, and never as missing', () => {
    const root = tempRepo();
    writeText(join(root, 'collab-swarm.yml'), CONFIG);
    const withMap = renderMemoryBlock(buildContext(root, parseConfig(CONFIG)));
    assert.match(withMap, /Codebase map.*`map-codebase`/);
    const without = CONFIG.replace(/  map:[\s\S]*$/, '');
    const guide = renderMemoryBlock(buildContext(root, parseConfig(without)));
    assert.doesNotMatch(guide, /Not written yet here:.*codebase map/);
    assert.match(guide, /`Map this codebase` \/ `What does <area> do\?`/);
  });
});
