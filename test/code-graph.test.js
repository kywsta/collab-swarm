import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { DEFAULT_CONFIG, parseConfig, serializeConfig } from '../dist/config.js';
import { HOOK_MARKER, hooksDir } from '../dist/commands/hooks.js';
import { GRAPHIFY_GRAPH_PATH, inspectCodeGraph, refreshCodeGraph } from '../dist/core/code-graph.js';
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

/** Creates a fake `graphify` executable that logs invocations and writes `graphify-out/graph.json`. */
function fakeGraphifyBin(options = {}) {
  const bin = tempDir('collab-swarm-fake-graphify-');
  const logFile = join(bin, 'calls.log');
  const script = join(bin, 'graphify');
  const failOn = options.failOn ?? '';
  writeText(
    script,
    [
      '#!/bin/sh',
      'if [ "$1" = "--version" ]; then',
      '  echo "graphify 0.0.0-test"',
      '  exit 0',
      'fi',
      `printf "%s|%s\\n" "$(pwd -P)" "$*" >> ${JSON.stringify(logFile)}`,
      failOn
        ? `if [ "$1" = ${JSON.stringify(failOn)} ]; then echo "simulated failure" >&2; exit 1; fi`
        : '',
      'if [ "$1" = "extract" ] || [ "$1" = "update" ]; then',
      '  mkdir -p graphify-out',
      '  printf \'{"nodes":[],"edges":[]}\\n\' > graphify-out/graph.json',
      'fi',
      'exit 0',
      '',
    ]
      .filter(Boolean)
      .join('\n'),
  );
  chmodSync(script, 0o755);
  return { bin, logFile };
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
    assert.match(withGraph, /graphify explain "<symbol>"/);
    assert.match(withGraph, /graphify path "<from>" "<to>"/);
    assert.match(withGraph, /graphify query "<terms>" --budget 1500/);
    assert.match(withGraph, /--exclude-dir=graphify-out/);
    assert.doesNotMatch(withGraph, /--graph <repository-path>\/graphify-out\/graph\.json/);
    assert.ok(
      withGraph.length <= 10500,
      `Generated guide with codeGraph is ${withGraph.length} chars (expected <= 10,500)`,
    );

    const hubWithGraph = renderMemoryBlock(
      {
        config: parseConfig(
          'project: HubDemo\ncodeGraph: graphify\nrepositories:\n  api:\n    path: apps/api\n    defaultBranch: main\n',
        ),
        packs,
        root: '.',
        workflow: new Map(),
        skills: packs.skills,
        rules: packs.rules,
        version: '0',
      },
      '.agents/workflow',
    );
    assert.match(hubWithGraph, /graphify explain "<symbol>" --graph <repository-path>\/graphify-out\/graph\.json/);
    assert.match(hubWithGraph, /graphify path "<from>" "<to>" --graph <repository-path>\/graphify-out\/graph\.json/);
    assert.match(hubWithGraph, /--exclude-dir=graphify-out/);
  });

  it('allowlists read-only graphify subcommands by default and adds graphify update only when codeGraph: graphify is enabled', () => {
    const root = tempDir();
    const defaultPlan = planSync(root, parseConfig('project: Demo\ntargets: [claude]'), '0.0.0');
    const defaultSettings = JSON.parse(defaultPlan.files.find((file) => file.path === '.claude/settings.json').content);
    const defaultAllow = defaultSettings.permissions.allow;

    assert.ok(defaultAllow.includes('Bash(graphify query:*)'));
    assert.ok(defaultAllow.includes('Bash(graphify path:*)'));
    assert.ok(defaultAllow.includes('Bash(graphify explain:*)'));
    assert.equal(defaultAllow.some((entry) => /graphify (extract|update|hook|claude|install)/.test(entry)), false);

    const enabledPlan = planSync(root, parseConfig('project: Demo\ntargets: [claude]\ncodeGraph: graphify\n'), '0.0.0');
    const enabledSettings = JSON.parse(enabledPlan.files.find((file) => file.path === '.claude/settings.json').content);
    const enabledAllow = enabledSettings.permissions.allow;
    assert.ok(enabledAllow.includes('Bash(graphify update:*)'));
    assert.equal(enabledAllow.some((entry) => /graphify (extract|hook|claude|install)/.test(entry)), false);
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
    'review-implementation',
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
    assert.match(topic, /Run `graphify update \.` once in that repository/);
    assert.match(topic, /## Text search hygiene/);
    assert.match(topic, /--exclude-dir=graphify-out/);
    assert.ok(
      topic.indexOf('graphify explain ') < topic.indexOf('graphify query '),
      'code-graph.md should list graphify explain before graphify query',
    );

    const whatsNext = readFileSync(join(ASSETS, 'skills', 'whats-next', 'SKILL.md'), 'utf8');
    assert.match(whatsNext, /codeGraph: graphify/);
    assert.match(whatsNext, /\.\.\/\.\.\/workflow\/topics\/code-graph\.md/);

    const workflow = readFileSync(join(ASSETS, 'workflow', 'WORKFLOW.md'), 'utf8');
    assert.match(workflow, /topics\/code-graph\.md/);

    for (const skill of EXPLORATION_SKILLS) {
      const content = readFileSync(join(ASSETS, 'skills', skill, 'SKILL.md'), 'utf8');
      assert.match(content, /\.\.\/\.\.\/workflow\/topics\/code-graph\.md/, `${skill} should link to code-graph topic`);
    }

    for (const concreteSkill of ['to-spec', 'small-change', 'review-implementation', 'security-review', 'investigate-defect', 'quick-question']) {
      const content = readFileSync(join(ASSETS, 'skills', concreteSkill, 'SKILL.md'), 'utf8');
      assert.match(content, /graphify explain/, `${concreteSkill} should inline graphify explain`);
      assert.match(content, /graphify path/, `${concreteSkill} should inline graphify path`);
      assert.match(content, /--exclude-dir=graphify-out/, `${concreteSkill} should mention --exclude-dir=graphify-out`);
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

    const { bin } = fakeGraphifyBin();
    const envWithFakeCli = { ...baseEnv, PATH: `${bin}${delimiter}${baseEnv.PATH ?? ''}` };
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

describe('automatic Graphify updates on pull and Git hooks (single repository and hub)', () => {
  it('auto-builds missing maps, updates existing maps, respects .gitignore and --no-graph, and stays non-blocking on pull', () => {
    const root = tempDir('collab-swarm-pull-graph-single-');
    git(root, 'init', '-q', '-b', 'main');
    assert.equal(cli(root, ['init', '--yes', '--target', 'agents', '--code-graph', 'graphify']).status, 0);

    const { bin, logFile } = fakeGraphifyBin();
    const envWithFakeCli = { ...baseEnv, PATH: `${bin}${delimiter}${baseEnv.PATH ?? ''}` };

    // 1. Without graphify-out/ in .gitignore, pull skips safely without dirtying the working tree
    const skipped = cli(root, ['pull', '--no-fetch', '--json'], envWithFakeCli);
    assert.equal(skipped.status, 0, skipped.stderr);
    const skippedJson = JSON.parse(skipped.stdout);
    assert.equal(skippedJson.codeGraph[0].state, 'skipped');
    assert.match(skippedJson.codeGraph[0].detail, /not in \.gitignore/);
    assert.equal(existsSync(join(root, GRAPHIFY_GRAPH_PATH)), false);

    // 2. Once graphify-out/ is ignored (even before the directory exists!), pull builds the map automatically
    writeText(join(root, '.gitignore'), 'graphify-out/\n');
    const built = cli(root, ['pull', '--no-fetch', '--json'], envWithFakeCli);
    assert.equal(built.status, 0, built.stderr);
    assert.equal(JSON.parse(built.stdout).codeGraph[0].state, 'built');
    assert.equal(existsSync(join(root, GRAPHIFY_GRAPH_PATH)), true);

    // 3. Subsequent pull incrementally updates the existing map
    const updated = cli(root, ['pull', '--no-fetch', '--json'], envWithFakeCli);
    assert.equal(updated.status, 0, updated.stderr);
    assert.equal(JSON.parse(updated.stdout).codeGraph[0].state, 'updated');

    const calls = readFileSync(logFile, 'utf8').trim().split('\n');
    assert.equal(calls.length, 2);
    assert.match(calls[0], /\|extract \. --code-only$/);
    assert.match(calls[1], /\|update \.$/);

    // 4. --no-graph skips Graphify refresh completely
    const noGraph = cli(root, ['pull', '--no-fetch', '--no-graph', '--json'], envWithFakeCli);
    assert.equal(noGraph.status, 0, noGraph.stderr);
    assert.equal(JSON.parse(noGraph.stdout).codeGraph, undefined);
    assert.equal(readFileSync(logFile, 'utf8').trim().split('\n').length, 2);

    // 5. Failed graphify command reports failure in output but never fails `pull` (non-blocking)
    const failing = fakeGraphifyBin({ failOn: 'update' });
    const envWithFailingCli = { ...baseEnv, PATH: `${failing.bin}${delimiter}${baseEnv.PATH ?? ''}` };
    const failed = cli(root, ['pull', '--no-fetch', '--json'], envWithFailingCli);
    assert.equal(failed.status, 0, failed.stderr);
    assert.equal(JSON.parse(failed.stdout).codeGraph[0].state, 'failed');
    assert.match(JSON.parse(failed.stdout).codeGraph[0].detail, /simulated failure/);
  });

  it('auto-builds and updates every checked-out code repository in a hub during pull', () => {
    const root = tempDir('collab-swarm-pull-graph-hub-');
    git(root, 'init', '-q', '-b', 'main');
    const apiDir = join(root, 'repos', 'api');
    const webDir = join(root, 'repos', 'web');
    mkdirSync(apiDir, { recursive: true });
    mkdirSync(webDir, { recursive: true });

    git(apiDir, 'init', '-q', '-b', 'main');
    writeText(join(apiDir, '.gitignore'), 'graphify-out/\n');
    writeText(join(apiDir, GRAPHIFY_GRAPH_PATH), '{"nodes":[],"edges":[]}\n');

    git(webDir, 'init', '-q', '-b', 'main');
    writeText(join(webDir, '.gitignore'), 'graphify-out/\n');

    const config = parseConfig(
      [
        'version: 1',
        'project: HubAuto',
        'codeGraph: graphify',
        'repositories:',
        '  api:',
        '    path: repos/api',
        '    defaultBranch: main',
        '  web:',
        '    path: repos/web',
        '    defaultBranch: main',
        '  mobile:',
        '    path: repos/mobile',
        '    defaultBranch: main',
      ].join('\n'),
    );

    const ran = [];
    const outcomes = refreshCodeGraph(root, config, {
      cliAvailable: true,
      runGraphify: (cwd, args) => {
        ran.push({ cwd, args });
        return { ok: true, stderr: '' };
      },
    });

    assert.equal(outcomes.length, 3);
    assert.equal(outcomes.find((o) => o.repository === 'api').state, 'updated');
    assert.equal(outcomes.find((o) => o.repository === 'web').state, 'built');
    assert.equal(outcomes.find((o) => o.repository === 'mobile').state, 'skipped');
    assert.deepEqual(
      ran.map((entry) => [entry.cwd, entry.args]),
      [
        [apiDir, ['update', '.']],
        [webDir, ['extract', '.', '--code-only']],
      ],
    );
  });

  it('installs, executes, and removes Graphify post-commit and post-checkout hooks in a single repository (including --worktree chaining)', () => {
    const root = tempDir('collab-swarm-hooks-graph-single-');
    git(root, 'init', '-q', '-b', 'main');
    assert.equal(cli(root, ['init', '--yes', '--target', 'agents', '--code-graph', 'graphify']).status, 0);
    writeText(join(root, '.gitignore'), 'graphify-out/\n');
    writeText(join(root, 'src', 'app.ts'), 'export const a = 1;\n');
    git(root, 'add', '-A');
    git(root, 'commit', '-q', '-m', 'initial');

    // Before installing hooks, upkeep flags missing Graphify refresh hooks too
    const upkeepBefore = JSON.parse(cli(root, ['upkeep', '--json']).stdout);
    const hooksBefore = upkeepBefore.items.find((item) => item.name === 'Git hooks');
    assert.equal(hooksBefore.state, 'attention');
    assert.match(hooksBefore.detail.join('\n'), /post-commit, post-checkout/);

    // Install with --worktree: post-checkout chains worktree setup + Graphify refresh
    const installed = cli(root, ['hooks', 'install', '--worktree']);
    assert.equal(installed.status, 0, installed.stderr);
    const hDir = hooksDir(root);
    const postCommit = readFileSync(join(hDir, 'post-commit'), 'utf8');
    const postCheckout = readFileSync(join(hDir, 'post-checkout'), 'utf8');
    assert.ok(postCommit.includes(HOOK_MARKER));
    assert.match(postCommit, /graphify update \./);
    assert.ok(postCheckout.includes(HOOK_MARKER));
    assert.match(postCheckout, /collab-swarm pull --fresh/);
    assert.match(postCheckout, /graphify update \./);

    const status = cli(root, ['hooks']);
    assert.match(status.stdout, /✓ post-commit refreshes the local Graphify code graph/);
    assert.match(status.stdout, /✓ post-checkout runs `npx collab-swarm pull --fresh` on new worktrees and refreshes Graphify on branch switches/);

    // Real git commit & branch switch execute fake graphify automatically
    const { bin, logFile } = fakeGraphifyBin();
    const envWithFakeCli = { ...baseEnv, PATH: `${bin}${delimiter}${baseEnv.PATH ?? ''}` };

    // Remove pre-commit so local test commit doesn't need installed node_modules
    rmSync(join(hDir, 'pre-commit'));
    writeText(join(root, 'src', 'app.ts'), 'export const a = 2;\n');
    execFileSync('git', ['add', 'src/app.ts'], { cwd: root, env: envWithFakeCli });
    execFileSync('git', ['commit', '-q', '-m', 'update app'], { cwd: root, env: envWithFakeCli });
    assert.equal(existsSync(join(root, GRAPHIFY_GRAPH_PATH)), true);

    // Branch switch to a different commit triggers post-checkout Graphify update
    execFileSync('git', ['checkout', '-q', 'HEAD~1'], { cwd: root, env: envWithFakeCli });
    const calls = readFileSync(logFile, 'utf8').trim().split('\n');
    assert.equal(calls.length, 2);
    assert.match(calls[0], /\|extract \. --code-only$/);
    assert.match(calls[1], /\|update \.$/);

    // Remove hooks cleanly
    assert.equal(cli(root, ['hooks', 'remove']).status, 0);
    assert.equal(existsSync(join(hDir, 'post-commit')), false);
    assert.equal(existsSync(join(hDir, 'post-checkout')), false);
  });

  it('installs, executes, and removes Graphify hooks inside every checked-out code repository of a hub', () => {
    const base = tempDir('collab-swarm-hooks-graph-hub-');
    const apiOrigin = join(base, 'api.git');
    git(base, 'init', '-q', '--bare', '-b', 'main', apiOrigin);

    const seed = join(base, 'api-seed');
    git(base, 'clone', '-q', apiOrigin, seed);
    writeText(join(seed, '.gitignore'), 'graphify-out/\n');
    writeText(join(seed, 'index.ts'), 'export const v = 1;\n');
    git(seed, 'add', '-A');
    git(seed, 'commit', '-q', '-m', 'seed');
    git(seed, 'push', '-q', 'origin', 'main');

    const hub = join(base, 'hub');
    mkdirSync(hub);
    git(hub, 'init', '-q', '-b', 'main');
    execFileSync('git', ['-c', 'protocol.file.allow=always', 'submodule', 'add', '-q', apiOrigin, 'repos/api'], {
      cwd: hub,
      env: baseEnv,
    });
    assert.equal(cli(hub, ['init', '--yes', '--target', 'agents', '--code-graph', 'graphify']).status, 0);
    const hubConfig = parseConfig(readFileSync(join(hub, 'collab-swarm.yml'), 'utf8'));
    assert.ok(hubConfig.repositories.api, 'init should detect the repos/api submodule');

    const installed = cli(hub, ['hooks', 'install', '--worktree']);
    assert.equal(installed.status, 0, installed.stderr);

    const hubHooks = hooksDir(hub);
    const apiDir = join(hub, 'repos', 'api');
    const apiHooks = hooksDir(apiDir);

    // Hub root gets worktree post-checkout (not post-commit), while code repository gets post-commit + post-checkout
    assert.equal(existsSync(join(hubHooks, 'post-commit')), false);
    assert.equal(existsSync(join(hubHooks, 'post-checkout')), true);
    assert.equal(existsSync(join(apiHooks, 'post-commit')), true);
    assert.equal(existsSync(join(apiHooks, 'post-checkout')), true);

    const status = cli(hub, ['hooks']);
    assert.match(status.stdout, /✓ api\/post-commit refreshes the local Graphify code graph/);
    assert.match(status.stdout, /✓ api\/post-checkout refreshes the local Graphify code graph/);

    // Committing inside the submodule runs fake graphify automatically in that submodule
    const { bin, logFile } = fakeGraphifyBin();
    const envWithFakeCli = { ...baseEnv, PATH: `${bin}${delimiter}${baseEnv.PATH ?? ''}` };
    writeText(join(apiDir, 'index.ts'), 'export const v = 2;\n');
    execFileSync('git', ['add', 'index.ts'], { cwd: apiDir, env: envWithFakeCli });
    execFileSync('git', ['commit', '-q', '-m', 'change api'], { cwd: apiDir, env: envWithFakeCli });
    assert.equal(existsSync(join(apiDir, GRAPHIFY_GRAPH_PATH)), true);
    assert.match(readFileSync(logFile, 'utf8'), /\|extract \. --code-only/);

    // Upkeep reports Git hooks clear once all hub + submodule hooks are installed
    const upkeep = JSON.parse(cli(hub, ['upkeep', '--json'], envWithFakeCli).stdout);
    assert.equal(upkeep.items.find((item) => item.name === 'Git hooks').state, 'clear');

    // hooks remove cleans up both hub and submodule hooks
    assert.equal(cli(hub, ['hooks', 'remove']).status, 0);
    assert.equal(existsSync(join(hubHooks, 'post-checkout')), false);
    assert.equal(existsSync(join(apiHooks, 'post-commit')), false);
    assert.equal(existsSync(join(apiHooks, 'post-checkout')), false);
  });

  it('installs missing Graphify hooks into linked Git worktree submodules during pull only when hub hooks are already installed', () => {
    const base = tempDir('collab-swarm-worktree-submodule-hooks-');
    const apiOrigin = join(base, 'api.git');
    git(base, 'init', '-q', '--bare', '-b', 'main', apiOrigin);

    const seed = join(base, 'api-seed');
    git(base, 'clone', '-q', apiOrigin, seed);
    writeText(join(seed, '.gitignore'), 'graphify-out/\n');
    writeText(join(seed, 'index.ts'), 'export const v = 1;\n');
    git(seed, 'add', '-A');
    git(seed, 'commit', '-q', '-m', 'seed');
    git(seed, 'push', '-q', 'origin', 'main');

    const hub = join(base, 'hub');
    mkdirSync(hub);
    git(hub, 'init', '-q', '-b', 'main');
    execFileSync('git', ['-c', 'protocol.file.allow=always', 'submodule', 'add', '-q', apiOrigin, 'repos/api'], {
      cwd: hub,
      env: baseEnv,
    });
    assert.equal(cli(hub, ['init', '--yes', '--target', 'agents', '--code-graph', 'graphify']).status, 0);
    git(hub, 'add', '-A');
    git(hub, 'commit', '-q', '-m', 'init hub');

    const { bin, logFile } = fakeGraphifyBin();
    const envWithFakeCli = {
      ...baseEnv,
      PATH: `${bin}${delimiter}${baseEnv.PATH ?? ''}`,
      GIT_CONFIG_PARAMETERS: "'protocol.file.allow=always'",
    };

    // 1. Before hub hooks are installed, pull must NOT install hooks into submodules (respects opt-in)
    const beforeOptIn = cli(hub, ['pull', '--no-fetch', '--json'], envWithFakeCli);
    assert.equal(beforeOptIn.status, 0, beforeOptIn.stderr);
    assert.equal(JSON.parse(beforeOptIn.stdout).codeGraphHooks, undefined);
    assert.equal(existsSync(join(hooksDir(join(hub, 'repos', 'api')), 'post-commit')), false);

    // 2. Install hooks in the main hub checkout, then create a linked Git worktree
    assert.equal(cli(hub, ['hooks', 'install', '--worktree']).status, 0);
    const worktree = join(base, 'hub-wt');
    git(hub, 'worktree', 'add', '-q', '-b', 'wt-test', worktree, 'main');

    // Initialize submodule in the linked worktree (simulating worktree setup)
    execFileSync('git', ['-c', 'protocol.file.allow=always', 'submodule', 'update', '--init', '-q'], {
      cwd: worktree,
      env: baseEnv,
    });
    const mainApiHooks = hooksDir(join(hub, 'repos', 'api'));
    const wtApiDir = join(worktree, 'repos', 'api');
    const wtApiHooks = hooksDir(wtApiDir);
    assert.notEqual(wtApiHooks, mainApiHooks, 'linked worktree submodule must have its own hooks directory');
    assert.equal(existsSync(join(wtApiHooks, 'post-commit')), false);

    // 3. Preserve foreign hooks: seed a custom post-checkout hook and verify pull installs only missing post-commit
    writeText(join(wtApiHooks, 'post-checkout'), '#!/bin/sh\n# custom foreign hook\n');
    chmodSync(join(wtApiHooks, 'post-checkout'), 0o755);

    const wtPull = cli(worktree, ['pull', '--no-fetch', '--json'], envWithFakeCli);
    assert.equal(wtPull.status, 0, wtPull.stderr);
    const wtPullJson = JSON.parse(wtPull.stdout);
    assert.deepEqual(wtPullJson.codeGraphHooks, ['api/post-commit']);
    assert.match(readFileSync(join(wtApiHooks, 'post-commit'), 'utf8'), /graphify update \./);
    assert.match(readFileSync(join(wtApiHooks, 'post-checkout'), 'utf8'), /custom foreign hook/);

    // 4. Subsequent pull is idempotent and reports no newly installed hooks
    const wtPullAgain = cli(worktree, ['pull', '--no-fetch', '--json'], envWithFakeCli);
    assert.equal(wtPullAgain.status, 0, wtPullAgain.stderr);
    assert.equal(JSON.parse(wtPullAgain.stdout).codeGraphHooks, undefined);

    // 5. Committing inside the linked worktree submodule automatically triggers fake graphify
    rmSync(logFile, { force: true });
    writeText(join(wtApiDir, 'index.ts'), 'export const v = 2;\n');
    execFileSync('git', ['add', 'index.ts'], { cwd: wtApiDir, env: envWithFakeCli });
    execFileSync('git', ['commit', '-q', '-m', 'change in worktree submodule'], { cwd: wtApiDir, env: envWithFakeCli });
    assert.match(readFileSync(logFile, 'utf8'), /\|update \./);
  });
});
