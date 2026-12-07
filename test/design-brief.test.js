import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { AUDIT_CHECKS, auditDocuments } from '../dist/core/audit.js';
import { parseConfig } from '../dist/config.js';
import { buildStepMap } from '../dist/core/steps.js';
import { loadPacks } from '../dist/packs.js';
import { buildContext } from '../dist/sync.js';
import { renderMemoryBlock } from '../dist/targets/memory.js';
import { writeText } from '../dist/util/fs.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const ASSETS = join(HERE, '..', 'assets');
const asset = (...parts) => readFileSync(join(ASSETS, ...parts), 'utf8');
const SKILL = asset('skills', 'to-design-brief', 'SKILL.md');
const FORMAT = asset('skills', 'to-design-brief', 'DESIGN-BRIEF-FORMAT.md');
const TEMPLATE = asset('workflow', 'templates', 'design-brief.md');
const DOCUMENTS = asset('workflow', 'DOCUMENTS.md');

const scratch = [];
const tempRepo = () => {
  const dir = mkdtempSync(join(tmpdir(), 'collab-swarm-design-'));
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
  design:
    label: Design brief
    owned: true
    paths:
      - docs/design/**/*.md
    use: What a user sees and does on each surface
`;
const PRODUCT = '# App product requirements\n\n## Capabilities\n\n### Vote for one contestant\n\n- **Surfaces:** [Choose a contestant](../design/app.md#choose-a-contestant)\n\nA participant chooses one contestant.\n';
const surface = (name, lines) => `### ${name}\n\nThe one thing the user does here.\n\n${lines.join('\n')}\n\n#### States\n\n| State | What changes on the surface | Words |\n| --- | --- | --- |\n`;
const brief = (surfaces, more = '') => `# App design brief\n\n## Map of surfaces\n\n### How a participant votes\n\nA diagram.\n\n## Surfaces\n\n${surfaces.join('\n')}\n${more}`;
const SERVES = '- **Serves:** [Vote for one contestant](../product-requirements/app.md#vote-for-one-contestant)';

function audit(briefText) {
  const root = tempRepo();
  writeText(join(root, 'collab-swarm.yml'), CONFIG);
  writeText(join(root, 'docs', 'product-requirements', 'app.md'), PRODUCT);
  writeText(join(root, 'docs', 'design', 'app.md'), briefText);
  return auditDocuments(root, parseConfig(CONFIG)).findings;
}

describe('the audit of a design brief', () => {
  it('passes a brief whose surfaces each serve a capability', () => {
    assert.deepEqual(audit(brief([surface('Choose a contestant', [SERVES, '- **Status:** Agreed'])])), []);
  });

  it('reports a surface that serves no capability, and names it', () => {
    const findings = audit(brief([surface('Choose a contestant', [SERVES]), surface('Settings', ['- **Status:** Agreed'])]));
    const unserved = findings.filter((finding) => finding.check === 'surface-without-capability');
    assert.deepEqual(unserved.map((finding) => [finding.severity, finding.path]), [['warning', 'docs/design/app.md']]);
    assert.match(unserved[0].message, /the surface "Settings" serves no capability\. Link the capability it serves on its `Serves` line, or ask whether the surface is needed/);
  });

  it('leaves a withdrawn surface and a heading under the map alone, and does not read a brief as an API contract', () => {
    const findings = audit(brief([surface('Choose a contestant', [SERVES]), surface('Old home', ['- **Status:** Withdrawn'])], '\n## Operations\n\n### Not an operation here\n\nText.\n'));
    assert.deepEqual(findings.filter((finding) => /without-capability/.test(finding.check)), []);
  });

  it('lists the check beside the one for operations', () => {
    const ids = AUDIT_CHECKS.map((check) => check.id);
    assert.equal(ids.indexOf('surface-without-capability'), ids.indexOf('operation-without-capability') + 1);
  });
});

describe('the to-design-brief skill', () => {
  it('has five steps that each say when they are done', () => {
    const map = buildStepMap(loadPacks(process.cwd(), []), { plansDir: '.docs/changes' });
    const skill = map.skills.find((entry) => entry.name === 'to-design-brief');
    assert.equal(skill.role, 'stage');
    assert.deepEqual(skill.steps.map((step) => step.number), [1, 2, 3, 4, 5]);
    for (const step of skill.steps) assert.ok(step.doneWhen, `step ${step.number}`);
  });

  it('knows where the design is made, and asks when it does not', () => {
    assert.match(SKILL, /\| `owned: true` \| In this repository \| The design itself, in words\. Two developers who read it build the same screen \|/);
    assert.match(SKILL, /\| No `owned:` flag \| In a design tool \| A map from each capability to its place in that tool/);
    assert.match(SKILL, /\| No `design` source yet \| Not known \| Ask the user\. When nobody can answer now, record the question, and go on as the documents suggest/);
    assert.match(SKILL, /A brief may start with some of the capabilities, when the user names them/);
  });

  it('settles who uses it, the principles, the shared rules and the map before any surface', () => {
    for (const part of ['Who uses it, and where', 'Principles', 'Shared rules', 'The map of surfaces']) assert.match(SKILL, new RegExp(`\\| \\*\\*${part}\\*\\* \\|`), part);
    assert.match(SKILL, /A principle that fits every product, such as "simple and clean", is left out/);
    assert.match(SKILL, /The one main action, in the state where the surface shows its content\. A surface has exactly one/);
    assert.match(SKILL, /get a clear yes before writing the detail/);
    assert.match(SKILL, /A request that only names the document, such as "write the design brief for the shop", is not a yes: stop at this message/);
    assert.match(SKILL, /It does not cover the layout of each surface, which nobody has seen yet\. So every surface is written with the status `Proposed`/);
  });

  it('holds the five rules that keep a design honest', () => {
    for (const rule of ['A surface exists because a capability needs it', 'Every state has a design', 'Real content, never filler', 'Access is part of the design', 'The words stay where they are']) {
      assert.match(SKILL, new RegExp(`\\*\\*${rule}\\*\\*`), rule);
    }
    assert.match(SKILL, /A state with no design is a state the developer invents/);
    assert.match(SKILL, /It does not write a second version/);
  });

  it('sends a gap in the product requirements back there, and invents no look', () => {
    assert.match(SKILL, /This skill fills no gap in another document/);
    assert.match(SKILL, /\| Group it \| Gaps of one kind are one question: "the words on every control and title", not one row for each button \|/);
    assert.match(SKILL, /\| Link it \| One link in the `Open questions` list of the document that has the gap \|/);
    assert.match(SKILL, /A control whose word is not written there yet is named by what it does, and the missing word is a gap/);
    assert.match(SKILL, /Colours, typefaces and decoration are written only where the project has decided them/);
    assert.match(SKILL, /A measure that is a rule of use is part of the brief/);
    assert.match(SKILL, /These three, the `Surfaces` lines, that one row and those links, are all this skill writes in another document/);
    assert.match(SKILL, /A state the tool does not draw is a gap for the designer/);
  });

  it('walks every journey before it reports, and does not judge its own document', () => {
    for (const check of ['Every step has a surface', 'Every surface has a way on', 'Every state has a design', 'Every message has one home', 'Every surface holds its longest content']) {
      assert.match(SKILL, new RegExp(`\\| ${check} \\|`), check);
    }
    assert.match(SKILL, /\| \*\*Gaps in the other documents\*\* \|.*First, when there is one/);
    assert.match(SKILL, /You wrote this document, so you do not judge it\. Offer `review-documents`/);
  });

  it('links only to places that exist', () => {
    const contracts = asset('workflow', 'topics', 'document-contracts.md');
    assert.match(contracts, /^## The design brief$/m);
    assert.match(SKILL, /topics\/document-contracts\.md#the-design-brief/);
    assert.match(SKILL, /DESIGN-BRIEF-FORMAT\.md#shared-rules/);
    assert.match(FORMAT, /^## Shared rules$/m);
    assert.match(SKILL, /DESIGN-BRIEF-FORMAT\.md#a-long-brief/);
    assert.match(FORMAT, /^## A long brief$/m);
    assert.match(FORMAT, /^## A brief for part of a product$/m);
    assert.ok(existsSync(join(ASSETS, 'workflow', 'templates', 'design-brief.md')));
    for (const name of ['to-decision-table', 'to-product-requirements', 'to-backlog', 'review-documents']) {
      assert.match(SKILL, new RegExp('`' + name + '`'), name);
      assert.ok(existsSync(join(ASSETS, 'skills', name, 'SKILL.md')), name);
    }
  });
});

describe('the design brief format and template', () => {
  it('give every rule of access a measure', () => {
    for (const rule of ['A thing to tap is large enough', 'Text can be read', 'Text can grow', 'Meaning does not rest on colour alone', 'Every control has a name', 'Nothing must be done fast']) {
      assert.match(FORMAT, new RegExp(`\\| ${rule} \\|`), rule);
    }
    assert.match(FORMAT, /At least 44 by 44 points/);
    assert.match(FORMAT, /at least 4\.5 to 1 against its background, and 3 to 1 for large text/);
  });

  it('describe a surface by its purpose, one main action, its layout, its states and its edge cases', () => {
    for (const text of [FORMAT, TEMPLATE]) {
      for (const line of ['Serves', 'Data', 'Roles', 'Main action', 'Comes from', 'Leads to', 'Status']) assert.match(text, new RegExp(`- \\*\\*${line}:\\*\\*`), line);
      for (const heading of ['Layout, top to bottom', 'States', 'Edge cases']) assert.match(text, new RegExp(`^#### ${heading}$`, 'm'), heading);
      assert.match(text, /\| Region \| What it holds \| Why it stands here \|/);
      assert.match(text, /\| State \| What changes on the surface \| Words \|/);
    }
    assert.match(FORMAT, /A surface with two purposes is two surfaces/);
    assert.match(FORMAT, /The words are a link to the product requirements, never a second version/);
  });

  it('name the same shared rules in both files', () => {
    for (const rule of ['Screen widths', 'Moving through the product', 'Loading', 'Empty', 'Failure', 'Confirmation', 'Forms', 'Text and language', 'Money, dates and numbers', 'Photographs', 'Access', 'Voice']) {
      assert.match(FORMAT, new RegExp(`\\| \\*\\*${rule}\\*\\* \\|`), rule);
      assert.match(TEMPLATE, new RegExp(`^\\| ${rule} \\|`, 'm'), rule);
    }
  });

  it('show in the document where a shared rule comes from, and carry the rules of access', () => {
    assert.match(FORMAT, /the columns `Rule`, `What every surface does` and `Where it comes from`/);
    assert.match(TEMPLATE, /\| Rule \| What every surface does \| Where it comes from \|/);
    assert.match(TEMPLATE, /^### Access$/m);
    assert.match(TEMPLATE, /\| A thing to tap is large enough \| At least 44 by 44 points/);
  });

  it('keep surfaces at one level, and the open questions as a list', () => {
    assert.match(FORMAT, /Surfaces are not grouped under headings of their own/);
    assert.match(TEMPLATE, /Do not group them under headings of their own/);
    assert.match(FORMAT, /Never a table whose first column is `Decision`/);
    assert.match(TEMPLATE, /Do not make this a table/);
  });

  it('say what changes when the design is made in a design tool', () => {
    assert.match(FORMAT, /^## With a design tool$/m);
    assert.match(FORMAT, /\| The layout table \| Left out\. The frame shows it \|/);
    assert.match(FORMAT, /A state that is not drawn is a gap for the designer/);
  });

  it('pass the audit themselves when a project starts from the template', () => {
    const root = tempRepo();
    writeText(join(root, 'collab-swarm.yml'), CONFIG);
    writeText(join(root, 'docs', 'product-requirements', 'area.md'), '# Area product requirements\n\n### Capability name\n\nWhat the user can do.\n');
    writeText(join(root, 'docs', 'business-requirements', 'area.md'), '# Area business requirements\n');
    writeText(join(root, 'docs', 'entity-relationships.md'), '# Entities\n\n### Entity name\n\nOne record.\n');
    writeText(join(root, 'docs', 'decisions.md'), '# Decisions\n');
    writeText(join(root, 'docs', 'design', 'product.md'), TEMPLATE);
    const findings = auditDocuments(root, parseConfig(CONFIG)).findings;
    assert.deepEqual(findings.map((finding) => `${finding.check}: ${finding.message}`), []);
  });
});

describe('the design brief among the other documents', () => {
  it('is a document some projects add, with its own links', () => {
    const contracts = asset('workflow', 'topics', 'document-contracts.md');
    assert.match(DOCUMENTS, /\[the API contract\]\(topics\/document-contracts\.md#the-api-contract\).*\[the design brief\]\(topics\/document-contracts\.md#the-design-brief\)/);
    assert.match(contracts, /\| Design brief \| What does a user see and do on each surface, and what does every surface share\? \| `design` \| `to-design-brief` \|/);
    assert.match(contracts, /\| A surface \| The capabilities it serves \| A `Serves` line/);
    assert.match(contracts, /\| A product capability a person meets \| The surfaces that show it \| A `Surfaces` line/);
    assert.match(DOCUMENTS, /\| A sentence a user reads: a message, a label, an error \| Product requirements \| The design brief, in other words \|/);
  });

  it('is known to the skills that write its neighbours', () => {
    assert.match(asset('skills', 'to-product-requirements', 'PRODUCT-REQUIREMENTS-FORMAT.md'), /\| `Surfaces` \| Only where the project has a \[design brief\]/);
    assert.match(asset('skills', 'to-product-requirements', 'SKILL.md'), /a `Surfaces` line, which \[?`to-design-brief`/);
    assert.match(asset('skills', 'new-feature', 'SOURCE-DOCUMENTS.md'), /with the `to-design-brief` skill and in its format/);
  });

  it('is named in every agent guide, which says which skill writes it and never calls it missing', () => {
    const withBrief = renderMemoryBlock(buildContext(tempRepo(), parseConfig(CONFIG), '0.0.0'), '.agents/workflow');
    assert.match(withBrief, /\| Design brief \| `docs\/design\/\*\*\/\*\.md` \|.*\| `to-design-brief` \|/);
    const block = renderMemoryBlock(buildContext(tempRepo(), parseConfig('project: Demo'), '0.0.0'), '.agents/workflow');
    assert.match(block, /`Write the design brief for <product>`/);
    assert.doesNotMatch(block, /no design brief/i);
  });
});
