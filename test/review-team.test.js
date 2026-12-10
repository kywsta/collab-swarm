import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { auditDocuments, filesMatching, identifiersIn } from '../dist/core/audit.js';
import { countReview, parseReview, readReviews } from '../dist/core/reviews.js';
import { buildStepMap } from '../dist/core/steps.js';
import { validateRepository } from '../dist/core/validate.js';
import { parseConfig, serializeConfig } from '../dist/config.js';
import { corePack, loadPacks } from '../dist/packs.js';
import { buildContext, planSync } from '../dist/sync.js';
import { renderMemoryBlock } from '../dist/targets/memory.js';
import { writeText } from '../dist/util/fs.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const CLI = join(HERE, '..', 'dist', 'cli.js');
const ASSETS = join(HERE, '..', 'assets');
const SKILL = join(ASSETS, 'skills', 'review-documents');
const CHECKERS = ['consistency-checker', 'user-advocate', 'domain-expert'];

const scratch = [];
const tempRepo = () => {
  const dir = mkdtempSync(join(tmpdir(), 'collab-swarm-review-'));
  scratch.push(dir);
  return dir;
};
after(() => scratch.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const env = { ...process.env, NO_COLOR: '1' };
const cli = (cwd, ...args) => spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8', env });

const CONFIG = `project: Demo
backlog: docs/delivery-plan.md
sources:
  business:
    label: Business requirements
    paths: [docs/business-requirements/**/*.md]
  product:
    label: Product requirements
    paths: [docs/product-requirements/**/*.md]
  data:
    label: Entity relationship document
    paths: [docs/entity-relationships.md]
  decisions:
    label: Decision table
    paths: [docs/decisions.md]
`;

const BUSINESS = `# Check-in business requirements

## Business rules

| Identifier | Rule | Why | Decision |
| --- | --- | --- | --- |
| BUSINESS-RULE-01 | A guest checks in once. | A second wristband costs money. | [DECISION-1](../decisions.md) |
| BUSINESS-RULE-02 | A child checks in with an adult. | Safety. | None |

## Requirements

| Identifier | Requirement | Priority | Source |
| --- | --- | --- | --- |
| CHECK-IN-01 | Staff check a guest in at the gate. | Must have | Operations |
| CHECK-IN-02 | Staff see who has not arrived. | Should have | Operations |
`;

const PRODUCT = `# Check-in product requirements

## Check a guest in

Traces to: [CHECK-IN-01](../business-requirements/check-in.md#requirements), [CHECK-IN-02](../business-requirements/check-in.md#requirements)

Data: [Guest](../entity-relationships.md#guest)

The gate obeys BUSINESS-RULE-01 and BUSINESS-RULE-02.

## Traceability

| Business requirement | Capability | Notes |
| --- | --- | --- |
| [CHECK-IN-01](../business-requirements/check-in.md#requirements) | [Check a guest in](#check-a-guest-in) | |
| [CHECK-IN-02](../business-requirements/check-in.md#requirements) | [Check a guest in](#check-a-guest-in) | |
`;

const DATA = `# Entity relationship document

## Guest

Used by: [Check a guest in](product-requirements/check-in.md#check-a-guest-in)
`;

const DECISIONS = `# Demo decision table

## Decisions in force

| Decision | Topic | What was decided | Why | Decided by | Decided on | Applies to |
| --- | --- | --- | --- | --- | --- | --- |
| DECISION-1 | One check-in | A guest checks in once. | Cost. | Owner | 2026-11-09 | [Business rules](business-requirements/check-in.md#business-rules) |
`;

/** A small project whose documents agree; each test breaks one thing. */
function project(changes = {}) {
  const root = tempRepo();
  const files = {
    'collab-swarm.yml': CONFIG,
    'docs/business-requirements/check-in.md': BUSINESS,
    'docs/product-requirements/check-in.md': PRODUCT,
    'docs/entity-relationships.md': DATA,
    'docs/decisions.md': DECISIONS,
    ...changes,
  };
  for (const [path, content] of Object.entries(files)) writeText(join(root, path), content);
  return root;
}

const audit = (root) => auditDocuments(root, parseConfig(readFileSync(join(root, 'collab-swarm.yml'), 'utf8')));
const of = (report, check) => report.findings.filter((finding) => finding.check === check);

describe('the audit', () => {
  it('finds nothing in documents that agree', () => {
    const report = audit(project());
    assert.deepEqual(report.findings, []);
    assert.equal(report.documents.length, 4);
    assert.equal(report.identifiers, 5);
  });

  it('reports a link to a file that is not there, and to a heading that is not there', () => {
    const report = audit(
      project({
        'docs/entity-relationships.md': `${DATA}\nSee [the plan](delivery.md) and [the rules](business-requirements/check-in.md#rules).\n`,
      }),
    );
    const links = of(report, 'broken-link');
    assert.equal(links.length, 2);
    assert.ok(links.every((finding) => finding.severity === 'error' && finding.path === 'docs/entity-relationships.md'));
    assert.match(links[0].message, /no file is at `docs\/delivery\.md`/);
    assert.match(links[1].message, /has no heading `#rules`/);
  });

  it('follows a repeated heading, and leaves examples and web links alone', () => {
    const report = audit(
      project({
        'docs/entity-relationships.md': [
          DATA,
          '## Notes',
          '',
          '## Notes',
          '',
          '[Second notes](#notes-1), [the site](https://example.com/missing), and `[an example](nowhere.md)`.',
          '',
          '```markdown',
          '[Another example](also-nowhere.md)',
          '```',
          '',
        ].join('\n'),
      }),
    );
    assert.deepEqual(of(report, 'broken-link'), []);
  });

  it('reports an identifier defined twice in one document as a problem', () => {
    const report = audit(
      project({
        'docs/business-requirements/check-in.md': BUSINESS.replace(
          '| CHECK-IN-02 | Staff see',
          '| CHECK-IN-01 | Staff see',
        ),
      }),
    );
    const [twice] = of(report, 'duplicate-identifier');
    assert.equal(twice.severity, 'error');
    assert.match(twice.message, /`CHECK-IN-01` is defined twice in this document/);
  });

  it('reports a decision number used by two documents, and only warns about a requirement listed in two', () => {
    const report = audit(
      project({
        'docs/delivery-plan.md': [
          '# Demo delivery plan',
          '',
          '| Decision | Question | Asked by | Decider | Working assumption |',
          '| --- | --- | --- | --- | --- |',
          '| D1 | Which gate opens first? | Developer 1 | Owner | The north gate |',
          '',
        ].join('\n'),
        'docs/business-requirements/tickets.md': [
          '# Tickets',
          '',
          '| Identifier | Requirement |',
          '| --- | --- |',
          '| CHECK-IN-01 | Tickets are scanned. |',
          '',
        ].join('\n'),
      }),
    );
    const duplicates = of(report, 'duplicate-identifier');
    assert.deepEqual(
      duplicates.map((finding) => [finding.path, finding.severity]).sort(),
      [
        ['docs/business-requirements/tickets.md', 'warning'],
        ['docs/delivery-plan.md', 'error'],
      ],
    );
  });

  it('reports a citation of an identifier nothing defines, in a numbering the documents use', () => {
    const report = audit(
      project({
        'docs/product-requirements/check-in.md': `${PRODUCT}\nSee BUSINESS-RULE-09, BUSINESS-RULE-9 again, and DECISION-4.\n`,
      }),
    );
    const cited = of(report, 'undefined-identifier');
    assert.deepEqual(cited.map((finding) => finding.message.match(/`([^`]+)`/)[1]).sort(), ['BUSINESS-RULE-09', 'DECISION-4']);
    assert.ok(cited.every((finding) => finding.severity === 'error'));
  });

  it('does not mistake ordinary text for a citation', () => {
    const report = audit(
      project({
        'docs/product-requirements/check-in.md':
          `${PRODUCT}\nFiles are UTF-8, dates follow ISO-8601, and section 4, decision 7 explains why. BUSINESS-RULE-1 applies.\n`,
      }),
    );
    assert.deepEqual(of(report, 'undefined-identifier'), []);
  });

  it('reads a decision in each of its spellings, and a padded number as the same number', () => {
    assert.deepEqual(identifiersIn('DECISION-12, D12 and BUSINESS-RULE-04').map((mention) => mention.key), ['DECISION-12', 'BUSINESS-RULE-4']);
    assert.deepEqual(identifiersIn('the third decision, decision 3, was Decision 3'), []);
  });

  it('warns about a business requirement no product requirement mentions, unless it was withdrawn', () => {
    const report = audit(
      project({
        'docs/business-requirements/check-in.md': `${BUSINESS}| CHECK-IN-03 | Staff print a spare wristband. | Could have | Operations |\n| CHECK-IN-04 | Withdrawn by DECISION-1. | Could have | Operations |\n`,
      }),
    );
    const untraced = of(report, 'untraced-requirement');
    assert.equal(untraced.length, 1);
    assert.equal(untraced[0].severity, 'warning');
    assert.match(untraced[0].message, /`CHECK-IN-03`/);
  });

  it('warns about a decision in force that names no document', () => {
    const report = audit(
      project({
        'docs/decisions.md': `${DECISIONS}| DECISION-2 | Gate hours | The gate opens at nine. | Staff start at eight. | Owner | 2026-11-10 | |\n| DECISION-3 | Staff shirts | Staff wear blue. | Visible. | Owner | 2026-11-10 | No document change |\n`,
      }),
    );
    const [unapplied, ...rest] = of(report, 'decision-not-applied');
    assert.deepEqual(rest, []);
    assert.match(unapplied.message, /`DECISION-2` names no document/);
  });

  it('warns about a document too long to hold in one reading, and never about the delivery plan', () => {
    const long = `${Array.from({ length: 420 }, (_, index) => `Line ${index}.`).join('\n')}\n`;
    const report = audit(
      project({ 'docs/entity-relationships.md': DATA + long, 'docs/delivery-plan.md': `# Plan\n\n${long}` }),
    );
    assert.deepEqual(of(report, 'long-document').map((finding) => finding.path), ['docs/entity-relationships.md']);
  });

  it('finds the files a glob or a directory names without walking installed packages', () => {
    const root = project({ 'node_modules/pkg/docs/readme.md': '# Not ours\n' });
    assert.deepEqual(filesMatching(root, ['docs/business-requirements', '**/readme.md']), [
      'docs/business-requirements/check-in.md',
    ]);
  });
});

describe('the audit command', () => {
  it('exits clean on documents that agree, and on a project init has just seeded', () => {
    const clean = cli(project(), 'audit');
    assert.equal(clean.status, 0, clean.stderr);
    assert.match(clean.stdout, /Audited 4 documents · 5 identifiers defined/);

    const root = tempRepo();
    assert.equal(cli(root, 'init', '--yes').status, 0);
    const seeded = cli(root, 'audit');
    assert.equal(seeded.status, 0, seeded.stdout + seeded.stderr);
  });

  it('exits 1 on a problem, groups findings under plain titles, and narrows to a named document', () => {
    const root = project({
      'docs/entity-relationships.md': `${DATA}\n[Gone](gone.md)\n`,
      'docs/decisions.md': `${DECISIONS}| DECISION-2 | Gate hours | The gate opens at nine. | Staff. | Owner | 2026-11-10 | |\n`,
    });
    const all = cli(root, 'audit');
    assert.equal(all.status, 1);
    assert.match(all.stdout, /Broken links \(1\)/);
    assert.match(all.stdout, /Decisions in force that name no document \(1\)/);
    assert.match(all.stderr, /1 problem to repair, 1 more to look at/);

    const narrowed = cli(root, 'audit', 'docs/decisions.md');
    assert.equal(narrowed.status, 0);
    assert.doesNotMatch(narrowed.stdout, /Broken links/);

    const json = JSON.parse(cli(root, 'audit', '--json').stdout);
    assert.equal(json.ok, false);
    assert.deepEqual(json.findings.map((finding) => finding.check), ['broken-link', 'decision-not-applied']);
  });
});

const RECORD = `# Document review: check-in

## Summary

| Finding | Severity | In one sentence | Checker | Route | Status |
| --- | --- | --- | --- | --- | --- |
| [FINDING-1](#finding-1--two-trial-lengths) | Blocks approval | The free trial has two lengths | Consistency checker | Repair | Repaired on 2026-12-01 |
| [FINDING-2](#finding-2--a-child-must-type) | Blocks approval | A child is told to type | User advocate | Decision needed | Open |
| [FINDING-3](#finding-3--no-pace) | Should fix | Nothing paces the lessons | Domain expert | Decision needed | Became DECISION-7 |
| [FINDING-4](#finding-4--a-long-name) | Note | A screen has a long name | User advocate | Repair | Dismissed by the owner: it is the brand |
| [FINDING-5](#finding-5--no-state) | Should fix | A state is not described | User advocate | Decision needed | Open |

## Findings

### FINDING-1 · Two trial lengths

### FINDING-2 · A child must type

### FINDING-3 · No pace

### FINDING-4 · A long name

### FINDING-5 · No state
`;

describe('review records', () => {
  it('are read from their summary table, whatever the status cell adds after its first word', () => {
    const record = parseReview(RECORD, '.collab-swarm/reviews/check-in.md');
    assert.equal(record.scope, 'check-in');
    assert.equal(record.title, 'Document review: check-in');
    assert.deepEqual(record.findings.map((finding) => finding.state), ['repaired', 'open', 'decision', 'dismissed', 'open']);
    assert.deepEqual(record.findings.filter((finding) => finding.blocking).map((finding) => finding.id), ['FINDING-2']);
    assert.equal(record.findings[1].sentence, 'A child is told to type');
    assert.equal(record.findings[1].checker, 'User advocate');
    assert.deepEqual(countReview(record), { open: 2, blocking: 1, repaired: 1, decisions: 1, dismissed: 1 });
    assert.deepEqual(record.problems, []);
  });

  it('name what is wrong with a record a program cannot rely on, and never read an unknown status as settled', () => {
    const broken = parseReview(
      RECORD.replace('| Open |\n| [FINDING-3]', '| Nearly done |\n| [FINDING-3]').replace('### FINDING-5 · No state\n', '') +
        '### FINDING-9 · Nobody listed me\n',
      'r.md',
    );
    assert.equal(broken.findings[1].state, 'open');
    assert.equal(broken.findings[1].blocking, true);
    assert.equal(broken.problems.length, 3);
    assert.match(broken.problems.join('\n'), /FINDING-2 has the status "Nearly done"/);
    assert.match(broken.problems.join('\n'), /FINDING-5 is in the summary and has no block/);
    assert.match(broken.problems.join('\n'), /FINDING-9 has a block and is missing from the summary table/);
    assert.match(parseReview('# Notes\n', 'r.md').problems[0], /has no summary table/);
  });

  it('are listed by the reviews command, which stops a script only when asked to check', () => {
    const none = cli(project(), 'reviews');
    assert.equal(none.status, 0);
    assert.match(none.stdout, /No document review is open/);

    const root = project({ '.collab-swarm/reviews/check-in.md': RECORD });
    assert.equal(readReviews(root).length, 1);
    const listed = cli(root, 'reviews');
    assert.equal(listed.status, 0);
    assert.match(listed.stdout, /2 open, 1 of them block approval · 1 repaired, 1 decision, 1 dismissed/);
    assert.match(listed.stdout, /FINDING-2 A child is told to type — Blocks approval, Decision needed/);
    assert.doesNotMatch(listed.stdout, /FINDING-1 /);
    assert.match(listed.stderr, /1 open finding blocks approval/);

    assert.equal(cli(root, 'reviews', '--check').status, 1);
    assert.equal(cli(root, 'reviews', 'no-such-scope').status, 1);
    const json = JSON.parse(cli(root, 'reviews', '--json').stdout);
    assert.equal(json.ok, false);
    assert.equal(json.records[0].counts.blocking, 1);

    const settled = project({ '.collab-swarm/reviews/check-in.md': RECORD.replace('Decision needed | Open |\n| [FINDING-3]', 'Decision needed | Became DECISION-8 |\n| [FINDING-3]') });
    assert.equal(cli(settled, 'reviews', '--check').status, 0);
  });

  it('are checked by validate, so a record that lost its table is noticed', () => {
    const root = project({ '.collab-swarm/reviews/check-in.md': '# Document review: check-in\n\nNo table here.\n' });
    const config = { ...parseConfig(CONFIG), plans: 'no-plans' };
    const warnings = validateRepository(root, config, loadPacks(root, [])).warnings;
    assert.ok(warnings.some((finding) => finding.path === '.collab-swarm/reviews/check-in.md' && /no summary table/.test(finding.message)));
  });

  it('follow a format that gives the reader a work list and the user a numbered change list', () => {
    const format = readFileSync(join(SKILL, 'FINDINGS-FORMAT.md'), 'utf8');
    assert.match(format, /^## The change list$/m);
    assert.match(format, /\| Edit \| Where \| Now \| Change to \|/);
    assert.match(format, /^## What to do next$/m);
    assert.match(format, /\| Finding \| Severity \| In one sentence \| Checker \| Route \| Status \|/);
    const skill = readFileSync(join(SKILL, 'SKILL.md'), 'utf8');
    assert.match(skill, /is `Decision needed`\. Prepare the edit anyway/);
    assert.match(skill, /list each place the change list does not reach/);
    assert.match(skill, /npx collab-swarm reviews/);
  });
});

describe('the team settings', () => {
  const YAML = `project: Demo
team:
  domainExpert:
    field: Teaching English as a foreign language
    evidence: [docs/reference/**/*.md]
  userAdvocate:
    users: [docs/business-requirements/**/*.md]
`;

  it('are read from collab-swarm.yml and written back unchanged', () => {
    const config = parseConfig(YAML);
    assert.equal(config.team.domainExpert.field, 'Teaching English as a foreign language');
    assert.deepEqual(config.team.domainExpert.evidence, ['docs/reference/**/*.md']);
    assert.deepEqual(config.team.userAdvocate.users, ['docs/business-requirements/**/*.md']);
    assert.deepEqual(parseConfig(serializeConfig(config)).team, config.team);
  });

  it('are empty and unwritten until a project sets them', () => {
    const config = parseConfig('project: Demo');
    assert.deepEqual(config.team, { domainExpert: { field: null, evidence: [] }, userAdvocate: { users: [] } });
    assert.doesNotMatch(serializeConfig(config), /team:/);
  });

  it('are flagged by validate when they name files that are not there', () => {
    const root = project();
    const config = { ...parseConfig(CONFIG + YAML.replace('project: Demo\n', '')), plans: 'no-plans' };
    const warnings = validateRepository(root, config, loadPacks(root, [])).warnings.map((finding) => finding.message);
    assert.equal(warnings.filter((message) => message.includes('team.')).length, 1);
    assert.match(warnings.find((message) => message.includes('team.')), /`team\.domainExpert\.evidence` names `docs\/reference\/\*\*\/\*\.md`/);
  });
});

describe('the review-documents skill', () => {
  const packs = loadPacks(process.cwd(), []);
  const map = buildStepMap(packs, { plansDir: '.docs/changes' });
  const skill = map.skills.find((entry) => entry.name === 'review-documents');
  const read = (file) => readFileSync(join(SKILL, file), 'utf8');

  it('ships in the core pack as a stage skill whose seven steps each say when they are done', () => {
    assert.ok(skill);
    assert.equal(skill.role, 'stage');
    assert.deepEqual(skill.steps.map((step) => step.number), [1, 2, 3, 4, 5, 6, 7]);
    for (const step of skill.steps) assert.ok(step.doneWhen, `step ${step.number}`);
  });

  it('declares three checkers, each with a brief that is installed with the skill', () => {
    const agents = corePack().agents.filter((agent) => agent.kind === 'checker' && agent.skill === 'review-documents');
    assert.deepEqual(agents.map((agent) => agent.name).sort(), [...CHECKERS].sort());
    for (const agent of agents) {
      assert.equal(agent.skill, 'review-documents');
      assert.ok(existsSync(join(SKILL, agent.brief)), agent.brief);
      assert.ok(agent.description.length > 40, agent.name);
      assert.ok(read('SKILL.md').includes(`(${agent.brief})`), `SKILL.md links to ${agent.brief}`);
    }
  });

  it('keeps every checker read-only, quoting, and silent about sources it has not read', () => {
    for (const agent of corePack().agents.filter((entry) => entry.kind === 'checker' && entry.skill === 'review-documents')) {
      const brief = read(agent.brief);
      assert.match(brief, /\*\*Read only\.\*\* You change no file, and you decide nothing/, agent.name);
      assert.match(brief, /\*\*Quote exactly\.\*\*/, agent.name);
      assert.match(brief, /## Kinds of finding/, agent.name);
      assert.match(brief, /coverage list/, agent.name);
    }
    assert.match(read('DOMAIN-EXPERT.md'), /\*\*Never invent a source\.\*\*/);
    assert.match(read('USER-ADVOCATE.md'), /Do not invent a person/);
  });

  it('never repairs, decides or deletes on its own', () => {
    const text = read('SKILL.md');
    assert.match(text, /never changes a document without an approved change list/);
    assert.match(text, /A finding is never deleted, never repaired without approval, and never settled by the coordinator/);
    assert.match(text, /Drop a finding whose quote is not in the document/);
    assert.match(text, /Stop after three rounds/);
  });

  it('links only to files and headings that are installed with it', () => {
    const anchorsOf = (text) =>
      new Set(
        [...text.replace(/```[\s\S]*?```/g, '').matchAll(/^#{1,6}\s+(.+)$/gm)].map(([, title]) =>
          title.toLowerCase().replace(/[^a-z0-9 -]/g, '').trim().replace(/\s+/g, '-'),
        ),
      );
    for (const file of readdirSync(SKILL)) {
      // Examples inside code fences and code spans show a project's own paths, not ours.
      const text = read(file).replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
      for (const [, target, anchor] of text.matchAll(/\]\((?!https?:|#)([^)#\s]+)(?:#([^)]*))?\)/g)) {
        const path = resolve(SKILL, target);
        assert.ok(existsSync(path), `${file} links to ${target}`);
        if (anchor) assert.ok(anchorsOf(readFileSync(path, 'utf8')).has(anchor), `${file} links to ${target}#${anchor}`);
      }
    }
  });

  it('is offered by the skills that write the documents, and named in the document contract', () => {
    for (const name of ['to-business-requirements', 'to-product-requirements', 'to-entity-relationships']) {
      const text = readFileSync(join(ASSETS, 'skills', name, 'SKILL.md'), 'utf8');
      assert.match(text, /You wrote this document, so you do not judge it\. Offer `review-documents`/, name);
    }
    const contract = readFileSync(join(ASSETS, 'workflow', 'DOCUMENTS.md'), 'utf8');
    const review = readFileSync(join(ASSETS, 'workflow', 'topics', 'document-review.md'), 'utf8');
    assert.match(review, /^## Review before approval$/m);
    assert.match(contract, /approved only after \[a review\]\(topics\/document-review\.md#review-before-approval\)/);
  });
});

describe('what sync installs for the review team', () => {
  const plan = (targets) => {
    const root = tempRepo();
    return planSync(root, parseConfig(`project: Demo\ntargets: [${targets.join(', ')}]`), '0.0.0');
  };

  it('writes one read-only sub-agent per checker for Claude Code, pointing at the brief it installs', () => {
    const files = new Map(plan(['claude']).files.map((file) => [file.path, file]));
    for (const name of CHECKERS) {
      const agent = files.get(`.claude/agents/${name}.md`);
      assert.ok(agent, name);
      assert.equal(agent.mode, 'managed');
      assert.match(agent.content, new RegExp(`^---\\nname: ${name}\\n`));
      assert.match(agent.content, /^tools: Read, Grep, Glob$/m);
      const brief = agent.content.match(/Your brief is `([^`]+)`/)[1];
      assert.ok(files.has(brief), `${name} points at ${brief}`);
    }
  });

  it('hands the same briefs to the generic agents target without sub-agent files, and emits native sub-agents for Cursor', () => {
    const genericPaths = plan(['agents']).files.map((file) => file.path);
    assert.deepEqual(genericPaths.filter((path) => path.includes('/agents/')), []);
    for (const brief of ['CONSISTENCY-CHECKER.md', 'USER-ADVOCATE.md', 'DOMAIN-EXPERT.md', 'FINDINGS-FORMAT.md']) {
      assert.ok(genericPaths.includes(`.agents/skills/review-documents/${brief}`), brief);
    }

    const cursorFiles = new Map(plan(['cursor']).files.map((file) => [file.path, file]));
    for (const name of CHECKERS) {
      const agent = cursorFiles.get(`.cursor/agents/${name}.md`);
      assert.ok(agent, name);
      assert.match(agent.content, /^readonly: true$/m);
    }
    assert.ok(cursorFiles.has('.cursor/commands/review-documents.md'));
  });

  it('tells every agent who the team is and what it knows about the project', () => {
    const block = (yaml) => {
      const root = tempRepo();
      return renderMemoryBlock(buildContext(root, parseConfig(yaml), '0.0.0'), '.agents/workflow');
    };
    const unset = block('project: Demo');
    assert.match(unset, /^## Document review team$/m);
    assert.match(unset, /Not set yet: the field the product must succeed in/);
    assert.match(unset, /Not set yet: where the user groups are described/);
    assert.match(unset, /\*\*A maker never approves its own work\.\*\*/);
    assert.match(unset, /`Review the documents`/);

    const set = block(
      'project: Demo\nteam:\n  domainExpert:\n    field: Teaching English\n    evidence: [docs/reference/**/*.md]\n  userAdvocate:\n    users: [PRODUCT.md]\n',
    );
    assert.match(set, /The field: Teaching English\. The evidence: `docs\/reference\/\*\*\/\*\.md`/);
    assert.match(set, /The user groups in `PRODUCT\.md`/);
  });
});
