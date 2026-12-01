import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { loadConfig } from '../dist/config.js';
import { groupPublished, publishedPackages } from '../dist/core/published.js';
import { writeText } from '../dist/util/fs.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const CLI = join(HERE, '..', 'dist', 'cli.js');
const ASSETS = join(HERE, '..', 'assets');

const scratch = [];
const tempRepo = () => {
  const dir = mkdtempSync(join(tmpdir(), 'collab-swarm-published-'));
  scratch.push(dir);
  return dir;
};
after(() => scratch.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const env = { ...process.env, NO_COLOR: '1' };
const cli = (cwd, ...args) => spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8', env });

/** A project with a package, as `init` leaves it. Returns its root and what `init` printed. */
function project(manifest, files = {}) {
  const root = tempRepo();
  spawnSync('git', ['init', '-q', '-b', 'main'], { cwd: root });
  if (manifest !== null) writeText(join(root, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  writeText(join(root, 'src', 'index.js'), 'export const answer = 42;\n');
  for (const [path, content] of Object.entries(files)) writeText(join(root, path), content);
  const made = cli(root, 'init', '--yes');
  assert.equal(made.status, 0, made.stderr);
  return { root, printed: made.stdout };
}

const packagesOf = (root) => publishedPackages(root, loadConfig(root).config);
const PUBLIC = { name: 'demo-tool', version: '1.0.0', type: 'module' };

describe('the workflow files in a published package', () => {
  it('are found when the package publishes whatever the repository holds', () => {
    const { root } = project(PUBLIC);
    const [pack] = packagesOf(root);
    assert.equal(pack.state, 'leaking');
    assert.equal(pack.name, 'demo-tool');
    assert.equal(pack.directory, '.');
    assert.ok(pack.files.some((file) => file.startsWith('.agents/skills/')), pack.files.slice(0, 5).join(', '));
    assert.ok(pack.files.includes('collab-swarm.yml'));
    assert.ok(pack.files.includes('AGENTS.md'));
    assert.ok(!pack.files.includes('src/index.js'));
    assert.ok(pack.total > pack.files.length);
  });

  it('are not found once a files list names what the package needs', () => {
    const { root } = project({ ...PUBLIC, files: ['src'] });
    const [pack] = packagesOf(root);
    assert.equal(pack.state, 'clean');
    assert.deepEqual(pack.files, []);
    assert.ok(pack.total >= 2);
  });

  it('are not found once an ignore file leaves them out', () => {
    const { root } = project(PUBLIC, { '.npmignore': '.agents/\n.claude/\n.collab-swarm/\n.docs/\nAGENTS.md\nCLAUDE.md\ncollab-swarm.yml\n' });
    assert.equal(packagesOf(root)[0].state, 'clean');
  });

  it('are not looked for in a package that cannot be published, or where there is no package', () => {
    const closed = project({ ...PUBLIC, private: true });
    assert.equal(packagesOf(closed.root)[0].state, 'private');
    const nameless = project({ type: 'module' });
    assert.equal(packagesOf(nameless.root)[0].state, 'private');
    assert.deepEqual(packagesOf(project(null).root), []);
  });

  it('count a plan as a workflow file too', () => {
    const { root } = project(PUBLIC);
    writeText(join(root, '.docs', 'changes', 'demo', 'change.md'), '# Demo\n');
    assert.ok(packagesOf(root)[0].files.includes('.docs/changes/demo/change.md'));
  });

  it('say that they could not be looked at when the package file cannot be read, and never say clean', () => {
    const { root } = project(PUBLIC);
    writeText(join(root, 'package.json'), '{ not json');
    const [pack] = packagesOf(root);
    assert.equal(pack.state, 'unknown');
    assert.match(pack.reason, /could not be read/);
  });

  it('are looked for without building anything or leaving a file behind', () => {
    const { root } = project({ ...PUBLIC, scripts: { prepack: 'node -e "require(\'fs\').writeFileSync(\'built.txt\', \'x\')"', prepare: 'node -e "require(\'fs\').writeFileSync(\'prepared.txt\', \'x\')"' } });
    assert.equal(packagesOf(root)[0].state, 'leaking');
    assert.equal(existsSync(join(root, 'built.txt')), false);
    assert.equal(existsSync(join(root, 'prepared.txt')), false);
    assert.deepEqual(readdirSync(root).filter((name) => name.endsWith('.tgz')), []);
  });

  it('are grouped by where they are, the largest group first', () => {
    assert.deepEqual(groupPublished(['.agents/a.md', '.agents/b/c.md', 'AGENTS.md', '.claude/a.md', '.claude/b.md', '.claude/c.md']), ['.claude/ (3 files)', '.agents/ (2 files)', 'AGENTS.md']);
  });
});

describe('the commands that report it', () => {
  it('init says so at once, with what to do', () => {
    const { printed } = project(PUBLIC);
    assert.match(printed, /The package `demo-tool` would be published with \d+ of the workflow's files among its \d+/);
    assert.match(printed, /Name what the package needs in a `files` list in package\.json/);
    assert.doesNotMatch(project({ ...PUBLIC, files: ['src'] }).printed, /would be published with/);
    assert.doesNotMatch(project({ ...PUBLIC, private: true }).printed, /would be published with/);
  });

  it('upkeep lists it as something to look after, and as clear once it is repaired', () => {
    const { root } = project(PUBLIC);
    const before = JSON.parse(cli(root, 'upkeep', '--json').stdout).items.find((item) => item.name === 'Published package');
    assert.equal(before.state, 'attention');
    assert.match(before.summary, /of the workflow's files would go into `demo-tool`, among its \d+ files/);
    assert.ok(before.detail.some((line) => /^\.agents\/ \(\d+ files\)$/.test(line)), before.detail.join(' | '));
    assert.match(before.next, /`files` list/);

    writeText(join(root, 'package.json'), `${JSON.stringify({ ...PUBLIC, files: ['src'] }, null, 2)}\n`);
    const repaired = JSON.parse(cli(root, 'upkeep', '--json').stdout).items.find((item) => item.name === 'Published package');
    assert.equal(repaired.state, 'clear');
  });

  it('upkeep says nothing about a private package', () => {
    const { root } = project({ ...PUBLIC, private: true });
    assert.equal(JSON.parse(cli(root, 'upkeep', '--json').stdout).items.some((item) => item.name === 'Published package'), false);
  });

  it('doctor warns, and does not fail', () => {
    const { root } = project(PUBLIC);
    const result = cli(root, 'doctor');
    assert.match(result.stdout, /! The package `demo-tool` would be published with/);
    assert.doesNotMatch(result.stdout, /✗ .*package/);
  });

  it('the upkeep and release skills say what to do with it', () => {
    assert.match(readFileSync(join(ASSETS, 'skills', 'upkeep', 'SKILL.md'), 'utf8'), /The workflow's files would go into a published package \|/);
    assert.match(readFileSync(join(ASSETS, 'skills', 'release', 'SKILL.md'), 'utf8'), /Its line "Published package" is a release matter/);
  });
});
