import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { mockupsConfigured, parseConfig, serializeConfig } from '../dist/config.js';
import { buildStepMap } from '../dist/core/steps.js';
import { validateRepository } from '../dist/core/validate.js';
import { corePack, loadPacks } from '../dist/packs.js';
import { buildContext, planSync } from '../dist/sync.js';
import { renderMemoryBlock } from '../dist/targets/memory.js';
import { writeText } from '../dist/util/fs.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const CLI = join(HERE, '..', 'dist', 'cli.js');
const ASSETS = join(HERE, '..', 'assets');
const asset = (...parts) => readFileSync(join(ASSETS, ...parts), 'utf8');

const scratch = [];
const tempRepo = () => {
  const dir = mkdtempSync(join(tmpdir(), 'collab-swarm-mockups-'));
  scratch.push(dir);
  return dir;
};
after(() => scratch.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const env = { ...process.env, NO_COLOR: '1' };
const cli = (cwd, ...args) => spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8', env });

describe('mockups configuration', () => {
  it('omits mockups by default and round-trips html and figma settings', () => {
    const plain = parseConfig('project: Demo');
    assert.equal(plain.mockups, null);
    assert.equal(mockupsConfigured(plain.mockups), false);
    assert.doesNotMatch(serializeConfig(plain), /^mockups:/m);

    const htmlYaml = [
      'project: Demo',
      'mockups:',
      '  kind: html',
      '  paths:',
      '    - mockups/**',
      '  check: python3 mockups/check_click_through.py',
      '',
    ].join('\n');
    const html = parseConfig(htmlYaml);
    assert.equal(mockupsConfigured(html.mockups), true);
    assert.deepEqual(html.mockups, {
      kind: 'html',
      paths: ['mockups/**'],
      check: 'python3 mockups/check_click_through.py',
    });
    assert.deepEqual(parseConfig(serializeConfig(html)).mockups, html.mockups);

    const figmaYaml = [
      'project: Demo',
      'mockups:',
      '  kind: figma',
      '  url: https://www.figma.com/design/abc123/App',
      '  paths:',
      '    - docs/design/figma.md',
      '',
    ].join('\n');
    const figma = parseConfig(figmaYaml);
    assert.deepEqual(figma.mockups, {
      kind: 'figma',
      url: 'https://www.figma.com/design/abc123/App',
      paths: ['docs/design/figma.md'],
    });
    assert.deepEqual(parseConfig(serializeConfig(figma)).mockups, figma.mockups);
  });

  it('rejects invalid mockups configuration cleanly', () => {
    assert.throws(() => parseConfig('project: Demo\nmockups:\n  kind: sketch\n'), /mockups\.kind.*html, figma/);
    assert.throws(() => parseConfig('project: Demo\nmockups: mockups/\n'), /must be a YAML mapping/);
  });
});

describe('init detection, validation, and doctor for mockups', () => {
  it('auto-detects local HTML/CSS/JS mockups in mockups/ during init', () => {
    const root = tempRepo();
    execFileSync('git', ['init', '--quiet', '--initial-branch=main'], { cwd: root, env });
    writeText(join(root, 'mockups/learner-app/welcome.html'), '<!doctype html><html><body><h1>Welcome</h1></body></html>\n');

    const result = cli(root, 'init', '--yes', '--target', 'agents');
    assert.equal(result.status, 0, result.stderr);
    const config = parseConfig(readFileSync(join(root, 'collab-swarm.yml'), 'utf8'));
    assert.deepEqual(config.mockups, { kind: 'html', paths: ['mockups/**'] });

    const guide = readFileSync(join(root, 'AGENTS.md'), 'utf8');
    assert.match(guide, /^## User interface mockups$/m);
    assert.match(guide, /Local HTML\/CSS\/JS mockups at `mockups\/\*\*`/);

    const doctor = cli(root, 'doctor');
    assert.equal(doctor.status, 0, doctor.stderr);
    assert.match(doctor.stdout, /UI mockups: HTML\/CSS\/JS \(mockups\/\*\*, 1 file\(s\), editable after alignment\)/);
  });

  it('supports --mockups figma --mockups-url during init and rejects invalid values', () => {
    const root = tempRepo();
    execFileSync('git', ['init', '--quiet', '--initial-branch=main'], { cwd: root, env });

    const invalid = cli(root, 'init', '--yes', '--target', 'agents', '--mockups', 'sketch');
    assert.equal(invalid.status, 64);
    assert.match(invalid.stderr, /Unknown `--mockups` kind/);

    const ok = cli(
      root,
      'init',
      '--yes',
      '--target',
      'agents',
      '--mockups',
      'figma',
      '--mockups-url',
      'https://www.figma.com/design/xyz/Demo',
    );
    assert.equal(ok.status, 0, ok.stderr);
    const config = parseConfig(readFileSync(join(root, 'collab-swarm.yml'), 'utf8'));
    assert.deepEqual(config.mockups, {
      kind: 'figma',
      paths: [],
      url: 'https://www.figma.com/design/xyz/Demo',
    });

    const doctor = cli(root, 'doctor');
    assert.equal(doctor.status, 0, doctor.stderr);
    assert.match(doctor.stdout, /UI mockups: Figma \(https:\/\/www\.figma\.com\/design\/xyz\/Demo, read-only\)/);
  });

  it('validates html and figma mockups settings and warns on misconfiguration', () => {
    const root = tempRepo();
    const packs = loadPacks(root, []);

    const missingHtmlPaths = validateRepository(
      root,
      { ...parseConfig('project: Demo\nmockups:\n  kind: html\n'), plans: 'no-plans', backlog: null },
      packs,
    );
    assert.ok(missingHtmlPaths.errors.some((finding) => /mockups\.paths.*must name at least one/.test(finding.message)));

    const unmatchedHtml = validateRepository(
      root,
      { ...parseConfig('project: Demo\nmockups:\n  kind: html\n  paths: [mockups/**]\n'), plans: 'no-plans', backlog: null },
      packs,
    );
    assert.ok(unmatchedHtml.warnings.some((finding) => /matches no file/.test(finding.message)));

    const figmaNoLocationWithCheck = validateRepository(
      root,
      {
        ...parseConfig('project: Demo\nmockups:\n  kind: figma\n  check: npm run check-mockups\n'),
        plans: 'no-plans',
        backlog: null,
      },
      packs,
    );
    assert.ok(figmaNoLocationWithCheck.warnings.some((finding) => /neither `mockups\.url` nor `mockups\.paths`/.test(finding.message)));
    assert.ok(figmaNoLocationWithCheck.warnings.some((finding) => /never edit Figma files/.test(finding.message)));
  });
});

describe('agent guide and sub-agent emission for mockups', () => {
  const guideFor = (yaml) => {
    const root = tempRepo();
    return renderMemoryBlock(buildContext(root, parseConfig(yaml), '0.0.0'), '.agents/workflow');
  };

  it('omits the UI mockups section when unconfigured and tailors it for html vs figma', () => {
    const none = guideFor('project: Demo');
    assert.doesNotMatch(none, /^## User interface mockups$/m);
    assert.match(none, /`Check \/ align the mockups`.*`align-mockups`/);

    const html = guideFor('project: Demo\nmockups:\n  kind: html\n  paths: [mockups/**]\n  check: python3 mockups/check.py\n');
    assert.match(html, /^## User interface mockups$/m);
    assert.match(html, /Local HTML\/CSS\/JS mockups at `mockups\/\*\*` \(check: `python3 mockups\/check\.py`\)/);
    assert.match(html, /UI-impacting changes only/);
    assert.match(html, /update the HTML\/CSS\/JS mockups only after approval/);

    const figma = guideFor('project: Demo\nmockups:\n  kind: figma\n  url: https://www.figma.com/design/demo\n');
    assert.match(figma, /^## User interface mockups$/m);
    assert.match(figma, /Figma \(`https:\/\/www\.figma\.com\/design\/demo`\)\. \*\*Read-only:\*\* agents never edit Figma files/);
    assert.match(figma, /UI-impacting changes only/);
    assert.match(figma, /list exact Figma updates for the user/);
  });

  it('emits read-only mockup-checker sub-agents across all targets with checker model routing', () => {
    const root = tempRepo();
    const config = parseConfig(
      'project: Demo\ntargets: [claude, cursor, codex, opencode, antigravity]\nmodels:\n  claude:\n    checker: sonnet\n  cursor:\n    checker: auto\n  codex:\n    checker: gpt-5.4-mini\n  opencode:\n    checker: openai/gpt-5.4-mini\n  antigravity:\n    checker: flash\n',
    );
    const files = new Map(planSync(root, config, '0.0.0').files.map((file) => [file.path, file.content]));

    const claudeAgent = files.get('.claude/agents/mockup-checker.md');
    assert.ok(claudeAgent);
    assert.match(claudeAgent, /^tools: Read, Grep, Glob$/m);
    assert.match(claudeAgent, /^model: sonnet$/m);
    assert.match(claudeAgent, /align-mockups\/MOCKUP-CHECKER\.md/);
    assert.match(claudeAgent, /edit no mockup/);

    const cursorAgent = files.get('.cursor/agents/mockup-checker.md');
    assert.ok(cursorAgent);
    assert.match(cursorAgent, /^readonly: true$/m);
    assert.match(cursorAgent, /^model: auto$/m);

    const codexAgent = files.get('.codex/agents/mockup-checker.toml');
    assert.ok(codexAgent);
    assert.match(codexAgent, /^name = "mockup-checker"$/m);
    assert.match(codexAgent, /^model = "gpt-5\.4-mini"$/m);

    const opencodeAgent = files.get('.opencode/agents/mockup-checker.md');
    assert.ok(opencodeAgent);
    assert.match(opencodeAgent, /edit: deny/);
    assert.match(opencodeAgent, /^model: openai\/gpt-5\.4-mini$/m);

    const agAgent = files.get('.agents/plugins/collab-swarm/agents/mockup-checker.md');
    assert.ok(agAgent);
    assert.match(agAgent, /^subagent: true$/m);
    assert.match(agAgent, /- read_file/m);
    const routeScript = files.get('.agents/plugins/collab-swarm/route-model.mjs');
    assert.match(routeScript, /"mockup-checker": "flash"/);
  });
});

describe('the align-mockups skill and workflow integrations', () => {
  const packs = loadPacks(process.cwd(), []);
  const map = buildStepMap(packs, { plansDir: '.docs/changes' });
  const skillText = asset('skills', 'align-mockups', 'SKILL.md');
  const briefText = asset('skills', 'align-mockups', 'MOCKUP-CHECKER.md');

  it('ships align-mockups as a stage skill with five steps and a read-only mockup-checker brief', () => {
    const skill = map.skills.find((entry) => entry.name === 'align-mockups');
    assert.ok(skill);
    assert.equal(skill.role, 'stage');
    assert.deepEqual(skill.steps.map((step) => step.number), [1, 2, 3, 4, 5]);
    for (const step of skill.steps) assert.ok(step.doneWhen, `step ${step.number}`);

    const agent = corePack().agents.find((entry) => entry.name === 'mockup-checker');
    assert.ok(agent);
    assert.equal(agent.kind, 'checker');
    assert.equal(agent.skill, 'align-mockups');
    assert.ok(existsSync(join(ASSETS, 'skills', 'align-mockups', agent.brief)));

    assert.match(briefText, /\*\*Read only\.\*\* You change no file, and you decide nothing/);
    assert.match(briefText, /\*\*Quote exactly\.\*\*/);
    assert.match(briefText, /## Kinds of finding/);
    assert.match(briefText, /coverage list/);
    assert.match(briefText, /Never guess unseen Figma frames/);
  });

  it('enforces UI-impact-only scope, neutral conflict handling, approval for HTML edits, and Figma read-only boundary', () => {
    assert.match(skillText, /Only check when the UI is impacted/);
    assert.match(skillText, /Inconsistency in the mockup/);
    assert.match(skillText, /Outdated domain documentation/);
    assert.match(skillText, /Wait for the user's clear approval before editing any mockup file/);
    assert.match(skillText, /Agents \*\*never\*\* edit Figma files/);
    assert.match(skillText, /mockups\.check/);
  });

  it('is integrated into document review, planning, implementation, code review, small changes, and workflow contracts', () => {
    assert.match(asset('workflow', 'DOCUMENTS.md'), /topics\/document-contracts\.md#user-interface-mockups/);
    assert.match(asset('workflow', 'topics', 'document-contracts.md'), /^## User interface mockups$/m);
    assert.match(asset('workflow', 'topics', 'document-review.md'), /Mockup checker/);
    assert.match(asset('workflow', 'topics', 'feature-planning.md'), /align-mockups/);

    for (const name of [
      'review-documents',
      'to-decision-table',
      'to-design-brief',
      'to-requirements',
      'implement',
      'small-change',
      'deliver-change',
    ]) {
      assert.match(asset('skills', name, 'SKILL.md'), /align-mockups/, name);
    }
    assert.match(asset('skills', 'code-review', 'SKILL.md'), /mockups:/);
    assert.match(asset('skills', 'review-documents', 'SKILL.md'), /mockup-checker/);
    assert.match(asset('skills', 'review-documents', 'FINDINGS-FORMAT.md'), /Mockup checker/);
  });
});
