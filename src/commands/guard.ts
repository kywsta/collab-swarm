import { VERSION, flagBool, type Args } from '../cli.js';
import { loadConfig, type Config } from '../config.js';
import { auditDocuments } from '../core/audit.js';
import { countReview, readReviews } from '../core/reviews.js';
import { validateRepository } from '../core/validate.js';
import { planSync } from '../sync.js';
import { loadWorkspace } from '../workspace.js';
import { CliError, fail, ok, out, style } from '../util/log.js';
import { INVOCATION } from '../util/program.js';

/** One thing the guard looked at, and what it found. */
export interface GuardPart {
  name: string;
  ok: boolean;
  /** One line a person reads. */
  summary: string;
  /** What is wrong, one line each; empty when it holds. */
  problems: string[];
  /** How to repair it. */
  fix: string;
}

/**
 * Everything a program can hold a change to, in one place.
 *
 * A rule an agent has to remember is a rule it follows most of the time. These
 * are the ones a program can check in a second, gathered so a Git hook and a
 * build pipeline run one command and get one answer: the plans still follow
 * the workflow contract, the agent files are what `sync` would write, and the
 * documents still link to things that exist.
 */
export function guardParts(root: string, config: Config, options: { reviews?: boolean } = {}): GuardPart[] {
  const parts: GuardPart[] = [];

  const findings = validateRepository(root, config, loadWorkspace(root, config));
  parts.push({
    name: 'Workflow contract',
    ok: findings.ok,
    summary: findings.ok ? 'every plan follows it' : `${findings.errors.length} error${findings.errors.length === 1 ? '' : 's'}`,
    problems: findings.errors.map((finding) => `${finding.path}: ${finding.message}`),
    fix: `${INVOCATION} validate`,
  });

  const sync = planSync(root, config, VERSION);
  const stale = [
    ...sync.files.filter((file) => file.action === 'create' || file.action === 'update').map((file) => `${file.path} is not what sync would write`),
    ...sync.files.filter((file) => file.action === 'drift').map((file) => `${file.path} was edited by hand`),
    ...sync.stale.map((path) => `${path} is no longer installed by collab-swarm`),
  ];
  parts.push({
    name: 'Agent files',
    ok: stale.length === 0,
    summary: stale.length === 0 ? 'up to date' : `${stale.length} file${stale.length === 1 ? ' is' : 's are'} stale`,
    problems: stale,
    fix: `${INVOCATION} sync`,
  });

  const audit = auditDocuments(root, config).findings.filter((finding) => finding.severity === 'error');
  parts.push({
    name: 'Documents',
    ok: audit.length === 0,
    summary: audit.length === 0 ? 'links, identifiers and decisions hold' : `${audit.length} problem${audit.length === 1 ? '' : 's'}`,
    problems: audit.map((finding) => `${finding.line === null ? finding.path : `${finding.path}:${finding.line}`} ${finding.message}`),
    fix: `${INVOCATION} audit`,
  });

  if (options.reviews) {
    const blocking = readReviews(root).flatMap((record) =>
      record.findings.filter((finding) => finding.blocking).map((finding) => `${record.scope}: ${finding.id} ${finding.sentence}`),
    );
    parts.push({
      name: 'Document reviews',
      ok: blocking.length === 0,
      summary: blocking.length === 0 ? 'no open finding blocks approval' : `${blocking.length} open finding${blocking.length === 1 ? ' blocks' : 's block'} approval`,
      problems: blocking,
      fix: `${INVOCATION} reviews`,
    });
  }
  return parts;
}

export async function run(args: Args): Promise<number> {
  const { config, root } = loadConfig();
  const parts = guardParts(root, config, { reviews: flagBool(args, 'reviews') });

  if (flagBool(args, 'checks')) {
    let pass = true;
    let summary = 'they pass';
    try {
      pass = (await (await import('./check.js')).run({ command: 'check', positional: [], flags: new Map() })) === 0;
      if (!pass) summary = 'at least one fails';
    } catch (error) {
      if (!(error instanceof CliError)) throw error;
      summary = 'none are configured, so none ran';
    }
    parts.push({ name: 'Project checks', ok: pass, summary, problems: pass ? [] : ['see the output above'], fix: `${INVOCATION} check` });
  }

  if (flagBool(args, 'json')) {
    out(JSON.stringify({ ok: parts.every((part) => part.ok), parts }, null, 2));
    return parts.every((part) => part.ok) ? 0 : 1;
  }

  for (const part of parts) {
    out(`${part.ok ? style.green('✓') : style.red('✗')} ${style.bold(part.name)}: ${part.summary}`);
    for (const problem of part.problems.slice(0, 12)) out(`    ${style.red('·')} ${problem}`);
    if (part.problems.length > 12) out(`    ${style.dim(`… and ${part.problems.length - 12} more`)}`);
    if (!part.ok) out(`    ${style.dim(`Look closer: ${part.fix}`)}`);
  }
  const failed = parts.filter((part) => !part.ok);
  out();
  if (failed.length === 0) {
    ok('The guard holds');
    return 0;
  }
  fail(`The guard does not hold: ${failed.map((part) => part.name.toLowerCase()).join(', ')}`);
  return 1;
}
