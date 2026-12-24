import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { flagBool, type Args } from '../cli.js';
import { loadConfig, type Config } from '../config.js';
import { auditDocuments } from '../core/audit.js';
import { GRAPHIFY_DIR, GRAPHIFY_GRAPH_PATH, inspectCodeGraph } from '../core/code-graph.js';
import { survey } from '../core/history.js';
import { PUBLISHED_FIX, groupPublished, publishedPackages, summarizePublished } from '../core/published.js';
import { DRAFTS_DIR, draftComparisons } from '../core/drafts.js';
import { HANDOVER_DIR, handoverNotes } from '../core/handover.js';
import { countReview, readReviews } from '../core/reviews.js';
import { ruleSetStatus, scopes } from '../core/rulesets.js';
import { exists } from '../util/fs.js';
import { fail, heading, ok, out, style } from '../util/log.js';
import { INVOCATION } from '../util/program.js';
import { guardParts } from './guard.js';
import { HOOKS, hookState, hooksDir, missingCodeGraphHooks } from './hooks.js';

/** One thing that needs looking after, whether or not it needs attention today. */
export interface UpkeepItem {
  name: string;
  /** `attention` is something to act on; `clear` is nothing to do; `skipped` could not be looked at. */
  state: 'clear' | 'attention' | 'skipped';
  summary: string;
  /** A few lines of detail, most useful first. */
  detail: string[];
  /** The command or skill that deals with it. */
  next: string;
}

const plural = (count: number, word: string, many = `${word}s`) => `${count} ${count === 1 ? word : many}`;

const safely = (name: string, next: string, look: () => UpkeepItem): UpkeepItem => {
  try {
    return look();
  } catch (error) {
    return { name, state: 'skipped', summary: `could not be read: ${(error as Error).message.split('\n')[0]}`, detail: [], next };
  }
};

/**
 * Everything in a repository that goes stale while nobody is working on it.
 *
 * A feature has a plan, a review and a verification. Nothing asks for the
 * rest: rule sets fall behind the code they describe, documents drift apart,
 * findings wait for an answer, finished plans pile up, dependencies age. Each
 * of these has a command of its own already; this is the one place that asks
 * all of them, so that looking after the repository is one question.
 */
export function upkeepItems(root: string, config: Config): UpkeepItem[] {
  const items: UpkeepItem[] = [];

  for (const part of guardParts(root, config)) {
    items.push({
      name: part.name,
      state: part.ok ? 'clear' : 'attention',
      summary: part.summary,
      detail: part.problems.slice(0, 5),
      next: part.name === 'Agent files' ? `${INVOCATION} sync` : part.name === 'Documents' ? `${INVOCATION} audit, then the \`review-documents\` skill` : part.fix,
    });
  }

  items.push(
    safely('Document warnings', `${INVOCATION} audit`, () => {
      const warnings = auditDocuments(root, config).findings.filter((finding) => finding.severity === 'warning');
      return {
        name: 'Document warnings',
        state: warnings.length > 0 ? 'attention' : 'clear',
        summary: warnings.length > 0 ? `${plural(warnings.length, 'point')} to look at` : 'none',
        detail: warnings.slice(0, 5).map((finding) => `${finding.path} ${finding.message}`),
        next: `${INVOCATION} audit`,
      };
    }),
  );

  items.push(
    safely('Document reviews', `${INVOCATION} reviews`, () => {
      const records = readReviews(root);
      const open = records.reduce((sum, record) => sum + countReview(record).open, 0);
      const blocking = records.reduce((sum, record) => sum + countReview(record).blocking, 0);
      return {
        name: 'Document reviews',
        state: open > 0 ? 'attention' : 'clear',
        summary: open > 0 ? `${plural(open, 'finding')} open, ${blocking} of them block approval` : 'no open finding',
        detail: records.filter((record) => countReview(record).open > 0).map((record) => `${record.scope}: ${countReview(record).open} open`),
        next: `${INVOCATION} reviews, then answer the questions in each record's work list`,
      };
    }),
  );

  items.push(
    safely('Handover notes', 'the skill that started the work', () => {
      const notes = handoverNotes(root);
      return {
        name: 'Handover notes',
        state: notes.length > 0 ? 'attention' : 'clear',
        summary: notes.length > 0 ? `${plural(notes.length, 'piece')} of work started and not written` : 'none waits',
        detail: notes.slice(0, 5).map((note) => `${HANDOVER_DIR}/${note.file}: ${note.work ?? note.title}${note.agreed ? '' : ', not agreed yet'}`),
        next: 'go on from the note with the skill it names, or delete a note whose work is written',
      };
    }),
  );

  items.push(
    safely('Draft comparisons', 'the skill `competing-drafts`', () => {
      const comparisons = draftComparisons(root);
      return {
        name: 'Draft comparisons',
        state: comparisons.length > 0 ? 'attention' : 'clear',
        summary: comparisons.length > 0 ? `${plural(comparisons.length, 'comparison')} started and not finished` : 'none waits',
        detail: comparisons
          .slice(0, 5)
          .map(
            (comparison) =>
              `${DRAFTS_DIR}/${comparison.name}: ${comparison.question ?? 'no brief yet'}, ${plural(comparison.drafts, 'draft')}, ${
                comparison.chosen ? 'chosen and not written yet' : 'no choice yet'
              }`,
          ),
        next: 'go on with the skill `competing-drafts`, or delete a folder whose shape is written',
      };
    }),
  );

  items.push(
    safely('Rule sets', `${INVOCATION} rules`, () => {
      const statuses = scopes(config).map((scope) => ruleSetStatus(root, config, scope));
      const behind = statuses.filter((status) => status.verdict === 'stale' || status.verdict === 'unrecorded');
      return {
        name: 'Rule sets',
        state: behind.length > 0 ? 'attention' : 'clear',
        summary: behind.length > 0 ? `${plural(behind.length, 'rule set')} behind the code` : 'none is behind its code',
        detail: behind.map((status) => `${status.name}: ${status.verdict}${status.detail ? `, ${status.detail}` : ''}`),
        next: `${INVOCATION} rules, then the \`to-rules\` skill`,
      };
    }),
  );

  items.push(
    safely('Delivery history', `${INVOCATION} history`, () => {
      const result = survey(root, config, { board: null });
      const ready = result.candidates.filter((candidate) => candidate.verdict === 'ready');
      return {
        name: 'Delivery history',
        state: ready.length >= 5 || result.problems.length > 0 ? 'attention' : 'clear',
        summary:
          result.problems.length > 0
            ? `${plural(result.problems.length, 'problem')} in the history file`
            : ready.length > 0
              ? `${plural(ready.length, 'finished plan')} can be compacted`
              : 'nothing to compact',
        detail: result.problems.slice(0, 3).map((problem) => problem.message),
        next: `${INVOCATION} history, then the \`compact-history\` skill`,
      };
    }),
  );

  const dir = hooksDir(root);
  if (dir !== null) {
    const missingGuard = HOOKS.filter((hook) => hookState(dir, hook.name) !== 'installed').map((hook) => hook.name);
    const missingGraph = missingCodeGraphHooks(root, config);
    const details: string[] = [];
    if (missingGraph.length > 0) {
      details.push(`missing Graphify refresh hook(s): ${missingGraph.join(', ')}`);
    }
    items.push({
      name: 'Git hooks',
      state: missingGuard.length > 0 || missingGraph.length > 0 ? 'attention' : 'clear',
      summary:
        missingGuard.length > 0
          ? `${missingGuard.join(' and ')} ${missingGuard.length === 1 ? 'does' : 'do'} not run the guard in this checkout`
          : missingGraph.length > 0
            ? 'guard hooks installed, but Graphify refresh hooks are missing'
            : config.codeGraph === 'graphify'
              ? 'the guard runs before every commit and push, and Graphify refreshes automatically'
              : 'the guard runs before every commit and push',
      detail: details,
      next: `${INVOCATION} hooks install`,
    });
  }

  const codeGraph = inspectCodeGraph(root, config);
  if (codeGraph.relevant) {
    const details: string[] = [];
    if (!codeGraph.cliAvailable) {
      details.push('`graphify` CLI is not installed on PATH (`uv tool install graphifyy`)');
    }
    for (const repo of codeGraph.issues) {
      const label = repo.name === 'root' ? 'this repository' : `${repo.name} (${repo.path})`;
      if (repo.state === 'tracked') {
        details.push(`${label}: \`${GRAPHIFY_DIR}/\` is tracked in Git`);
      } else if (repo.state === 'unignored') {
        details.push(`${label}: \`${GRAPHIFY_DIR}/\` is not in .gitignore`);
      } else if (repo.state === 'missing') {
        details.push(`${label}: missing \`${GRAPHIFY_GRAPH_PATH}\``);
      }
    }
    const needsAttention = details.length > 0;
    const readyCount = codeGraph.repositories.filter((repo) => repo.state === 'ready').length;
    items.push({
      name: 'Code graph',
      state: needsAttention ? 'attention' : 'clear',
      summary: needsAttention
        ? `${plural(details.length, 'Graphify issue')} in this checkout`
        : readyCount > 1
          ? `Graphify maps ready in ${readyCount} repositories (ignored by Git)`
          : 'Graphify map ready and ignored by Git',
      detail: details.slice(0, 5),
      next: !codeGraph.cliAvailable
        ? 'uv tool install graphifyy'
        : codeGraph.issues.some((repo) => repo.state === 'tracked' || repo.state === 'unignored')
          ? `echo "${GRAPHIFY_DIR}/" >> .gitignore (and \`git rm -r --cached ${GRAPHIFY_DIR}\` if tracked)`
          : 'graphify extract . --code-only (in each code repository)',
    });
  }

  // What the product's users would receive: the workflow's files do not belong in it.
  try {
    for (const pack of publishedPackages(root, config)) {
      if (pack.state === 'private') continue;
      items.push({
        name: pack.directory === '.' ? 'Published package' : `Published package in ${pack.directory}`,
        state: pack.state === 'leaking' ? 'attention' : pack.state === 'clean' ? 'clear' : 'skipped',
        summary: summarizePublished(pack),
        detail: pack.state === 'leaking' ? groupPublished(pack.files).slice(0, 6) : [],
        next: pack.state === 'leaking' ? PUBLISHED_FIX : `Look yourself, in ${pack.directory === '.' ? 'the repository root' : pack.directory}: npm pack --dry-run`,
      });
    }
  } catch (error) {
    items.push({ name: 'Published package', state: 'skipped', summary: `could not be read: ${(error as Error).message.split('\n')[0]}`, detail: [], next: 'npm pack --dry-run' });
  }

  // The project's own upkeep: what only its ecosystem can answer.
  for (const check of config.upkeep) {
    if (check.when && !exists(join(root, check.when))) continue;
    const result = spawnSync(check.run, { cwd: root, shell: true, encoding: 'utf8' });
    const lines = `${result.stdout ?? ''}\n${result.stderr ?? ''}`.split('\n').map((line) => line.trimEnd()).filter((line) => line !== '');
    items.push({
      name: check.name,
      state: result.status === 0 ? 'clear' : 'attention',
      summary: result.status === 0 ? 'nothing to report' : `\`${check.run}\` ended with exit code ${result.status ?? 'unknown'}`,
      detail: result.status === 0 ? [] : lines.slice(-6),
      next: check.run,
    });
  }
  return items;
}

export async function run(args: Args): Promise<number> {
  const { config, root } = loadConfig();
  const items = upkeepItems(root, config);
  const attention = items.filter((item) => item.state === 'attention');
  const check = flagBool(args, 'check');

  if (flagBool(args, 'json')) {
    out(JSON.stringify({ ok: attention.length === 0, items }, null, 2));
    return check && attention.length > 0 ? 1 : 0;
  }

  heading('Upkeep');
  for (const item of items) {
    const mark = item.state === 'clear' ? style.green('✓') : item.state === 'attention' ? style.yellow('!') : style.dim('·');
    out(`  ${mark} ${style.bold(item.name)}: ${item.summary}`);
    if (item.state === 'clear') continue;
    for (const line of item.detail) out(`      ${style.dim(line)}`);
    out(`      ${style.dim('Next:')} ${item.next}`);
  }
  if (config.upkeep.length === 0) {
    out('');
    out(style.dim('No `upkeep:` commands are configured. Add the ones your stack has for outdated dependencies and known security problems.'));
  }
  out('');
  if (attention.length === 0) {
    ok('Nothing needs looking after');
    return 0;
  }
  const message = `${plural(attention.length, 'thing')} need${attention.length === 1 ? 's' : ''} looking after`;
  if (check) fail(message);
  else out(`${style.yellow('!')} ${message}. The \`upkeep\` skill sorts them into what can be done now and what needs a decision.`);
  return check ? 1 : 0;
}
