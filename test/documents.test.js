import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { AUDIT_CHECKS, auditDocuments } from '../dist/core/audit.js';
import { Board } from '../dist/core/board.js';
import { survey } from '../dist/core/history.js';
import { mentionsId, Register, sizeIndex } from '../dist/core/register.js';
import { renderNext, renderStatus } from '../dist/core/render.js';
import { buildStepMap } from '../dist/core/steps.js';
import { validateRepository } from '../dist/core/validate.js';
import { parseConfig } from '../dist/config.js';
import { corePack, loadPacks } from '../dist/packs.js';
import { renderMemoryBlock } from '../dist/targets/memory.js';
import { writeText } from '../dist/util/fs.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const CLI = join(HERE, '..', 'dist', 'cli.js');
const ASSETS = join(HERE, '..', 'assets');
const DOCUMENT_SKILLS = [
  'to-business-requirements',
  'to-product-requirements',
  'to-entity-relationships',
  'to-decision-table',
];

const scratch = [];
const tempRepo = () => {
  const dir = mkdtempSync(join(tmpdir(), 'collab-swarm-documents-'));
  scratch.push(dir);
  return dir;
};
after(() => scratch.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const env = {
  ...process.env,
  GIT_AUTHOR_NAME: 'Test',
  GIT_AUTHOR_EMAIL: 'test@example.com',
  GIT_COMMITTER_NAME: 'Test',
  GIT_COMMITTER_EMAIL: 'test@example.com',
  NO_COLOR: '1',
};
const cli = (cwd, ...args) => spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8', env });

const BACKLOG = `# Demo delivery plan

### Gate tracker

| Gate | Owner | Blocks | Status | Closed on |
| --- | --- | --- | --- | --- |
| GATE-1 Payment account | Operations | checkout | open | |
| GATE-2 Customer API contract | Backend | live adapters | decided: mock-first | 2026-09-10 |

## Feature register

### MILESTONE-0 · Foundation

| Slug | Title | Sources | Owner | Size | Depends on |
| --- | --- | --- | --- | --- | --- |
| \`app-shell\` | Tab shell | product-requirements/shell.md | Developer 2 | Medium | |

### Milestone 1: Entry (weeks 3 to 6)

| Slug | Title | Sources | Owner | Size | Depends on |
| --- | --- | --- | --- | --- | --- |
| \`pin-sign-in\` | Sign in with a PIN | product-requirements/sign-in.md | Developer 1 | Large | GATE-2 |
| \`voucher-redeem\` | Redeem a voucher | product-requirements/vouchers.md | Developer 1 | Small | DECISION-1, GATE-1 |
| \`guest-prices\` | Guest prices | product-requirements/prices.md | Developer 2 | Extra small | D2 |
| \`wristbands\` | Guest wristbands | product-requirements/wristbands.md | Developer 2 | Medium | Decision 3, DECISION-4 |
| \`refunds\` | Refund a voucher | product-requirements/vouchers.md | Developer 1 | Medium | DECISION-5 |
`;

const DECISIONS = `# Demo decision table

## Open questions

| Decision | Question | Asked by | Decider | Working assumption | What a different answer changes |
| --- | --- | --- | --- | --- | --- |
| DECISION-1 | Which tiers may redeem a voucher? | Developer 1 | Product owner | Every paid tier may redeem | One eligibility rule |
| DECISION-5 | May a redeemed voucher be refunded? | Developer 1 | Product owner | None | The refund flow |

## Decisions in force

| Decision | Topic | What was decided | Why | Decided by | Decided on | Applies to |
| --- | --- | --- | --- | --- | --- | --- |
| DECISION-2 | Guest prices | A guest sees list prices before signing in. | Prices sell the product. | Product owner | 2026-09-02 | [Prices](product-requirements/prices.md#see-list-prices) |
| DECISION-3 | Guest wristband numbers | Guest wristbands are numbered 001 to 999. | The printer prints three digits. | Product owner | 2026-11-09 | [Wristband](entity-relationships.md#wristband) |

## Replaced decisions

| Decision | Topic | What was decided | Replaced by | Replaced on |
| --- | --- | --- | --- | --- |
| DECISION-4 | Guest wristband numbers | Guest wristbands are numbered 0001 to 0500. | DECISION-3 | 2026-11-09 |
`;

describe('identifiers written in full words', () => {
  const register = Register.parse(BACKLOG, DECISIONS);
  const row = (slug) => register.row(slug);

  it('reads a milestone, a gate and a decision whichever way they are spelled', () => {
    assert.equal(row('app-shell').milestone, 'M0');
    assert.equal(row('pin-sign-in').milestone, 'M1');
    assert.deepEqual(row('pin-sign-in').gates, ['G2']);
    assert.deepEqual(row('voucher-redeem').decisions, ['D1']);
    assert.deepEqual(row('voucher-redeem').gates, ['G1']);
    // The short form and the spoken form name the same rows as the full form.
    assert.deepEqual(row('guest-prices').decisions, ['D2']);
    assert.deepEqual(row('wristbands').decisions, ['D3', 'D4']);
  });

  it('shows an identifier the way the document that defines it spells it', () => {
    assert.equal(register.describeMilestone('M0'), 'MILESTONE-0 Foundation');
    assert.equal(register.describeMilestone('M1'), 'Milestone 1 Entry');
    assert.equal(register.describeGate('G1'), 'GATE-1 Payment account');
    assert.equal(register.describeDecision('D1'), 'DECISION-1 (Which tiers may redeem a voucher?)');
    // Cited as `D2` in the backlog, defined as `DECISION-2` in the decision table.
    assert.equal(register.describeDecision('D2'), 'DECISION-2 (Guest prices)');
  });

  it('keeps the short spelling for a register that uses it', () => {
    const short = Register.parse(
      '### M2 · Discovery\n\n| Gate | Owner | Status |\n| --- | --- | --- |\n| G4 Firebase | Ops | open |\n\n' +
        '| Slug | Title | Size | Depends on |\n| --- | --- | --- | --- |\n| `a` | A | m | G4, D7 |\n',
    );
    assert.equal(short.describeMilestone('M2'), 'M2 Discovery');
    assert.equal(short.describeGate('G4'), 'G4 Firebase');
    assert.equal(short.describeDecision('D7'), 'D7');
    assert.equal(short.row('a').size, 'M');
  });

  it('orders sizes written as words', () => {
    assert.equal(row('voucher-redeem').size, 'Small');
    assert.deepEqual(
      ['Extra small', 'Small', 'Medium', 'Large', 'Extra large', 'XS', 'l', 'unknown'].map(sizeIndex),
      [0, 1, 2, 3, 4, 0, 3, 2],
    );
  });

  it('finds a citation in either spelling', () => {
    assert.ok(mentionsId('waits for DECISION-12 and nothing else', 'D12'));
    assert.ok(mentionsId('waits for Decision 12', 'D12'));
    assert.ok(mentionsId('waits for D12', 'D12'));
    assert.ok(!mentionsId('waits for DECISION-120', 'D12'));
    assert.ok(!mentionsId('waits for GATE-12', 'D12'));
  });
});

describe('the decision table', () => {
  const register = Register.parse(BACKLOG, DECISIONS);
  const board = Board.build(register, [], 'main');

  it('settles a question by its working assumption, and says it is an assumption', () => {
    assert.equal(register.decision('D1').settledBy, 'assumption');
    assert.equal(register.decisionBlocks('D1'), false);
    assert.deepEqual(board.ridesOn(register.row('voucher-redeem')).filter((line) => line.includes('DECISION')), [
      'a working assumption for DECISION-1 (Which tiers may redeem a voucher?)',
    ]);
  });

  it('blocks on a question whose working assumption cell only says there is none', () => {
    assert.equal(register.decision('D5').settled, false);
    assert.equal(board.find('refunds').state, 'blocked');
    assert.match(board.find('refunds').blockers[0], /^DECISION-5 \(May a redeemed voucher be refunded\?\) has neither/);
  });

  it('reads a decision in force and a replaced decision as answered', () => {
    for (const id of ['D2', 'D3', 'D4']) assert.equal(register.decision(id).settledBy, 'answer');
    assert.equal(board.find('guest-prices').state, 'available');
    assert.equal(board.find('wristbands').state, 'available');
  });

  it('prints the full identifiers on the board', () => {
    const text = `${renderStatus(board, { defaultBranch: 'main' })}\n${renderNext(board, { count: 5 })}`;
    assert.match(text, /GATE-1 Payment account \(Operations\) is open/);
    assert.match(text, /MILESTONE-0 Foundation/);
    assert.match(text, /Milestone 1 Entry/);
    assert.doesNotMatch(text, /\b[DGM]\d\b/);
  });

  it('merges a decision table still kept inside a delivery plan', () => {
    const both = Register.parse(
      `${BACKLOG}\n| Decision | Question | Asked by | Status | Answer |\n| --- | --- | --- | --- | --- |\n| D5 | Refunds? | Developer 1 | decided | No refunds |\n`,
      DECISIONS,
    );
    assert.equal(both.decision('D5').settledBy, 'answer');
    assert.equal(both.decision('D5').question, 'May a redeemed voucher be refunded?');
  });
});

describe('architecture decisions', () => {
  const skill = (name, file) => readFileSync(join(ASSETS, 'skills', name, file), 'utf8');

  it('are rows of the decision table, with a record only as the long form', () => {
    const format = skill('to-decision-table', 'DECISION-TABLE-FORMAT.md');
    assert.match(format, /^## Architecture decisions$/m);
    assert.match(format, /\| Hard to reverse \|/);
    assert.match(skill('to-decision-table', 'DECISION-RECORD-FORMAT.md'), /long form of one row in the decision table/);
    assert.equal(existsSync(join(ASSETS, 'skills', 'domain-modeling', 'ADR-FORMAT.md')), false);
  });

  it('are no longer sent to a second list by any skill', () => {
    for (const name of ['domain-modeling', 'compact-history', 'tdd', 'code-review', 'small-change', 'quick-question']) {
      const text = skill(name, 'SKILL.md');
      assert.doesNotMatch(text, /\bADRs?\b|docs\/adr/, name);
      assert.match(text, /decision table/, name);
    }
  });

  it('stay in the decision table when the history is compacted', () => {
    const table = '| Decision | Topic | What was decided |\n| --- | --- | --- |\n| DECISION-8 | Database | DynamoDB is the only database. |\n';
    const register = Register.parse(
      `${BACKLOG}\n| Decision | Question | Status | Answer |\n| --- | --- | --- | --- |\n| D9 | Kept in the plan? | answered | Yes |\n`,
      table,
    );
    assert.equal(register.decision('D8').settledBy, 'answer');
    assert.equal(register.keptInBacklog('D8'), false);
    assert.equal(register.keptInBacklog('D9'), true);

    const result = survey(tempRepo(), parseConfig('project: Demo\nplans: plans\n'), {
      board: Board.build(register, [], 'main'),
    });
    assert.deepEqual(result.retirable.decisions.map((decision) => decision.id), ['D9']);
  });

  it('are offered by init as decision records, never as the decision table', () => {
    const root = tempRepo();
    execFileSync('git', ['init', '--quiet', '--initial-branch=main'], { cwd: root, env });
    writeText(join(root, 'docs/adr/0001-monorepo.md'), '# Monorepo\n');
    assert.equal(cli(root, 'init', '--yes', '--target', 'agents').status, 0);
    const { sources } = parseConfig(readFileSync(join(root, 'collab-swarm.yml'), 'utf8'));
    assert.deepEqual(sources.architecture.paths, ['docs/adr/**/*.md']);
    assert.deepEqual(sources.decisions.paths, ['docs/decisions.md']);
  });
});

describe('what a new project is seeded with', () => {
  const template = (name) => readFileSync(join(ASSETS, 'workflow', 'templates', name), 'utf8');

  it('ships a decision table and a delivery plan the board reads together', () => {
    const register = Register.parse(template('backlog.md'), template('decisions.md'));
    const board = Board.build(register, [], 'main');
    assert.equal(register.describeMilestone('M0'), 'MILESTONE-0 Foundation');
    assert.match(board.find('example-feature').blockers[0], /^GATE-1 Example: production credentials/);
    // The example question carries a working assumption, so it does not block.
    assert.equal(register.decision('D1').settledBy, 'assumption');
    assert.equal(Register.parseDecisions(template('backlog.md')).size, 0);
  });

  it('writes the decision table on init and declares it as a source', () => {
    const root = tempRepo();
    execFileSync('git', ['init', '--quiet', '--initial-branch=main'], { cwd: root, env });
    const result = cli(root, 'init', '--yes', '--target', 'agents');
    assert.equal(result.status, 0, result.stderr);

    const config = parseConfig(readFileSync(join(root, 'collab-swarm.yml'), 'utf8'));
    assert.deepEqual(config.sources.decisions.paths, ['docs/decisions.md']);
    assert.match(readFileSync(join(root, 'docs/decisions.md'), 'utf8'), /## Decisions in force/);
    assert.match(readFileSync(join(root, 'docs/delivery-plan.md'), 'utf8'), /\[decision table\]\(decisions\.md\)/);

    const guide = readFileSync(join(root, 'AGENTS.md'), 'utf8');
    assert.match(guide, /## Readability and visuals/);
    assert.match(guide, /## Decision table/);
    for (const skill of DOCUMENT_SKILLS) {
      assert.ok(existsSync(join(root, '.agents/skills', skill, 'SKILL.md')), skill);
    }
    assert.ok(existsSync(join(root, '.agents/workflow/DOCUMENTS.md')));
    assert.equal(cli(root, 'validate').status, 0);
  });

  it('leaves decisions where a project already keeps them', () => {
    const root = tempRepo();
    execFileSync('git', ['init', '--quiet', '--initial-branch=main'], { cwd: root, env });
    writeText(
      join(root, 'docs/delivery-plan.md'),
      '# Plan\n\n| Decision | Question | Status |\n| --- | --- | --- |\n| D1 | Which tiers? | open |\n',
    );
    assert.equal(cli(root, 'init', '--yes', '--target', 'agents').status, 0);
    assert.equal(existsSync(join(root, 'docs/decisions.md')), false);
    assert.equal(parseConfig(readFileSync(join(root, 'collab-swarm.yml'), 'utf8')).sources.decisions, undefined);
  });

  it('detects business requirements and an entity relationship document as sources', () => {
    const root = tempRepo();
    execFileSync('git', ['init', '--quiet', '--initial-branch=main'], { cwd: root, env });
    writeText(join(root, 'docs/business-requirements/shop.md'), '# Shop business requirements\n');
    writeText(join(root, 'docs/entity-relationships.md'), '# Shop entity relationship document\n');
    assert.equal(cli(root, 'init', '--yes', '--target', 'agents').status, 0);
    const { sources } = parseConfig(readFileSync(join(root, 'collab-swarm.yml'), 'utf8'));
    assert.deepEqual(sources.business.paths, ['docs/business-requirements/**/*.md']);
    assert.deepEqual(sources.data.paths, ['docs/entity-relationships.md']);
  });
});

describe('the agent guide', () => {
  const packs = loadPacks(process.cwd(), []);
  const block = (yaml) =>
    renderMemoryBlock(
      { config: parseConfig(yaml), packs, root: '.', workflow: new Map(), skills: packs.skills, rules: packs.rules, version: '0' },
      '.agents/workflow',
    );

  it('seeds the readability rules into every project', () => {
    const guide = block('project: Demo');
    for (const heading of [
      '## Readability and visuals',
      '### Structure and visuals (critical)',
      '### No decoding (critical)',
      '### Check and repair',
      '## Problem solving and next steps',
    ]) {
      assert.ok(guide.includes(heading), heading);
    }
    assert.match(guide, /NEVER use unstructured blocks of text/);
    assert.match(guide, /B2-level English\. Avoid advanced vocabulary, complex idioms, and slang\./);
    assert.match(guide, /"BUSINESS-RULE-04", "ADMIN-VOTING-01"`, `"Low \/ Medium \/ High"/);
    assert.match(guide, /offer a change list for the old text without editing it unasked/);
    assert.match(guide, /interactive pop-up questions/);
    assert.match(guide, /proposed solutions and marking the recommended one first\./);
    assert.match(guide, /9\. \*\*Forward-thinking initiative\.\*\*/);
    assert.match(guide, /10\. \*\*Next step\.\*\* Always suggest the next concrete action that users can take\./);
    assert.match(guide, /When no questions remain, suggest the next concrete action\./);
  });

  it('names the decision table and the skill that writes each document', () => {
    const guide = block(
      'project: Demo\nsources:\n  product:\n    label: Product requirements\n    paths: [docs/product-requirements/**/*.md]\n' +
        '  decisions:\n    label: Decision table\n    paths: [docs/decisions.md]\n',
    );
    assert.match(guide, /\| Source \| Where \| Use it for \| Written with \|/);
    assert.match(guide, /\| Product requirements \|.*\| `to-product-requirements` \|/);
    assert.match(guide, /one row in \[`docs\/decisions\.md`\]\(docs\/decisions\.md\)/);
    assert.match(guide, /business, product, data and architecture/);
    assert.match(guide, /An architecture decision that is hard to reverse\*\* is a row too/);
    assert.match(guide, /Not written yet here: business requirements \(`to-business-requirements`\), entity relationship document/);
    assert.match(guide, /\.agents\/workflow\/DOCUMENTS\.md/);
  });

  it('has no decision table section until the project has one', () => {
    assert.doesNotMatch(block('project: Demo'), /## Decision table/);
  });

  it('inlines Graphify commands and search hygiene when codeGraph is enabled', () => {
    const single = block('project: Demo\ncodeGraph: graphify\n');
    assert.match(single, /^## Code graph$/m);
    assert.match(single, /graphify explain "<symbol>"/);
    assert.match(single, /--exclude-dir=graphify-out/);
    assert.doesNotMatch(single, /--graph <repository-path>/);

    const hub = block(
      'project: HubDemo\ncodeGraph: graphify\nrepositories:\n  api:\n    path: apps/api\n    defaultBranch: main\n',
    );
    assert.match(hub, /graphify explain "<symbol>" --graph <repository-path>\/graphify-out\/graph\.json/);
  });
});

describe('the document skills', () => {
  const packs = loadPacks(process.cwd(), []);
  const map = buildStepMap(packs, { plansDir: '.docs/changes' });

  it('ship in the core pack as stage skills with numbered steps that each say when they are done', () => {
    for (const name of DOCUMENT_SKILLS) {
      const skill = map.skills.find((entry) => entry.name === name);
      assert.ok(skill, name);
      assert.equal(skill.role, 'stage');
      assert.deepEqual(skill.steps.map((step) => step.number), [1, 2, 3, 4, 5], name);
      for (const step of skill.steps) assert.ok(step.doneWhen, `${name} step ${step.number}`);
    }
  });

  it('hand work to each other, so a change reaches every document', () => {
    const calls = (name) => new Set(map.skills.find((entry) => entry.name === name).steps.flatMap((step) => [...step.calls, ...step.names]));
    assert.ok(calls('to-business-requirements').has('to-decision-table'));
    assert.ok(calls('to-product-requirements').has('to-entity-relationships'));
    assert.ok(calls('to-entity-relationships').has('to-product-requirements'));
    assert.ok(calls('to-decision-table').has('to-business-requirements'));
  });

  it('link only to files that are installed with them', () => {
    const core = corePack().dir;
    const files = [
      ...DOCUMENT_SKILLS.flatMap((name) =>
        readdirSync(join(core, 'skills', name)).map((file) => join(core, 'skills', name, file)),
      ),
      join(core, 'workflow', 'DOCUMENTS.md'),
      join(core, 'skills', 'new-feature', 'SOURCE-DOCUMENTS.md'),
      join(core, 'skills', 'to-backlog', 'BACKLOG-FORMAT.md'),
      join(core, 'skills', 'domain-modeling', 'SKILL.md'),
      join(core, 'skills', 'compact-history', 'SKILL.md'),
      join(core, 'skills', 'quick-question', 'SKILL.md'),
    ];
    for (const file of files) {
      // Examples inside code fences and code spans show a project's own paths, not ours.
      const text = readFileSync(file, 'utf8').replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
      for (const [, target] of text.matchAll(/\]\((?!https?:|#)([^)#\s]+)(?:#[^)]*)?\)/g)) {
        assert.ok(existsSync(resolve(dirname(file), target)), `${file} links to ${target}`);
      }
    }
  });

  it('link to headings that exist in the document map', () => {
    const map = readFileSync(join(ASSETS, 'workflow', 'DOCUMENTS.md'), 'utf8');
    const anchors = new Set(
      [...map.matchAll(/^#{1,6}\s+(.+)$/gm)].map(([, title]) =>
        title.toLowerCase().replace(/[^a-z0-9 -]/g, '').trim().replace(/\s+/g, '-'),
      ),
    );
    for (const name of DOCUMENT_SKILLS) {
      for (const file of readdirSync(join(ASSETS, 'skills', name))) {
        const text = readFileSync(join(ASSETS, 'skills', name, file), 'utf8');
        for (const [, anchor] of text.matchAll(/workflow\/DOCUMENTS\.md#([a-z0-9-]+)/g)) {
          assert.ok(anchors.has(anchor), `${name}/${file} links to DOCUMENTS.md#${anchor}`);
        }
      }
    }
  });

  it('validates with the core pack alone', () => {
    const findings = validateRepository(
      process.cwd(),
      { ...parseConfig('project: Demo'), plans: join(tempRepo(), 'no-plans') },
      packs,
    );
    assert.deepEqual(findings.errors.map((finding) => finding.message), []);
  });
});

describe('a change to the entity relationship document', () => {
  const skill = readFileSync(join(ASSETS, 'skills', 'to-entity-relationships', 'SKILL.md'), 'utf8');
  const format = readFileSync(join(ASSETS, 'skills', 'to-entity-relationships', 'ENTITY-RELATIONSHIPS-FORMAT.md'), 'utf8');
  const template = readFileSync(join(ASSETS, 'workflow', 'templates', 'entity-relationships.md'), 'utf8');

  it('looks first for what is asked, and adds no second home for one fact', () => {
    assert.match(skill, /\*\*Look first for what is asked\.\*\*/);
    assert.match(skill, /show the user the place and what it says today/);
    assert.match(skill, /a second field for the same thing is no repair/);
    assert.match(skill, /You may propose a change in the same reply, and you write nothing\./);
    assert.match(skill, /Where what you find is close, and you cannot tell that it is the same thing, show it and ask\./);
  });

  it('reads the sections it touches for a small change, and searches the rest', () => {
    assert.match(skill, /For a change to one or two sections, read this document whole, every capability that names the entities you will change, and the decision table/);
  });

  it('asks what creates a record, and gives the answer a line of its own', () => {
    assert.match(skill, /3\. When a record is created: what causes it, and which capability does it\./);
    assert.match(skill, /\*\*Each entity says what creates a record\*\*, in its `Created` line/);
    assert.match(format, /^- \*\*Created:\*\* /m);
    assert.match(format, /^\| `Created` \| What causes a new record, and the capability that does it/m);
    assert.match(template, /^- \*\*Created:\*\* /m);
  });

  it('counts a new field as a change that is a decision first', () => {
    assert.match(skill, /when it changes what is stored or what it means: a new field, a removed or renamed field, a new rule, a different relationship/);
    assert.match(skill, /A new field that a capability or a decision in force already asks for cites that one, and needs no new row/);
    assert.match(skill, /Clearer words for what the document already says need none/);
    assert.match(skill, /A wish in the conversation is not yet a row: record it\./);
  });

  it('shows the rows of today for a change that leaves the overview as it is', () => {
    assert.match(skill, /For a change that leaves the overview as it is, show the rows as they stand today beside the words you propose, and get the same yes\./);
    assert.match(skill, /name in your report each word that is yours/);
  });

  it('proposes a new criterion to the user, and adds only a missing Data line itself', () => {
    assert.match(skill, /where a `Data` line is missing/);
    assert.match(skill, /A new criterion or a new capability is not yours to add from here: propose it to the user first, and write it with `to-product-requirements` after their yes, before the entity changes\./);
  });
});

describe('the audit of the entity relationship document', () => {
  const CONFIG = `project: Demo
backlog: null
sources:
  data:
    label: Entity relationships
    owned: true
    paths:
      - docs/entity-relationships.md
    use: Which data exists
`;
  const entity = (name, lines) => `### ${name}\n\nOne record is one ${name.toLowerCase()}.\n\n${lines.join('\n')}\n\n#### Fields\n\n| Field | Type | Required | Rules | Example |\n| --- | --- | --- | --- | --- |\n`;
  const document = (entities) => `# Demo entity relationship document\n\n## Overview\n\n### Not an entity\n\nText.\n\n## Entities\n\n${entities.join('\n')}\n## Rules across entities\n\n### Not an entity either\n`;
  const audit = (text) => {
    const root = tempRepo();
    writeText(join(root, 'collab-swarm.yml'), CONFIG);
    writeText(join(root, 'docs', 'entity-relationships.md'), text);
    return auditDocuments(root, parseConfig(CONFIG)).findings.filter((finding) => finding.check === 'entity-without-created');
  };

  it('passes entities that each say what creates a record', () => {
    assert.deepEqual(audit(document([entity('Order', ['- **Created:** When a customer pays at checkout']), entity('Pet', ['- **Created:** When the owner lists a pet'])])), []);
  });

  it('reports an entity with no Created line, or an empty one, and names it', () => {
    const findings = audit(document([entity('Order', ['- **Used by:** Checkout']), entity('Pet', ['- **Created:**']), entity('Stock', ['- **Created:** When goods arrive'])]));
    assert.deepEqual(findings.map((finding) => [finding.severity, finding.path, finding.message.split('"')[1]]), [
      ['warning', 'docs/entity-relationships.md', 'Order'],
      ['warning', 'docs/entity-relationships.md', 'Pet'],
    ]);
    assert.match(findings[0].message, /does not say what creates a record\. Add a `Created` line: the cause, and the capability that does it, or the system that fills it/);
  });

  it('reads only the headings under Entities', () => {
    assert.deepEqual(audit(document([])), []);
  });

  it('lists the check after the ones for operations and surfaces', () => {
    const ids = AUDIT_CHECKS.map((check) => check.id);
    assert.equal(ids.indexOf('entity-without-created'), ids.indexOf('surface-without-capability') + 1);
  });

  it('is run by the skill that writes the document, which asks the user and does not guess', () => {
    const skill = readFileSync(join(ASSETS, 'skills', 'to-entity-relationships', 'SKILL.md'), 'utf8');
    assert.match(skill, /npx collab-swarm audit {7}# links, identifiers, and entities with no `Created` line/);
    assert.match(skill, /ask the user what creates its records, and do not guess/);
  });
});
