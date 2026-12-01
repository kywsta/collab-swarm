import { flagBool, type Args } from '../cli.js';
import { loadConfig } from '../config.js';
import { REVIEWS_DIR, countReview, readReviews, type ReviewFinding, type ReviewRecord } from '../core/reviews.js';
import { fail, heading, ok, out, style, warn } from '../util/log.js';
import { INVOCATION } from '../util/program.js';

const plural = (count: number, word: string) => `${count} ${count === 1 ? word : `${word}s`}`;

const line = (finding: ReviewFinding) =>
  `  ${finding.blocking ? style.red('·') : style.yellow('·')} ${style.bold(finding.id)} ${finding.sentence}` +
  style.dim(` — ${[finding.severity, finding.route].filter(Boolean).join(', ')}`);

export function renderReview(record: ReviewRecord): string {
  const counts = countReview(record);
  const settled = [
    counts.repaired > 0 ? `${counts.repaired} repaired` : '',
    counts.decisions > 0 ? `${plural(counts.decisions, 'decision')}` : '',
    counts.dismissed > 0 ? `${counts.dismissed} dismissed` : '',
  ].filter(Boolean);
  const lines = [
    '',
    `${style.bold(record.scope)} ${style.dim(record.path)}`,
    `  ${counts.open} open, ${counts.blocking} of them block approval` +
      (settled.length > 0 ? ` · ${settled.join(', ')}` : ''),
  ];
  const open = record.findings.filter((finding) => finding.state === 'open');
  // Blocking findings first: they are what stops a document being approved.
  for (const finding of [...open.filter((entry) => entry.blocking), ...open.filter((entry) => !entry.blocking)]) {
    lines.push(line(finding));
  }
  return lines.join('\n');
}

export async function run(args: Args): Promise<number> {
  const { root } = loadConfig();
  const records = readReviews(root);
  const wanted = args.positional[0];
  const shown = wanted ? records.filter((record) => record.scope === wanted) : records;
  const blocking = shown.reduce((sum, record) => sum + countReview(record).blocking, 0);
  const check = flagBool(args, 'check');

  if (flagBool(args, 'json')) {
    out(
      JSON.stringify(
        { ok: blocking === 0, records: shown.map((record) => ({ ...record, counts: countReview(record) })) },
        null,
        2,
      ),
    );
    return check && blocking > 0 ? 1 : 0;
  }

  if (wanted && shown.length === 0) {
    fail(`No review record named "${wanted}" in ${REVIEWS_DIR}/.`);
    return 1;
  }
  if (shown.length === 0) {
    ok(`No document review is open. Start one with the \`review-documents\` skill; \`${INVOCATION} audit\` runs its mechanical part.`);
    return 0;
  }

  heading(`${plural(shown.length, 'document review')} open`);
  for (const record of shown) {
    out(renderReview(record));
    for (const problem of record.problems) warn(`${record.path}: ${problem}`);
  }
  out();

  if (blocking > 0) {
    const message = `${plural(blocking, 'open finding')} block${blocking === 1 ? 's' : ''} approval: these documents are not ready to build from`;
    if (check) fail(message);
    else warn(message);
    return check ? 1 : 0;
  }
  ok('No open finding blocks approval');
  return 0;
}
