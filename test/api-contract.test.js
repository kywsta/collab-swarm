import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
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
const CLI = join(HERE, '..', 'dist', 'cli.js');
const ASSETS = join(HERE, '..', 'assets');
const asset = (...parts) => readFileSync(join(ASSETS, ...parts), 'utf8');
const SKILL = asset('skills', 'to-api-contract', 'SKILL.md');
const FORMAT = asset('skills', 'to-api-contract', 'API-CONTRACT-FORMAT.md');
const TEMPLATE = asset('workflow', 'templates', 'api-contract.md');
const DOCUMENTS = asset('workflow', 'DOCUMENTS.md');

const scratch = [];
const tempRepo = () => {
  const dir = mkdtempSync(join(tmpdir(), 'collab-swarm-api-'));
  scratch.push(dir);
  return dir;
};
after(() => scratch.forEach((dir) => rmSync(dir, { recursive: true, force: true })));
const cli = (cwd, ...args) => spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8', env: { ...process.env, NO_COLOR: '1' } });

const CONFIG = `project: Demo
backlog: null
sources:
  product:
    label: Product requirements
    paths:
      - docs/product-requirements/**/*.md
    use: What the product does
  api:
    label: API contract
    owned: true
    paths:
      - docs/api/**/*.md
    use: The operations this project defines
`;
const PRODUCT = '# Voting product requirements\n\n## Capabilities\n\n### Vote for one contestant\n\n- **Operations:** [Cast a vote](../api/voting.md#cast-a-vote)\n\nA participant chooses one contestant.\n';
const operation = (name, lines) => `### ${name}\n\n\`POST /votes\`\n\nRecords one vote.\n\n${lines.join('\n')}\n\n#### Errors\n\n| When | Status | Code | What the caller should do |\n| --- | --- | --- | --- |\n`;
const contract = (operations, more = '') => `# Voting API contract\n\n## Overview\n\nWhat the service does.\n\n## Operations\n\n${operations.join('\n')}\n${more}`;
const SERVES = '- **Serves:** [Vote for one contestant](../product-requirements/voting.md#vote-for-one-contestant)';

function audit(contractText) {
  const root = tempRepo();
  writeText(join(root, 'collab-swarm.yml'), CONFIG);
  writeText(join(root, 'docs', 'product-requirements', 'voting.md'), PRODUCT);
  writeText(join(root, 'docs', 'api', 'voting.md'), contractText);
  return { root, findings: auditDocuments(root, parseConfig(CONFIG)).findings };
}

describe('the audit of an API contract', () => {
  it('passes a contract whose operations each serve a capability', () => {
    const { findings } = audit(contract([operation('Cast a vote', [SERVES, '- **Status:** Agreed'])]));
    assert.deepEqual(findings, []);
  });

  it('reports an operation that serves no capability, and names it', () => {
    const { findings, root } = audit(contract([operation('Cast a vote', [SERVES]), operation('Delete every vote', ['- **Status:** Agreed']), operation('Export the votes', ['- **Serves:** the reporting team'])]));
    const unserved = findings.filter((finding) => finding.check === 'operation-without-capability');
    assert.deepEqual(unserved.map((finding) => [finding.severity, finding.path, finding.message.match(/"(.*?)"/)[1]]), [
      ['warning', 'docs/api/voting.md', 'Delete every vote'],
      ['warning', 'docs/api/voting.md', 'Export the votes'],
    ]);
    assert.match(unserved[0].message, /Link the capability it carries on its `Serves` line, or ask whether the operation is needed/);
    assert.ok(unserved[0].line > 1);
    const printed = cli(root, 'audit');
    assert.match(printed.stdout, /Operations of the API contract that serve no capability/);
    assert.equal(printed.status, 0, 'a warning does not fail the audit');
  });

  it('leaves a withdrawn operation, a heading outside Operations, and an example in a code block alone', () => {
    const text = contract(
      [operation('Cast a vote', [SERVES]), operation('Count by hand', ['- **Status:** Withdrawn'])],
      '\n## Events\n\n### Vote recorded\n\nSent once for every vote.\n\n```markdown\n## Operations\n\n### An example with no link\n```\n',
    );
    assert.deepEqual(audit(text).findings.filter((finding) => finding.check === 'operation-without-capability'), []);
  });

  it('reports a Serves link to a capability that is not there as a broken link', () => {
    const { findings } = audit(contract([operation('Cast a vote', ['- **Serves:** [Vote twice](../product-requirements/voting.md#vote-twice)'])]));
    assert.deepEqual(findings.map((finding) => finding.check), ['broken-link']);
  });

  it('lists the new check with the others, before the long documents', () => {
    const ids = AUDIT_CHECKS.map((check) => check.id);
    assert.ok(ids.indexOf('operation-without-capability') > ids.indexOf('decision-not-applied'));
    assert.ok(ids.indexOf('operation-without-capability') < ids.indexOf('long-document'));
  });
});

describe('the to-api-contract skill', () => {
  it('has five steps that each say when they are done', () => {
    const map = buildStepMap(loadPacks(process.cwd(), []), { plansDir: '.docs/changes' });
    const skill = map.skills.find((entry) => entry.name === 'to-api-contract');
    assert.equal(skill.role, 'stage');
    assert.deepEqual(skill.steps.map((step) => step.number), [1, 2, 3, 4, 5]);
    for (const step of skill.steps) assert.ok(step.doneWhen, `step ${step.number}`);
  });

  it('knows which side of the wire the repository is on', () => {
    assert.match(SKILL, /\| `owned: true` \| Defines the contract \|/);
    assert.match(SKILL, /\| No `api` source yet \| Not known \| Ask the user which side this repository is on\. Do not conclude it from the code/);
    assert.match(SKILL, /The requirements and the decisions say what must be true\. An agreed machine-readable contract says the shapes\. The code says only what happens today/);
    assert.match(SKILL, /Behaviour that only a decision describes, and no capability carries, is a question/);
    assert.match(SKILL, /An operation the other team has not delivered is `Proposed`, and the wait is a gate in the delivery plan/);
    assert.match(SKILL, /The code shows what is served today; it does not decide what should be/);
  });

  it('holds the four rules that keep a contract honest', () => {
    for (const rule of ['An operation exists because a capability needs it', 'Every refusal is an error a caller can tell apart', 'The contract speaks the project\'s words', 'Nothing a caller relies on changes in silence']) {
      assert.match(SKILL, new RegExp(`\\*\\*${rule}\\*\\*`), rule);
    }
    assert.match(SKILL, /What happens when the same request arrives twice/);
    assert.match(SKILL, /get a clear yes before writing the detail/);
    assert.match(SKILL, /The yes covers what that message shows: the conventions, the operations, their paths, their error codes and the proposals/);
    assert.match(SKILL, /\| A proposal \| Something you can recommend and the user can settle by saying yes/);
    assert.match(SKILL, /\| A question \| A fact only the owner knows, or a choice the contract cannot be written without/);
    assert.match(SKILL, /A proposal the user asked you to make is still a proposal until they have seen it/);
    assert.match(SKILL, /also when the code already serves it/);
    assert.match(SKILL, /When two errors can apply to one request, say which one the caller gets/);
  });

  it('sorts a change by whether it breaks a caller, and makes a breaking one a decision first', () => {
    assert.match(SKILL, /A new operation, a new field in a response, a new input that is not required \| No \|/);
    assert.match(SKILL, /A field removed or renamed, a type changed, a new required input, a new error for a request that worked.*\| Yes \|/);
    assert.match(SKILL, /A change that breaks a caller is a decision first\. Record it with `to-decision-table`, name every caller you can find/);
    assert.match(SKILL, /A first contract written for code that already runs, where no contract document existed, is a special case/);
    assert.match(SKILL, /a contract that a caller uses, or is being built against/);
    assert.match(SKILL, /The user's request for such a change is the wish, not yet the decision/);
    assert.match(SKILL, /\| A new name on the wire for a field that exists \| The same change to the field's name in the entity relationship document\. The two names never differ \|/);
    assert.match(SKILL, /\| A field the entity relationship document does not have \| Its name, its type and its rule from the user/);
    assert.match(SKILL, /Asked for, not made: `stagePosition` becomes `order` \(open, DECISION-12\)/);
    assert.match(SKILL, /\| Nobody in this session knows \| A question for the owner, before any caller builds against the contract \|/);
    assert.match(SKILL, /A difference is a defect, and is said first, when the code breaks a business rule, a decision, a requirement or an acceptance criterion, or when it lets a caller change or read something no document allows/);
    assert.match(SKILL, /`Delivered` only when the service answers as this document says/);
  });

  it('keeps one home for a shape, and no real data or secret in an example', () => {
    assert.match(SKILL, /Where the project has a machine-readable contract, that file holds the shapes/);
    assert.match(SKILL, /does not copy the field lists/);
    assert.match(SKILL, /A proposal goes into neither file as agreed/);
    assert.match(SKILL, /Where the project has no such tool, say that the file was not checked/);
    assert.match(SKILL, /Never a real person's data, and never a secret, a token or a key/);
    assert.match(SKILL, /A field that holds personal data says so/);
    assert.match(SKILL, /Check each example against its tables/);
  });

  it('writes the links in both directions, and does not judge its own document', () => {
    assert.match(SKILL, /fill `Serves` with a link to every capability it carries, and `Data` with a link to every entity/);
    assert.match(SKILL, /add an `Operations` line with a link to each operation/);
    assert.match(SKILL, /the `Operations` lines and that one row, are all this skill writes in another document/);
    assert.match(SKILL, /For a change, repair the lines the change touches\. Offer the rest/);
    assert.match(SKILL, /add it with `to-entity-relationships`, never only here/);
    assert.match(SKILL, /You wrote this document, so you do not judge it\. Offer `review-documents`/);
  });

  it('links only to places that exist', () => {
    const contracts = asset('workflow', 'topics', 'document-contracts.md');
    assert.match(contracts, /^## The API contract$/m);
    assert.match(DOCUMENTS, /^## The shape every document shares$/m);
    assert.match(SKILL, /topics\/document-contracts\.md#the-api-contract/);
    assert.match(SKILL, /\(API-CONTRACT-FORMAT\.md\)/);
    assert.match(FORMAT, /DOCUMENTS\.md#the-shape-every-document-shares/);
    assert.ok(existsSync(join(ASSETS, 'workflow', 'templates', 'api-contract.md')));
    for (const name of ['to-decision-table', 'to-entity-relationships', 'to-backlog', 'review-documents', 'investigate-defect']) {
      assert.match(SKILL, new RegExp('`' + name + '`'), name);
      assert.ok(existsSync(join(ASSETS, 'skills', name, 'SKILL.md')), name);
    }
  });
});

describe('the API contract format and template', () => {
  it('give every error a stable code and something for the caller to do', () => {
    assert.match(FORMAT, /\| When \| Status \| Code \| What the caller should do \|/);
    assert.match(FORMAT, /The status alone never tells two refusals apart/);
    assert.match(FORMAT, /Never empty\. "Try again later", "ask the user to sign in", "do not try again" are three different answers/);
    assert.match(TEMPLATE, /\| When \| Status \| Code \| What the caller should do \|/);
  });

  it('name an operation in plain words, with its links and what happens when it is sent twice', () => {
    for (const text of [FORMAT, TEMPLATE]) {
      for (const line of ['Serves', 'Data', 'Called by', 'Who may call it', 'Status', 'Sent twice']) assert.match(text, new RegExp(`- \\*\\*${line}:\\*\\*`), line);
    }
    assert.match(FORMAT, /Plain words for what the caller gets, as a capability is named\. Not the method and the path/);
    for (const status of ['Proposed', 'Agreed', 'Delivered', 'Withdrawn']) assert.match(FORMAT, new RegExp(`\\| \`${status}\` \\|`), status);
  });

  it('use type words that need no decoding, the same in both files', () => {
    const words = "Text, Whole number, Decimal number, Yes or no, Date, Date and time, One of a list (name the values), Reference to another entity (name it; on the wire it is that entity's identifier), List (say of what), Object (give it a table of its own)";
    assert.ok(FORMAT.includes(words));
    assert.ok(TEMPLATE.includes(words));
  });

  it('agree with themselves about a request that is sent twice', () => {
    const example = FORMAT.slice(FORMAT.indexOf('### Cast a vote'), FORMAT.indexOf('#### Example'));
    assert.match(example, /\*\*Sent twice:\*\* The second request records nothing, and gets `VOTE_ALREADY_CAST`/);
    assert.match(example, /\| The participant has already voted in this event \| `409` \| `VOTE_ALREADY_CAST` \|/);
    assert.match(FORMAT, /`Sent twice` \|.*It must agree with the errors table/);
    assert.match(example, /When voting is closed and the participant has also voted, the caller gets `VOTING_CLOSED`/);
  });

  it('name a field the same way in a request and in a response, by one naming rule', () => {
    assert.match(FORMAT, /\| `contestant` \| Body \| Reference to Contestant \| Yes \|/);
    assert.match(FORMAT, /\| `contestant` \| Reference to Contestant \| Yes \| The contestant the vote is for \|/);
    assert.match(FORMAT, /\| \*\*Names\*\* \| How the name of a field in the entity relationship document is written on the wire/);
    assert.match(FORMAT, /\| \*\*Status numbers\*\* \|/);
    for (const line of ['Address', 'Who the caller is', 'Names', 'Status numbers', 'Errors', 'Lists', 'Formats', 'Repeated requests', 'Change', 'Limits']) {
      assert.match(FORMAT, new RegExp(`\\| \\*\\*${line}\\*\\* \\|`), line);
      assert.match(TEMPLATE, new RegExp(`^\\| ${line} \\|`, 'm'), line);
    }
  });

  it('keep operations at one level, because the audit reads every such heading as an operation', () => {
    assert.match(FORMAT, /Operations are not grouped under headings of their own/);
    assert.doesNotMatch(FORMAT, /grouped by the capability area/);
    assert.match(TEMPLATE, /Do not group them under headings of their own/);
  });

  it('say what changes when the project has a machine-readable contract', () => {
    assert.match(FORMAT, /^## With a machine-readable contract$/m);
    assert.match(FORMAT, /\| The errors table \| Kept\./);
    assert.match(FORMAT, /Such a file has no place inside it to link to, so the name is how a reader finds it/);
    assert.match(FORMAT, /\| The `Request` and `Response` headings \| Kept, each with one sentence that says where the fields are/);
    assert.match(FORMAT, /is not added to the file until the user agrees/);
  });

  it('keep the open questions as a list of links, which the audit does not read as new decisions', () => {
    assert.match(FORMAT, /Never a table whose first column is `Decision`: the audit reads such a table as a second definition of each decision/);
    assert.match(SKILL, /\*\*The `Open questions` section is a list of links\.\*\*/);
    assert.match(TEMPLATE, /Do not make this a table/);
    const list = audit(contract([operation('Cast a vote', [SERVES])], '\n## Open questions\n\n- [DECISION-7](../decisions.md): what the app receives\n'));
    assert.deepEqual(list.findings.filter((finding) => finding.check === 'duplicate-identifier'), []);
  });

  it('pass the audit themselves when a project starts from the template', () => {
    const root = tempRepo();
    writeText(join(root, 'collab-swarm.yml'), CONFIG);
    writeText(join(root, 'docs', 'product-requirements', 'area.md'), '# Area product requirements\n\n### Capability name\n\nWhat the user can do.\n');
    writeText(join(root, 'docs', 'business-requirements', 'area.md'), '# Area business requirements\n');
    writeText(join(root, 'docs', 'entity-relationships.md'), '# Entities\n\n### Entity name\n\nOne record.\n');
    writeText(join(root, 'docs', 'decisions.md'), '# Decisions\n');
    writeText(join(root, 'docs', 'api', 'service.md'), TEMPLATE);
    const findings = auditDocuments(root, parseConfig(CONFIG)).findings;
    assert.deepEqual(findings.map((finding) => `${finding.check}: ${finding.message}`), []);
  });
});

describe('the API contract among the other documents', () => {
  it('is a document some projects add, which a project without callers leaves out', () => {
    const contracts = asset('workflow', 'topics', 'document-contracts.md');
    assert.match(DOCUMENTS, /\[the API contract\]\(topics\/document-contracts\.md#the-api-contract\)/);
    assert.match(contracts, /that is a shape, not an omission/);
    assert.match(contracts, /\| API contract \| What may one program ask of another, what comes back, and what can go wrong\? \| `api` \| `to-api-contract` \|/);
    assert.match(contracts, /\| An operation \| The capabilities it carries \| A `Serves` line/);
    assert.match(contracts, /\| A product capability that crosses the wire \| The operations that carry it \| An `Operations` line/);
    assert.match(DOCUMENTS, /\| An error a caller reads \| Capital words joined by underscores/);
  });

  it('is known to the skills that write its neighbours', () => {
    assert.match(asset('skills', 'to-product-requirements', 'PRODUCT-REQUIREMENTS-FORMAT.md'), /\| `Operations` \| Only where one program asks another for something/);
    assert.match(asset('skills', 'to-product-requirements', 'SKILL.md'), /a fourth, `Operations`, which \[?`to-api-contract`/);
    assert.match(asset('skills', 'to-entity-relationships', 'SKILL.md'), /update it with \[?`to-api-contract`(?:\]\([^)]+\))?: a renamed or removed field breaks a caller/);
    assert.match(asset('skills', 'new-feature', 'SOURCE-DOCUMENTS.md'), /Write them with the `to-api-contract` skill/);
  });

  it('is named in every agent guide, which says which skill writes it and never calls it missing', () => {
    const withContract = renderMemoryBlock(buildContext(tempRepo(), parseConfig(CONFIG), '0.0.0'), '.agents/workflow');
    assert.match(withContract, /\| API contract \| `docs\/api\/\*\*\/\*\.md` \|.*\| `to-api-contract` \|/);
    assert.doesNotMatch(renderMemoryBlock(buildContext(tempRepo(), parseConfig('project: Demo'), '0.0.0'), '.agents/workflow'), /no API contract/i);
    const block = renderMemoryBlock(buildContext(tempRepo(), parseConfig('project: Demo'), '0.0.0'), '.agents/workflow');
    assert.match(block, /`Write the API contract for <service>`/);
    assert.match(block, /breaking changes need a decision/);
  });
});
