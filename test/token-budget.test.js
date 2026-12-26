import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { trimFailureOutput } from '../dist/commands/check.js';
import { parseModelSpec } from '../dist/commands/models.js';
import { commandForRole, formatCommandArgs } from '../dist/commands/run.js';
import { DEFAULT_CONFIG, parseConfig, serializeConfig } from '../dist/config.js';
import { HEALTHY_TOKEN_BUDGET, measureContextBudget } from '../dist/core/budget.js';
import { loadPacks } from '../dist/packs.js';
import { planSync } from '../dist/sync.js';
import { renderMemoryBlock } from '../dist/targets/memory.js';
import { writeText } from '../dist/util/fs.js';
import { readFrontMatter } from '../dist/util/yaml.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const CLI = join(HERE, '..', 'dist', 'cli.js');
const ASSETS = join(HERE, '..', 'assets');
const cli = (cwd, ...args) => spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8' });

const scratch = [];
const tempRepo = () => {
  const dir = mkdtempSync(join(tmpdir(), 'collab-swarm-token-budget-'));
  scratch.push(dir);
  return dir;
};
after(() => scratch.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const EXPECTED_MODEL_INVOKED = new Set([
  'whats-next',
  'deliver-change',
  'run-delivery',
  'small-change',
  'investigate-defect',
  'quick-question',
  'new-feature',
  'refactor',
  'review-documents',
  'align-mockups',
  'review-implementation',
  'to-decision-table',
  'answer-review',
  'security-review',
  'handing-over',
  'resolving-merge-conflicts',
]);

const EXPECTED_TOPICS = [
  'topics/feature-planning.md',
  'topics/small-and-maintenance.md',
  'topics/delivery-loop.md',
  'topics/releases-and-feedback.md',
  'topics/rule-sets-and-repositories.md',
  'topics/code-graph.md',
  'topics/plain-names.md',
  'topics/document-contracts.md',
  'topics/document-review.md',
];

function walkMarkdown(dir) {
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walkMarkdown(full));
    else if (entry.name.endsWith('.md')) results.push(full);
  }
  return results;
}

function headingsIn(file) {
  const text = readFileSync(file, 'utf8');
  return new Set(
    [...text.matchAll(/^#{1,6}\s+(.+)$/gm)].map(([, title]) =>
      title.toLowerCase().replace(/[^a-z0-9 -]/g, '').trim().replace(/\s+/g, '-'),
    ),
  );
}

describe('always-loaded token budgets', () => {
  it('keeps the generated agent guide block under 10,500 characters for a typical project', () => {
    const config = {
      ...DEFAULT_CONFIG,
      checks: [{ name: 'test', run: 'npm test' }],
      sources: {
        business: { label: 'Business requirements', paths: ['docs/business.md'], use: 'business goals' },
        product: { label: 'Product requirements', paths: ['docs/product.md'], use: 'user behaviour' },
        decisions: { label: 'Decision table', paths: ['docs/decisions.md'], use: 'settled choices' },
      },
      backlog: 'docs/backlog.md',
    };
    const packs = loadPacks(process.cwd(), []);
    const block = renderMemoryBlock(
      { config, packs, root: '.', workflow: new Map(), skills: packs.skills, rules: packs.rules, version: '0' },
      '.claude/workflow',
    );
    assert.ok(
      block.length <= 10500,
      `Generated agent guide is ${block.length} characters (~${Math.round(block.length / 4)} tokens), exceeding 10,500 characters`,
    );
  });

  it('keeps model-invoked skill descriptions concise and disables auto-invocation on internal and manual skills', () => {
    const skillsDir = join(ASSETS, 'skills');
    const names = readdirSync(skillsDir).sort();
    let activeDescriptionCharacters = 0;
    let disabledCount = 0;

    for (const name of names) {
      const text = readFileSync(join(skillsDir, name, 'SKILL.md'), 'utf8');
      const front = readFrontMatter(text);
      assert.ok(front, `${name} must have YAML frontmatter`);
      const description = String(front.data.description ?? '');
      assert.ok(description.length > 0, `${name} must have a description`);

      const disabled = front.data['disable-model-invocation'] === true;
      if (EXPECTED_MODEL_INVOKED.has(name)) {
        assert.equal(disabled, false, `${name} should stay model-invoked`);
        assert.ok(description.length <= 180, `${name} description is ${description.length} characters (max 180)`);
        activeDescriptionCharacters += description.length;
      } else {
        assert.equal(disabled, true, `${name} should set disable-model-invocation: true`);
        disabledCount++;
      }
    }

    assert.equal(disabledCount, names.length - EXPECTED_MODEL_INVOKED.size);
    assert.ok(
      activeDescriptionCharacters <= 3200,
      `Active skill descriptions total ${activeDescriptionCharacters} characters (~${Math.round(activeDescriptionCharacters / 4)} tokens), exceeding 3,200 characters`,
    );
  });

  it('keeps every core SKILL.md body under Antigravity 24,000-byte preloaded body limit and hides non-command skills from the slash menu', () => {
    const packs = loadPacks(process.cwd(), []);
    const commandRoles = new Set(['coordinator', 'stage', 'review']);

    for (const skill of packs.skills) {
      const text = readFileSync(join(skill.dir, 'SKILL.md'), 'utf8');
      const front = readFrontMatter(text);
      assert.ok(front, `${skill.name} must have YAML frontmatter`);
      const bodyBytes = Buffer.byteLength(front.body, 'utf8');
      assert.ok(
        bodyBytes <= 24000,
        `${skill.name}/SKILL.md body is ${bodyBytes} bytes, exceeding Antigravity's 24,000-byte limit`,
      );

      if (commandRoles.has(skill.role)) {
        assert.notEqual(
          front.data['disable-slash-command'],
          true,
          `${skill.name} (${skill.role}) should remain invocable as a slash command`,
        );
      } else {
        assert.equal(
          front.data['disable-slash-command'],
          true,
          `${skill.name} (${skill.role}) should set disable-slash-command: true`,
        );
      }
    }
  });
});

describe('workflow and document topic split', () => {
  it('keeps WORKFLOW.md as a short index and syncs all topic files to every target', () => {
    const workflowIndex = readFileSync(join(ASSETS, 'workflow', 'WORKFLOW.md'), 'utf8');
    assert.ok(
      workflowIndex.length <= 3000,
      `WORKFLOW.md index is ${workflowIndex.length} characters (expected <= 3,000)`,
    );

    const root = tempRepo();
    const config = parseConfig('project: Demo\ntargets: [claude, agents, cursor, codex, opencode, antigravity]');
    const plan = planSync(root, config, '0.0.0');
    const paths = new Set(plan.files.map((file) => file.path));

    for (const topic of EXPECTED_TOPICS) {
      assert.ok(paths.has(`.claude/workflow/${topic}`), `.claude/workflow/${topic}`);
      assert.ok(paths.has(`.agents/workflow/${topic}`), `.agents/workflow/${topic}`);
    }
  });

  it('has zero broken relative workflow or cross-skill links across core assets', () => {
    const files = [
      ...walkMarkdown(join(ASSETS, 'skills')).filter((file) => !file.endsWith('-FORMAT.md')),
      ...walkMarkdown(join(ASSETS, 'workflow')).filter((file) => !file.includes(`${join('workflow', 'templates')}`)),
      ...walkMarkdown(join(ASSETS, 'rules')),
    ];

    for (const file of files) {
      const stripped = readFileSync(file, 'utf8')
        .replace(/```[\s\S]*?```/g, '')
        .replace(/`[^`\n]*`/g, '');
      for (const [, target, anchor] of stripped.matchAll(/\]\((?!https?:)([^)#\s]*)(?:#([^)\s]+))?\)/g)) {
        const resolved = target ? resolve(dirname(file), target) : resolve(file);
        assert.ok(existsSync(resolved), `${file} links to missing file "${target}"`);
        if (anchor && resolved.endsWith('.md')) {
          const headings = headingsIn(resolved);
          assert.ok(headings.has(anchor), `${file} links to missing anchor "${target}#${anchor}"`);
        }
      }
    }
  });
});

describe('role-based model routing', () => {
  it('round-trips models and per-role run.commands in config and omits unset defaults', () => {
    const plain = serializeConfig(parseConfig('project: Demo'));
    assert.doesNotMatch(plain, /^models:/m);
    assert.doesNotMatch(plain, /^run:/m);

    const parsed = parseConfig(
      'project: Demo\nmodels:\n  reader: haiku\n  checker: sonnet\n  judge: opus\nrun:\n  command: claude -p {prompt}\n  commands:\n    maker: claude --model sonnet -p {prompt}\n    checker: claude --model haiku -p {prompt}\n',
    );
    assert.deepEqual(parsed.models, { reader: 'haiku', checker: 'sonnet', judge: 'opus', targets: {} });
    assert.deepEqual(parsed.run.commands, {
      maker: 'claude --model sonnet -p {prompt}',
      checker: 'claude --model haiku -p {prompt}',
    });
    const roundTripped = parseConfig(serializeConfig(parsed));
    assert.deepEqual(roundTripped.models, parsed.models);
    assert.deepEqual(roundTripped.run.commands, parsed.run.commands);
  });

  it('emits model frontmatter into .claude/agents/*.md only when configured', () => {
    const root = tempRepo();
    const withoutModels = new Map(
      planSync(root, parseConfig('project: Demo\ntargets: [claude]'), '0.0.0').files.map((f) => [f.path, f.content]),
    );
    assert.doesNotMatch(withoutModels.get('.claude/agents/source-reader.md'), /^model:/m);

    const withModels = new Map(
      planSync(
        root,
        parseConfig('project: Demo\ntargets: [claude]\nmodels:\n  reader: haiku\n  checker: sonnet\n  judge: opus\n'),
        '0.0.0',
      ).files.map((f) => [f.path, f.content]),
    );
    assert.match(withModels.get('.claude/agents/source-reader.md'), /^model: haiku$/m);
    assert.match(withModels.get('.claude/agents/consistency-checker.md'), /^model: sonnet$/m);
    assert.match(withModels.get('.claude/agents/user-advocate.md'), /^model: sonnet$/m);
    assert.match(withModels.get('.claude/agents/domain-expert.md'), /^model: sonnet$/m);
    assert.match(withModels.get('.claude/agents/draft-judge.md'), /^model: opus$/m);
  });

  it('selects per-role delivery loop commands with fallback to run.command', () => {
    const withOverrides = parseConfig(
      'project: Demo\nrun:\n  command: default-agent {prompt}\n  commands:\n    checker: fast-agent {prompt}\n',
    ).run;
    assert.equal(commandForRole(withOverrides, 'checker'), 'fast-agent {prompt}');
    assert.equal(commandForRole(withOverrides, 'maker'), 'default-agent {prompt}');

    const makerOnly = parseConfig('project: Demo\nrun:\n  commands:\n    maker: strong-agent {prompt}\n').run;
    assert.equal(commandForRole(makerOnly, 'maker'), 'strong-agent {prompt}');
    assert.equal(commandForRole(makerOnly, 'checker'), null);
  });

  it('substitutes {prompt}, {role}, and {step} in one pass without corrupting prompt text', () => {
    const promptWithPlaceholders = 'Review how `{role}` and `{step}` are handled in run.ts.';
    const formatted = formatCommandArgs('agent --role {role} --step {step} -p {prompt}', promptWithPlaceholders, {
      role: 'checker',
      step: 'review',
    });
    assert.equal(formatted.program, 'agent');
    assert.deepEqual(formatted.args, ['--role', 'checker', '--step', 'review', '-p', promptWithPlaceholders]);
  });
});

describe('phase-boundary compaction and Claude Code hooks', () => {
  it('seeds a PreCompact reminder hook in .claude/settings.json', () => {
    const root = tempRepo();
    const files = new Map(
      planSync(root, parseConfig('project: Demo\ntargets: [claude]'), '0.0.0').files.map((f) => [f.path, f.content]),
    );
    const settings = JSON.parse(files.get('.claude/settings.json'));
    assert.ok(Array.isArray(settings.hooks?.PreCompact));
    const command = settings.hooks.PreCompact[0].hooks[0].command;
    assert.match(command, /\.collab-swarm\/handover\//);
    assert.match(command, /plan\.yml/);
  });

  it('documents phase-boundary compaction checkpoints in deliver-change and handing-over', () => {
    const deliver = readFileSync(join(ASSETS, 'skills', 'deliver-change', 'SKILL.md'), 'utf8');
    const handover = readFileSync(join(ASSETS, 'skills', 'handing-over', 'SKILL.md'), 'utf8');
    assert.match(deliver, /\/compact/);
    assert.match(deliver, /Never compact mid-ticket/);
    assert.match(handover, /\/compact/);
    assert.match(handover, /Never compact mid-edit/i);
  });
});

describe('compact check output and doctor context-budget reporting', () => {
  it('trims long failure output while keeping short logs intact', () => {
    assert.equal(trimFailureOutput('line 1\nline 2', 10), 'line 1\nline 2');
    const hundred = Array.from({ length: 100 }, (_, i) => `line-${i + 1}`).join('\n');
    const trimmed = trimFailureOutput(hundred, 10);
    assert.match(trimmed, /90 earlier line\(s\) omitted/);
    assert.match(trimmed, /line-100$/);
    assert.doesNotMatch(trimmed, /line-1\b/);
  });

  it('summarizes passing checks in one line with --compact and shows errors on failure', () => {
    const root = tempRepo();
    writeText(
      join(root, 'collab-swarm.yml'),
      [
        'version: 1',
        'project: CompactDemo',
        'targets: [agents]',
        'checks:',
        '  - name: noisy-pass',
        '    run: "node -e \'for (let i = 0; i < 40; i++) console.log(\\"NOISY_PASS_LINE_\\" + i)\'"',
        '  - name: fail-check',
        '    run: "node -e \'console.error(\\"SPECIFIC_FAILURE_REASON\\"); process.exit(1)\'"',
        '',
      ].join('\n'),
    );

    const pass = cli(root, 'check', '--only', 'noisy-pass', '--compact');
    assert.equal(pass.status, 0, pass.stderr);
    assert.doesNotMatch(pass.stdout, /NOISY_PASS_LINE_/);
    assert.match(pass.stdout, /noisy-pass/);
    assert.match(pass.stdout, /All 1 check\(s\) passed/);

    const failed = cli(root, 'check', '--only', 'fail-check', '--compact');
    assert.equal(failed.status, 1);
    assert.match(failed.stdout + failed.stderr, /SPECIFIC_FAILURE_REASON/);

    // Multi-check run with >1 MiB passing output does not trip ENOBUFS
    writeText(
      join(root, 'collab-swarm.yml'),
      [
        'version: 1',
        'project: CompactLarge',
        'targets: [agents]',
        'checks:',
        '  - name: first',
        '    run: "node -e \'console.log(\\"A\\".repeat(1_300_000))\'"',
        '  - name: second',
        '    run: "node -e \'console.log(\\"SECOND_OK\\")\'"',
        '',
      ].join('\n'),
    );
    const large = cli(root, 'check', '--compact');
    assert.equal(large.status, 0, large.stderr);
    assert.match(large.stdout, /first/);
    assert.match(large.stdout, /second/);
    assert.match(large.stdout, /All 2 check\(s\) passed/);
  });

  it('reports always-loaded context budget, heavy CLAUDE.md warnings, and model routing in doctor', () => {
    const root = tempRepo();
    execFileSync('git', ['init', '--quiet', '--initial-branch=main'], { cwd: root });
    const init = cli(root, 'init', '--yes', '--target', 'claude,agents');
    assert.equal(init.status, 0, init.stderr);

    const configPath = join(root, 'collab-swarm.yml');
    const current = readFileSync(configPath, 'utf8');
    writeText(
      configPath,
      `${current}\nmodels:\n  reader: haiku\n  checker: sonnet\nrun:\n  commands:\n    checker: claude --model haiku -p {prompt}\n`,
    );
    assert.equal(cli(root, 'sync').status, 0);

    const plan = planSync(root, parseConfig(readFileSync(configPath, 'utf8')), '0.0.0');
    const budget = measureContextBudget(plan);
    assert.equal(budget.status, 'ok');
    assert.ok(budget.totalTokens <= HEALTHY_TOKEN_BUDGET);
    assert.equal(budget.activeSkills, EXPECTED_MODEL_INVOKED.size);
    assert.ok(budget.guideCharacters > 0);

    const doctor = cli(root, 'doctor');
    assert.equal(doctor.status, 0, doctor.stderr);
    assert.match(doctor.stdout, /Always-loaded context: ~\d+ tokens/);
    assert.match(doctor.stdout, /Model routing: reader=haiku, checker=sonnet, run\.checker=custom/);

    // Oversized CLAUDE.md is still caught even when AGENTS.md is smaller
    const claudeGuide = readFileSync(join(root, 'CLAUDE.md'), 'utf8');
    writeText(join(root, 'CLAUDE.md'), `${claudeGuide}\n${'Extra user context line.\n'.repeat(1000)}`);
    const heavyPlan = planSync(root, parseConfig(readFileSync(configPath, 'utf8')), '0.0.0');
    const heavyBudget = measureContextBudget(heavyPlan);
    assert.equal(heavyBudget.guidePath, 'CLAUDE.md');
    assert.equal(heavyBudget.status, 'heavy');
    const heavyDoctor = cli(root, 'doctor');
    assert.equal(heavyDoctor.status, 0, heavyDoctor.stderr);
    assert.match(heavyDoctor.stdout, /Always-loaded context is heavy: ~\d+ tokens.*CLAUDE\.md/);
  });
});

describe('CLI model configuration (init --models and models command)', () => {
  it('parses model presets and role=model pairs and rejects unknown names', () => {
    assert.deepEqual(parseModelSpec('balanced'), { reader: 'haiku', checker: 'sonnet', judge: 'opus' });
    assert.deepEqual(parseModelSpec('frugal'), { reader: 'haiku', checker: 'haiku', judge: 'sonnet' });
    assert.deepEqual(parseModelSpec('clear'), { reader: null, checker: null, judge: null });
    assert.deepEqual(parseModelSpec('reader=haiku,checker=sonnet,judge=none'), {
      reader: 'haiku',
      checker: 'sonnet',
      judge: null,
    });
    assert.throws(() => parseModelSpec('unknown-preset'), /Unknown model preset/);
    assert.throws(() => parseModelSpec('planner=opus'), /Unknown model role/);
  });

  it('configures models during init with --models and refuses silently ignoring it on an existing project', () => {
    const root = tempRepo();
    execFileSync('git', ['init', '--quiet', '--initial-branch=main'], { cwd: root });
    const init = cli(root, 'init', '--yes', '--target', 'claude', '--models', 'balanced');
    assert.equal(init.status, 0, init.stderr);

    const config = parseConfig(readFileSync(join(root, 'collab-swarm.yml'), 'utf8'));
    assert.deepEqual(config.models, {
      reader: null,
      checker: null,
      judge: null,
      targets: { claude: { reader: 'haiku', checker: 'sonnet', judge: 'opus' } },
    });
    assert.match(readFileSync(join(root, '.claude/agents/source-reader.md'), 'utf8'), /^model: haiku$/m);
    assert.match(readFileSync(join(root, '.claude/agents/consistency-checker.md'), 'utf8'), /^model: sonnet$/m);
    assert.match(readFileSync(join(root, '.claude/agents/draft-judge.md'), 'utf8'), /^model: opus$/m);

    // Re-running init --models on an existing config without --force must fail with guidance
    const rerun = cli(root, 'init', '--yes', '--models', 'frugal');
    assert.equal(rerun.status, 64);
    assert.match(rerun.stderr, /npx collab-swarm models/);
  });

  it('updates, rejects invalid flags, supports --no-sync, and clears models in an existing project', () => {
    const root = tempRepo();
    execFileSync('git', ['init', '--quiet', '--initial-branch=main'], { cwd: root });
    assert.equal(cli(root, 'init', '--yes', '--target', 'claude').status, 0);

    // Valueless flags and conflicting --show must fail instead of no-oping
    assert.equal(cli(root, 'models', '--reader').status, 64);
    assert.equal(cli(root, 'models', '--preset').status, 64);
    assert.equal(cli(root, 'models', '--show', '--preset', 'balanced').status, 64);

    // --no-sync updates config without touching emitted agent files yet
    const noSync = cli(root, 'models', '--preset', 'balanced', '--no-sync');
    assert.equal(noSync.status, 0, noSync.stderr);
    assert.doesNotMatch(readFileSync(join(root, '.claude/agents/source-reader.md'), 'utf8'), /^model:/m);

    // Apply preset with default auto-sync
    const preset = cli(root, 'models', '--preset', 'frugal');
    assert.equal(preset.status, 0, preset.stderr);
    assert.match(readFileSync(join(root, '.claude/agents/source-reader.md'), 'utf8'), /^model: haiku$/m);
    assert.match(readFileSync(join(root, '.claude/agents/consistency-checker.md'), 'utf8'), /^model: haiku$/m);
    assert.match(readFileSync(join(root, '.claude/agents/draft-judge.md'), 'utf8'), /^model: sonnet$/m);

    // Override individual role and per-role run commands
    const custom = cli(
      root,
      'models',
      '--checker',
      'sonnet',
      '--judge',
      'none',
      '--maker-command',
      'claude --model sonnet -p {prompt}',
      '--checker-command',
      'claude --model haiku -p {prompt}',
    );
    assert.equal(custom.status, 0, custom.stderr);
    const json = cli(root, 'models', '--show', '--json');
    assert.equal(json.status, 0, json.stderr);
    const state = JSON.parse(json.stdout);
    assert.deepEqual(state.models, {
      reader: null,
      checker: null,
      judge: null,
      targets: { claude: { reader: 'haiku', checker: 'sonnet', judge: null } },
    });
    assert.deepEqual(state.runCommands, {
      maker: 'claude --model sonnet -p {prompt}',
      checker: 'claude --model haiku -p {prompt}',
    });
    assert.doesNotMatch(readFileSync(join(root, '.claude/agents/draft-judge.md'), 'utf8'), /^model:/m);

    // Clear all overrides
    const cleared = cli(root, 'models', '--clear');
    assert.equal(cleared.status, 0, cleared.stderr);
    assert.doesNotMatch(readFileSync(join(root, 'collab-swarm.yml'), 'utf8'), /^models:/m);
    assert.doesNotMatch(readFileSync(join(root, '.claude/agents/source-reader.md'), 'utf8'), /^model:/m);
  });

  it('supports Antigravity workspace plugin, PreToolUse model routing hook, and deduplicated CLAUDE.md pointer', () => {
    const root = tempRepo();
    execFileSync('git', ['init', '--quiet', '--initial-branch=main'], { cwd: root });
    const init = cli(root, 'init', '--yes', '--target', 'claude,antigravity', '--models', 'balanced');
    assert.equal(init.status, 0, init.stderr);

    // 1. Antigravity rules use trigger: glob + globs: instead of Claude's paths:
    const agRule = readFileSync(join(root, '.agents/rules/feature-plans.md'), 'utf8');
    assert.match(agRule, /^trigger: glob$/m);
    assert.match(agRule, /^globs: .*\.docs\/changes\/\*\*/m);
    assert.doesNotMatch(agRule, /^paths:/m);
    const claudeRule = readFileSync(join(root, '.claude/rules/feature-plans.md'), 'utf8');
    assert.match(claudeRule, /^paths:/m);

    // 2. CLAUDE.md delegates to @AGENTS.md and AGENTS.md stays free of model routing bloat
    const claudeGuide = readFileSync(join(root, 'CLAUDE.md'), 'utf8');
    const agentsGuide = readFileSync(join(root, 'AGENTS.md'), 'utf8');
    assert.match(claudeGuide, /^@AGENTS\.md$/m);
    assert.ok(claudeGuide.length < 400, `CLAUDE.md pointer should be thin, got ${claudeGuide.length} chars`);
    assert.match(agentsGuide, /## Golden rules/);
    assert.doesNotMatch(agentsGuide, /flash_lite/);

    // 3. Claude gets static model frontmatter; Antigravity gets a native workspace plugin + PreToolUse hook
    assert.match(readFileSync(join(root, '.claude/agents/source-reader.md'), 'utf8'), /^model: haiku$/m);
    assert.match(readFileSync(join(root, '.claude/agents/consistency-checker.md'), 'utf8'), /^model: sonnet$/m);
    assert.match(readFileSync(join(root, '.claude/agents/draft-judge.md'), 'utf8'), /^model: opus$/m);

    const pluginRoot = join(root, '.agents/plugins/collab-swarm');
    const pluginManifest = JSON.parse(readFileSync(join(pluginRoot, 'plugin.json'), 'utf8'));
    assert.equal(pluginManifest.name, 'collab-swarm');
    assert.equal(pluginManifest.displayName, 'collab-swarm');

    // Antigravity invokes `.agents/skills/<name>/SKILL.md` natively as `/<name>` and must not emit deprecated `.agents/workflows/` duplicates
    assert.equal(existsSync(join(root, '.agents/workflows')), false);
    assert.equal(existsSync(join(root, '.agents/skills/run-delivery/SKILL.md')), true);
    assert.match(readFileSync(join(root, '.agents/skills/tdd/SKILL.md'), 'utf8'), /^disable-slash-command: true$/m);
    assert.doesNotMatch(readFileSync(join(root, '.agents/skills/run-delivery/SKILL.md'), 'utf8'), /^disable-slash-command:/m);

    const agReader = readFileSync(join(pluginRoot, 'agents/source-reader.md'), 'utf8');
    assert.match(agReader, /^subagent: true$/m);
    assert.match(agReader, /^mainAgent: false$/m);
    assert.match(agReader, /- read_file/m);
    assert.doesNotMatch(agReader, /^model:/m);
    assert.match(agReader, /\.agents\/skills\/handing-over\/SOURCE-READER\.md/);
    assert.equal(existsSync(join(root, '.agents/agents/source-reader.md')), false);

    const hooksConfig = JSON.parse(readFileSync(join(pluginRoot, 'hooks.json'), 'utf8'));
    assert.equal(hooksConfig['collab-swarm-model-routing'].PreToolUse[0].matcher, 'invoke_subagent');
    assert.equal(hooksConfig['collab-swarm-model-routing'].PreToolUse[0].hooks[0].command, 'node ./route-model.mjs');

    const runHook = (args) =>
      JSON.parse(
        execFileSync(process.execPath, [join(pluginRoot, 'route-model.mjs')], {
          cwd: pluginRoot,
          input: JSON.stringify({ toolCall: { name: 'invoke_subagent', args } }),
          encoding: 'utf8',
        }),
      );

    assert.deepEqual(runHook({ TypeName: 'source-reader', Role: 'Reader', Prompt: 'Read docs' }), {
      decision: 'allow',
      overwrite: { Model: 'flash_lite' },
    });
    assert.deepEqual(runHook({ TypeName: 'consistency-checker', Role: 'Checker', Prompt: 'Check', Model: 'inherit' }), {
      decision: 'allow',
      overwrite: { Model: 'flash' },
    });
    assert.deepEqual(runHook({ TypeName: 'draft-judge', Role: 'Judge', Prompt: 'Judge' }), {
      decision: 'allow',
      overwrite: { Model: 'pro' },
    });
    // Explicit non-inherit Model overrides and unrelated sub-agents pass through untouched
    assert.deepEqual(runHook({ TypeName: 'source-reader', Role: 'Reader', Prompt: 'Read', Model: 'pro' }), {
      decision: 'allow',
    });
    assert.deepEqual(runHook({ TypeName: 'browser', Role: 'Browser', Prompt: 'Open page' }), {
      decision: 'allow',
    });

    // 4. Explicit role flag without --target is rejected when multiple tools are configured
    const ambiguous = cli(root, 'models', '--reader', 'flash_lite');
    assert.equal(ambiguous.status, 64);
    assert.match(ambiguous.stderr, /--target/);

    // 5. Updating or clearing Antigravity updates/removes the hook without touching Claude
    const frugalAg = cli(root, 'models', '--target', 'antigravity', '--preset', 'frugal');
    assert.equal(frugalAg.status, 0, frugalAg.stderr);
    assert.deepEqual(runHook({ TypeName: 'consistency-checker', Role: 'Checker', Prompt: 'Check' }), {
      decision: 'allow',
      overwrite: { Model: 'flash_lite' },
    });
    assert.deepEqual(runHook({ TypeName: 'draft-judge', Role: 'Judge', Prompt: 'Judge' }), {
      decision: 'allow',
      overwrite: { Model: 'flash' },
    });
    assert.match(readFileSync(join(root, '.claude/agents/draft-judge.md'), 'utf8'), /^model: opus$/m);

    // 6. Legacy Gemini 4 aliases in config normalise to Antigravity sub-agent tiers
    const legacyAg = cli(
      root,
      'models',
      '--target',
      'antigravity',
      '--reader',
      'gemini-4-hydrogen',
      '--checker',
      'gemini-4-neon',
      '--judge',
      'gemini-4-carbon',
    );
    assert.equal(legacyAg.status, 0, legacyAg.stderr);
    assert.deepEqual(runHook({ TypeName: 'source-reader', Role: 'Reader', Prompt: 'Read' }), {
      decision: 'allow',
      overwrite: { Model: 'flash_lite' },
    });
    assert.deepEqual(runHook({ TypeName: 'user-advocate', Role: 'Checker', Prompt: 'Check' }), {
      decision: 'allow',
      overwrite: { Model: 'flash' },
    });
    assert.deepEqual(runHook({ TypeName: 'draft-judge', Role: 'Judge', Prompt: 'Judge' }), {
      decision: 'allow',
      overwrite: { Model: 'pro' },
    });

    const doctor = cli(root, 'doctor');
    assert.equal(doctor.status, 0, doctor.stderr);
    assert.match(doctor.stdout, /claude\(reader=haiku, checker=sonnet, judge=opus\)/);
    assert.match(doctor.stdout, /antigravity\(reader=gemini-4-hydrogen, checker=gemini-4-neon, judge=gemini-4-carbon\)/);

    const clearAg = cli(root, 'models', '--target', 'antigravity', '--clear');
    assert.equal(clearAg.status, 0, clearAg.stderr);
    assert.equal(existsSync(join(pluginRoot, 'hooks.json')), false);
    assert.equal(existsSync(join(pluginRoot, 'route-model.mjs')), false);
    assert.equal(existsSync(join(pluginRoot, 'plugin.json')), true);
    assert.equal(existsSync(join(pluginRoot, 'agents/source-reader.md')), true);
    assert.match(readFileSync(join(root, '.claude/agents/source-reader.md'), 'utf8'), /^model: haiku$/m);
  });

  it('emits native sub-agent files and per-tool model routing for Cursor, OpenAI Codex, and OpenCode', () => {
    const root = tempRepo();
    execFileSync('git', ['init', '--quiet', '--initial-branch=main'], { cwd: root });
    const init = cli(root, 'init', '--yes', '--target', 'cursor,codex,opencode', '--models', 'balanced');
    assert.equal(init.status, 0, init.stderr);

    // Cursor: .cursor/agents/*.md with readonly: true and balanced preset (reader=fast, checker=auto, judge inherited)
    const cursorReader = readFileSync(join(root, '.cursor/agents/source-reader.md'), 'utf8');
    const cursorChecker = readFileSync(join(root, '.cursor/agents/consistency-checker.md'), 'utf8');
    const cursorJudge = readFileSync(join(root, '.cursor/agents/draft-judge.md'), 'utf8');
    assert.match(cursorReader, /^readonly: true$/m);
    assert.match(cursorReader, /^model: fast$/m);
    assert.match(cursorChecker, /^model: auto$/m);
    assert.doesNotMatch(cursorJudge, /^model:/m);

    // OpenAI Codex: .codex/agents/*.toml with developer_instructions and balanced preset
    const codexReader = readFileSync(join(root, '.codex/agents/source-reader.toml'), 'utf8');
    const codexJudge = readFileSync(join(root, '.codex/agents/draft-judge.toml'), 'utf8');
    assert.match(codexReader, /^name = "source-reader"$/m);
    assert.match(codexReader, /^model = "gpt-5\.4-mini"$/m);
    assert.match(codexReader, /^developer_instructions = """$/m);
    assert.match(codexReader, /\.agents\/skills\/handing-over\/SOURCE-READER\.md/);
    assert.match(codexJudge, /^model = "gpt-5\.4"$/m);

    // OpenCode: .opencode/agents/*.md with mode: subagent, read-only permissions, and optional provider/model
    const opencodeReaderBefore = readFileSync(join(root, '.opencode/agents/source-reader.md'), 'utf8');
    assert.match(opencodeReaderBefore, /^mode: subagent$/m);
    assert.match(opencodeReaderBefore, /edit: deny/);
    assert.match(opencodeReaderBefore, /bash: deny/);
    assert.match(opencodeReaderBefore, /webfetch: deny/);
    assert.doesNotMatch(opencodeReaderBefore, /^model:/m);

    const setOpencode = cli(
      root,
      'models',
      '--target',
      'opencode',
      '--reader',
      'anthropic/claude-haiku-4-5',
      '--checker',
      'openai/gpt-5.4-mini',
    );
    assert.equal(setOpencode.status, 0, setOpencode.stderr);
    assert.match(
      readFileSync(join(root, '.opencode/agents/source-reader.md'), 'utf8'),
      /^model: anthropic\/claude-haiku-4-5$/m,
    );
    assert.match(
      readFileSync(join(root, '.opencode/agents/user-advocate.md'), 'utf8'),
      /^model: openai\/gpt-5\.4-mini$/m,
    );
    assert.doesNotMatch(readFileSync(join(root, '.opencode/agents/draft-judge.md'), 'utf8'), /^model:/m);
  });
});
