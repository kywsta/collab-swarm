import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { parseConfig } from '../dist/config.js';
import { handoverNotes } from '../dist/core/handover.js';
import { buildStepMap } from '../dist/core/steps.js';
import { corePack, loadPacks } from '../dist/packs.js';
import { buildContext, planSync } from '../dist/sync.js';
import { renderMemoryBlock } from '../dist/targets/memory.js';
import { writeText } from '../dist/util/fs.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const ASSETS = join(HERE, '..', 'assets');
const ROOT = join(HERE, '..');
const asset = (...parts) => readFileSync(join(ASSETS, ...parts), 'utf8');

const scratch = [];
const tempRepo = () => {
  const dir = mkdtempSync(join(tmpdir(), 'collab-swarm-review-impl-'));
  scratch.push(dir);
  return dir;
};
after(() => scratch.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

describe('the review-implementation skill', () => {
  const packs = loadPacks(process.cwd(), []);
  const map = buildStepMap(packs, { plansDir: '.docs/changes' });
  const skillText = asset('skills', 'review-implementation', 'SKILL.md');
  const auditorText = asset('skills', 'review-implementation', 'IMPLEMENTATION-AUDITOR.md');
  const checklistText = asset('skills', 'review-implementation', 'SLOP-CHECKLIST.md');

  it('ships as a stage skill with six steps that each say when they are done and a read-only auditor brief', () => {
    const skill = map.skills.find((entry) => entry.name === 'review-implementation');
    assert.ok(skill);
    assert.equal(skill.role, 'stage');
    assert.deepEqual(
      skill.steps.map((step) => step.number),
      [1, 2, 3, 4, 5, 6],
    );
    for (const step of skill.steps) assert.ok(step.doneWhen, `step ${step.number}`);

    const agent = corePack().agents.find((entry) => entry.name === 'implementation-auditor');
    assert.ok(agent);
    assert.equal(agent.kind, 'judge');
    assert.equal(agent.skill, 'review-implementation');
    assert.equal(agent.brief, 'IMPLEMENTATION-AUDITOR.md');
    assert.ok(existsSync(join(ASSETS, 'skills', 'review-implementation', agent.brief)));
    assert.ok(existsSync(join(ASSETS, 'skills', 'review-implementation', 'SLOP-CHECKLIST.md')));
  });

  it('stays strictly read-only, runs visual assessment automatically for UI scopes, and enforces safety limits', () => {
    assert.match(skillText, /\*\*This skill reports and proposes; it changes nothing\.\*\*/);
    assert.match(skillText, /\*\*Visual assessment runs automatically\*\*/);
    assert.match(skillText, /Skip visual assessment only/);
    assert.match(skillText, /\*\*Local copy only\.\*\*/);
    assert.match(skillText, /\*\*Read settings before printing logs\.\*\*/);
    assert.match(skillText, /\*\*Change no code\.\*\*/);
    assert.match(skillText, /\*\*Copy no real personal data\.\*\*/);
    assert.match(skillText, /Check whether the sources disagree before blaming code/);
    assert.match(skillText, /Never start implementing or editing any file without user approval/);
    assert.match(skillText, /Browser console and network health/);
    assert.match(skillText, /Multi-role and persona views/);
    assert.match(skillText, /local static HTTP server/);
    assert.match(skillText, /\.collab-swarm\/handover\/review-<scope>\.md/);

    assert.match(auditorText, /\*\*Read only\.\*\* Change no file/);
    assert.match(auditorText, /\*\*Cite both sides precisely\.\*\*/);
    assert.match(auditorText, /\*\*Expose why tests passed anyway\.\*\*/);
    assert.match(auditorText, /\*\*Never guess unseen Figma frames or live runtime results\.\*\*/);
  });

  it('covers all seven slop patterns, visual assessment checks, and seven-part report format', () => {
    for (const pattern of [
      '1. Hollow or skeletal UI',
      '2. Mockup and design-brief drift',
      '3. Fake, placeholder, or dead assets and data',
      '4. Cross-layer schema and contract mismatches',
      '5. Broken or unpersisted workflows',
      '6. Unmet requirements or ignored decisions',
      '7. Theatrical or missing tests',
    ]) {
      assert.match(checklistText, new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), pattern);
    }

    for (const visualCheck of [
      'Mockup parity',
      'Browser console and network',
      'Multi-role and persona views',
      'Content and field completeness',
      'Media and asset rendering',
      'Interactive controls and feedback',
      'States',
      'Layout, viewport, and locale',
    ]) {
      assert.match(checklistText, new RegExp(`\\*\\*${visualCheck}\\*\\*`), visualCheck);
    }

    for (const section of [
      '### 1. Executive summary',
      '### 2. Alignment matrix',
      '### 3. Findings by severity and root cause',
      '### 4. Visual and mockup parity comparison',
      '### 5. Proposed solutions and execution order',
      '### 6. What was not verified',
      '### 7. Next concrete action',
    ]) {
      assert.match(checklistText, new RegExp(section.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), section);
    }
  });

  it('routes every proposed solution to the right collab-swarm skill and links only to existing skills', () => {
    for (const name of [
      'deliver-change',
      'run-delivery',
      'small-change',
      'investigate-defect',
      'align-mockups',
      'review-documents',
      'to-decision-table',
      'security-review',
    ]) {
      assert.match(skillText, new RegExp('`' + name + '`'), name);
      assert.ok(existsSync(join(ASSETS, 'skills', name, 'SKILL.md')), name);
    }
  });

  it('emits read-only implementation-auditor sub-agents across all targets with strong judge model routing', () => {
    const root = tempRepo();
    const config = parseConfig(
      'project: Demo\ntargets: [claude, cursor, codex, opencode, antigravity]\nmodels:\n  claude:\n    checker: haiku\n    judge: opus\n  cursor:\n    checker: fast\n    judge: auto\n  codex:\n    checker: gpt-5.4-mini\n    judge: gpt-5.4\n  opencode:\n    checker: openai/gpt-5.4-mini\n    judge: openai/gpt-5.4\n  antigravity:\n    checker: flash_lite\n    judge: pro\n',
    );
    const files = new Map(planSync(root, config, '0.0.0').files.map((file) => [file.path, file.content]));

    const claudeAgent = files.get('.claude/agents/implementation-auditor.md');
    assert.ok(claudeAgent);
    assert.match(claudeAgent, /^tools: Read, Grep, Glob$/m);
    assert.match(claudeAgent, /^model: opus$/m);
    assert.match(claudeAgent, /review-implementation\/IMPLEMENTATION-AUDITOR\.md/);
    assert.match(claudeAgent, /audit built code, data, contracts, and tests/);
    assert.doesNotMatch(claudeAgent, /you compare drafts that other agents wrote/);

    const cursorAgent = files.get('.cursor/agents/implementation-auditor.md');
    assert.ok(cursorAgent);
    assert.match(cursorAgent, /^readonly: true$/m);
    assert.match(cursorAgent, /^model: auto$/m);

    const codexAgent = files.get('.codex/agents/implementation-auditor.toml');
    assert.ok(codexAgent);
    assert.match(codexAgent, /^name = "implementation-auditor"$/m);
    assert.match(codexAgent, /^model = "gpt-5\.4"$/m);

    const opencodeAgent = files.get('.opencode/agents/implementation-auditor.md');
    assert.ok(opencodeAgent);
    assert.match(opencodeAgent, /edit: deny/);
    assert.match(opencodeAgent, /^model: openai\/gpt-5\.4$/m);

    const agAgent = files.get('.agents/plugins/collab-swarm/agents/implementation-auditor.md');
    assert.ok(agAgent);
    assert.match(agAgent, /^subagent: true$/m);
    assert.match(agAgent, /- read_file/m);
    const routeScript = files.get('.agents/plugins/collab-swarm/route-model.mjs');
    assert.match(routeScript, /"implementation-auditor": "pro"/);

    // Companion files are synced alongside SKILL.md
    assert.ok(files.has('.agents/skills/review-implementation/SKILL.md'));
    assert.ok(files.has('.agents/skills/review-implementation/IMPLEMENTATION-AUDITOR.md'));
    assert.ok(files.has('.agents/skills/review-implementation/SLOP-CHECKLIST.md'));
    assert.ok(files.has('.cursor/commands/review-implementation.md'));
  });

  it('produces multi-session handover notes readable by upkeep and wires slop guardrails into delivery review and verification', () => {
    const root = tempRepo();
    const templateMatch = checklistText.match(/```markdown\n(# Handover:[\s\S]+?)\n```/);
    assert.ok(templateMatch, 'SLOP-CHECKLIST.md must include a handover note template');
    writeText(join(root, '.collab-swarm', 'handover', 'review-courses.md'), `${templateMatch[1]}\n`);
    const notes = handoverNotes(root);
    assert.equal(notes.length, 1);
    assert.equal(notes[0].file, 'review-courses.md');
    assert.match(notes[0].title, /^Implementation review/);
    assert.equal(notes[0].agreed, false);
    assert.ok(notes[0].work);

    const verifySkill = asset('skills', 'verify-feature', 'SKILL.md');
    assert.match(verifySkill, /review-implementation\/SLOP-CHECKLIST\.md/);
    assert.match(verifySkill, /Visual mockup parity/);
    assert.match(verifySkill, /Browser console and network health/);

    const codeReviewSkill = asset('skills', 'code-review', 'SKILL.md');
    assert.match(codeReviewSkill, /review-implementation\/SLOP-CHECKLIST\.md#the-seven-slop-patterns/);
    assert.match(codeReviewSkill, /theatrical tests/);
  });

  it('is integrated into generated agent guides, workflow contract, README, and user guides', () => {
    const block = renderMemoryBlock(
      buildContext(tempRepo(), parseConfig('project: Demo\ncodeGraph: graphify\n'), '0.0.0'),
      '.agents/workflow',
    );
    assert.match(block, /`Review <area> implementation`/);
    assert.match(block, /`review-implementation`/);
    assert.match(block, /`small-change`, `review-implementation`, `security-review`/);

    assert.match(asset('workflow', 'topics', 'small-and-maintenance.md'), /^## Reviewing delivered implementations$/m);
    assert.match(asset('workflow', 'WORKFLOW.md'), /implementation reviews/);
    assert.match(readFileSync(join(ROOT, 'README.md'), 'utf8'), /Review the courses implementation/);
    assert.match(readFileSync(join(ROOT, 'docs', 'guide', '02-work-with-your-agent.md'), 'utf8'), /`review-implementation`/);
    assert.match(
      readFileSync(join(ROOT, 'docs', 'guide', '07-smaller-work.md'), 'utf8'),
      /^## Review an implemented feature or area$/m,
    );
  });
});
