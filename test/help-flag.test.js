import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const CLI = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'cli.js');

const scratch = [];
const emptyFolder = () => {
  const dir = mkdtempSync(join(tmpdir(), 'collab-swarm-help-'));
  scratch.push(dir);
  return dir;
};
after(() => scratch.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const cli = (cwd, ...args) => spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8', env: { ...process.env, NO_COLOR: '1' } });

describe('a help flag after a command', () => {
  it('links to the repository that holds the docs', () => {
    const result = cli(emptyFolder(), '--help');
    assert.match(result.stdout, /Docs: https:\/\/github\.com\/kywsta\/collab-swarm/);
  });

  for (const flag of ['--help', '-h']) {
    it(`shows the help and does not run the command: init ${flag}`, () => {
      const dir = emptyFolder();
      writeFileSync(join(dir, 'package.json'), '{"name":"demo","private":true}\n');
      const result = cli(dir, 'init', flag);
      assert.equal(result.status, 0);
      assert.match(result.stdout, /Usage/);
      assert.match(result.stdout, /`init` was not run\. A help flag only shows this help/);
      assert.deepEqual(readdirSync(dir), ['package.json']);
    });
  }

  it('holds wherever the flag stands, and for a command that is not set up here', () => {
    const dir = emptyFolder();
    for (const args of [['--help', 'init'], ['init', '--yes', '--help'], ['run', 'some-feature', '--help'], ['claim', 'some-feature', '-h']]) {
      const result = cli(dir, ...args);
      assert.equal(result.status, 0, args.join(' '));
      assert.match(result.stdout, /Usage/, args.join(' '));
    }
    assert.deepEqual(readdirSync(dir), []);
  });

  it('says nothing about a command when none was named', () => {
    const result = cli(emptyFolder(), '--help');
    assert.equal(result.status, 0);
    assert.match(result.stdout, /Usage/);
    assert.doesNotMatch(result.stdout, /was not run/);
  });

  it('still runs a command that has no help flag', () => {
    const dir = emptyFolder();
    const result = cli(dir, 'help');
    assert.equal(result.status, 0);
    assert.match(result.stdout, /Usage/);
  });
});
