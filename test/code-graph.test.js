import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { DEFAULT_CONFIG, parseConfig, serializeConfig } from '../dist/config.js';
import { GRAPHIFY_GRAPH_PATH, inspectCodeGraph } from '../dist/core/code-graph.js';
import { loadPacks } from '../dist/packs.js';
import { planSync } from '../dist/sync.js';
import { renderMemoryBlock } from '../dist/targets/memory.js';
import { writeText } from '../dist/util/fs.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const CLI = join(HERE, '..', 'dist', 'cli.js');
const ASSETS = join(HERE, '..', 'assets');

const scratch = [];
const tempDir = (prefix = 'collab-swarm-code-graph-') => {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  scratch.push(dir);
  return dir;
};
after(() => scratch.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const baseEnv = {
  ...process.env,
  NO_COLOR: '1',
  GIT_AUTHOR_NAME: 'Test',
  GIT_AUTHOR_EMAIL: 'test@example.com',
  GIT_COMMITTER_NAME: 'Test',
  GIT_COMMITTER_EMAIL: 'test@example.com',
};

const cli = (cwd, args, env = baseEnv) =>
  spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8', env });

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', env: baseEnv });

/** Creates a fake `graphify` executable in a scratch directory and returns its bin dir. */
function fakeGraphifyBin() {
  const bin = tempDir('collab-swarm-fake-graphify-');
  const script = join(bin, 'graphify');
  writeText(script, '#!/bin/sh\necho "graphify 0.0.0-test"\n');
  chmodSync(script, 0o755);
  return bin;
}

describe('codeGraph configuration and memory block', () => {
  it('round-trips codeGraph: graphify, omits it when unset, and rejects unknown values', () => {
    const plain = serializeConfig(parseConfig('project: Demo'));
    assert.doesNotMatch(plain, /^codeGraph:/m);
    assert.equal(parseConfig('project: Demo').codeGraph, null);

    const enabled = parseConfig('project: Demo\ncodeGraph: graphify\n');
    assert.equal(enabled.codeGraph, 'graphify');
    assert.match(serializeConfig(enabled), /^codeGraph: graphify$/m);
    assert.equal(parseConfig(serializeConfig(enabled)).codeGraph, 'graphify');

    assert.throws(() => parseConfig('project: Demo\ncodeGraph: unknown-tool\n'), /`codeGraph`.*graphify/);
  });

  it('adds a compact Code graph section to generated agent guides only when opted in', () => {
    const packs = loadPacks(process.cwd(), []);
    const withoutGraph = renderMemoryBlock(
      { config: DEFAULT_CONFIG, packs, root: '.', workflow: new Map(), skills: packs.skills, rules: packs.rules, version: '0' },
      '.agents/workflow',
    );
    assert.doesNotMatch(withoutGraph, /^## Code graph$/m);

    const withGraph = renderMemoryBlock(
      {
        config: { ...DEFAULT_CONFIG, codeGraph: 'graphify' },
        packs,
        root: '.',
        workflow: new Map(),
        skills: packs.skills,
        rules: packs.rules,
        version: '0',
      },
      '.agents/workflow',
    );
    assert.match(withGraph, /^## Code graph$/m);
    assert.match(withGraph, /\.agents\/workflow\/topics\/code-graph\.md/);
    assert.ok(
      withGraph.length <= 10500,
      `Generated guide with codeGraph is ${withGraph.length} chars (expected <= 10,500)`,
    );
  });

  it('allowlists read-only graphify subcommands in seeded Claude settings and never write subcommands', () => {
    const root = tempDir();
    const plan = planSync(root, parseConfig('project: Demo\ntargets: [claude]'), '0.0.0');
    const settingsFile = plan.files.find((file) => file.path === '.claude/settings.json');
    assert.ok(settingsFile);
    const settings = JSON.parse(settingsFile.content);
    const allow = settings.permissions.allow;

    assert.ok(allow.includes('Bash(graphify query:*)'));
    assert.ok(allow.includes('Bash(graphify path:*)'));
    assert.ok(allow.includes('Bash(graphify explain:*)'));
    assert.equal(allow.some((entry) => /graphify (extract|update|hook|claude|install)/.test(entry)), false);
  });
});

describe('code-graph workflow topic and exploration skill wiring', () => {
  const EXPLORATION_SKILLS = [
    'quick-question',
    'to-spec',
    'small-change',
    'investigate-defect',
    'map-codebase',
    'refactor',
    'security-review',
    'to-rules',
    'handing-over',
  ];

  it('links all exploration skills to topics/code-graph.md and keeps implement and code-review reading code directly', () => {
    const topic = readFileSync(join(ASSETS, 'workflow', 'topics', 'code-graph.md'), 'utf8');
    assert.match(topic, /--graph <repository-path>\/graphify-out\/graph\.json/);
    assert.match(topic, /--budget 1500/);
    assert.match(topic, /Exit code `3`/);
    assert.match(topic, /Exit code `4`/);
    assert.match(topic, /source-reader/);
    assert.match(topic, /Do not install Graphify's own agent hooks/);

    const workflow = readFileSync(join(ASSETS, 'workflow', 'WORKFLOW.md'), 'utf8');
    assert.match(workflow, /topics\/code-graph\.md/);

    for (const skill of EXPLORATION_SKILLS) {
      const content = readFileSync(join(ASSETS, 'skills', skill, 'SKILL.md'), 'utf8');
      assert.match(content, /\.\.\/\.\.\/workflow\/topics\/code-graph\.md/, `${skill} should link to code-graph topic`);
    }

    for (const directSkill of ['implement', 'code-review']) {
      const content = readFileSync(join(ASSETS, 'skills', directSkill, 'SKILL.md'), 'utf8');
      assert.doesNotMatch(content, /code-graph\.md/, `${directSkill} must read exact code and diffs directly`);
    }
  });
});

describe('doctor, upkeep, and guard code graph hygiene checks', () => {
  it('flags missing CLI, missing graph, unignored graphify-out/, and Git-tracked graphify-out/ cleanly without blocking guard', () => {
    const root = tempDir();
    git(root, 'init', '-q', '-b', 'main');
    assert.equal(cli(root, ['init', '--yes', '--target', 'claude,antigravity']).status, 0);
    assert.equal(cli(root, ['hooks', 'install']).status, 0);

    // 1. Default project (no codeGraph, no graphify-out/) stays completely silent
    const defaultUpkeep = JSON.parse(cli(root, ['upkeep', '--json']).stdout);
    assert.equal(defaultUpkeep.items.find((item) => item.name === 'Code graph'), undefined);

    // 2. Unignored graphify-out/ is caught even without codeGraph: graphify
    writeText(join(root, GRAPHIFY_GRAPH_PATH), '{"nodes":[],"edges":[]}\n');
    const unignored = inspectCodeGraph(root, parseConfig(readFileSync(join(root, 'collab-swarm.yml'), 'utf8')), {
      cliAvailable: true,
    });
    assert.equal(unignored.relevant, true);
    assert.equal(unignored.repositories[0].state, 'unignored');

    const envWithFakeCli = { ...baseEnv, PATH: `${fakeGraphifyBin()}${delimiter}${baseEnv.PATH ?? ''}` };
    const doctorUnignored = cli(root, ['doctor'], envWithFakeCli);
    assert.equal(doctorUnignored.status, 0);
    assert.match(doctorUnignored.stdout, /graphify-out\/` is not ignored by Git/);

    const upkeepUnignored = JSON.parse(cli(root, ['upkeep', '--json'], envWithFakeCli).stdout);
    const cgItem = upkeepUnignored.items.find((item) => item.name === 'Code graph');
    assert.equal(cgItem.state, 'attention');
    assert.match(cgItem.detail.join('\n'), /not in \.gitignore/);

    // 3. Opt in with codeGraph: graphify + ignore graphify-out/ => ready and clear
    writeText(join(root, '.gitignore'), 'graphify-out/\n');
    writeText(join(root, 'collab-swarm.yml'), `${readFileSync(join(root, 'collab-swarm.yml'), 'utf8')}codeGraph: graphify\n`);
    assert.equal(cli(root, ['sync'], envWithFakeCli).status, 0);

    const doctorReady = cli(root, ['doctor'], envWithFakeCli);
    assert.equal(doctorReady.status, 0);
    assert.match(doctorReady.stdout, /✓ Code graph \(This repository\): Graphify map ready at `graphify-out\/graph\.json` \(ignored by Git\)/);

    const upkeepReady = JSON.parse(cli(root, ['upkeep', '--json'], envWithFakeCli).stdout);
    assert.equal(upkeepReady.items.find((item) => item.name === 'Code graph').state, 'clear');

    // 4. Tracked graphify-out/ is caught even when .gitignore lists it
    git(root, 'add', '-f', GRAPHIFY_GRAPH_PATH);
    const tracked = inspectCodeGraph(root, parseConfig(readFileSync(join(root, 'collab-swarm.yml'), 'utf8')), {
      cliAvailable: true,
    });
    assert.equal(tracked.repositories[0].state, 'tracked');
    git(root, 'rm', '-q', '--cached', GRAPHIFY_GRAPH_PATH);

    // 5. Missing graph in CI (no local graphify-out/, no graphify CLI) warns in doctor/upkeep but NEVER breaks guard
    rmSync(join(root, 'graphify-out'), { recursive: true, force: true });
    const envWithoutCli = { ...baseEnv, PATH: dirname(process.execPath) };
    const missingInspection = inspectCodeGraph(root, parseConfig(readFileSync(join(root, 'collab-swarm.yml'), 'utf8')), {
      cliAvailable: false,
    });
    assert.equal(missingInspection.cliAvailable, false);
    assert.equal(missingInspection.repositories[0].state, 'missing');

    const guardResult = cli(root, ['guard'], envWithoutCli);
    assert.equal(guardResult.status, 0, guardResult.stdout + guardResult.stderr);
    assert.match(guardResult.stdout, /The guard holds/);
  });

  it('inspects each code repository independently in a multi-repository hub', () => {
    const root = tempDir('collab-swarm-hub-graph-');
    git(root, 'init', '-q', '-b', 'main');
    const apiDir = join(root, 'repos', 'api');
    const webDir = join(root, 'repos', 'web');
    writeText(join(apiDir, '.gitignore'), 'graphify-out/\n');
    writeText(join(apiDir, GRAPHIFY_GRAPH_PATH), '{"nodes":[],"edges":[]}\n');
    git(apiDir, 'init', '-q', '-b', 'main');

    writeText(join(webDir, 'README.md'), '# web\n');
    git(webDir, 'init', '-q', '-b', 'main');

    const config = parseConfig([
      'project: HubDemo',
      'codeGraph: graphify',
      'repositories:',
      '  api:',
      '    path: repos/api',
      '    defaultBranch: main',
      '  web:',
      '    path: repos/web',
      '    defaultBranch: main',
    ].join('\n'));

    const inspection = inspectCodeGraph(root, config, { cliAvailable: true });
    assert.equal(inspection.configured, true);
    assert.equal(inspection.repositories.length, 2);
    assert.equal(inspection.repositories.find((repo) => repo.name === 'api').state, 'ready');
    assert.equal(inspection.repositories.find((repo) => repo.name === 'web').state, 'missing');
    assert.deepEqual(
      inspection.issues.map((repo) => repo.name),
      ['web'],
    );
  });

  it('supports init --code-graph graphify, rejects unknown values, and auto-detects an existing graph', () => {
    const flagged = tempDir('collab-swarm-init-graph-flag-');
    git(flagged, 'init', '-q', '-b', 'main');
    const bad = cli(flagged, ['init', '--yes', '--code-graph', 'invalid']);
    assert.equal(bad.status, 64);
    assert.match(bad.stderr, /Unknown `--code-graph` kind/);

    const ok = cli(flagged, ['init', '--yes', '--target', 'agents', '--code-graph', 'graphify']);
    assert.equal(ok.status, 0, ok.stderr);
    assert.equal(parseConfig(readFileSync(join(flagged, 'collab-swarm.yml'), 'utf8')).codeGraph, 'graphify');
    assert.match(readFileSync(join(flagged, 'AGENTS.md'), 'utf8'), /^## Code graph$/m);

    const detected = tempDir('collab-swarm-init-graph-detect-');
    git(detected, 'init', '-q', '-b', 'main');
    writeText(join(detected, '.gitignore'), 'graphify-out/\n');
    writeText(join(detected, GRAPHIFY_GRAPH_PATH), '{"nodes":[],"edges":[]}\n');
    const auto = cli(detected, ['init', '--yes', '--target', 'agents']);
    assert.equal(auto.status, 0, auto.stderr);
    assert.equal(parseConfig(readFileSync(join(detected, 'collab-swarm.yml'), 'utf8')).codeGraph, 'graphify');
  });
});
