/**
 * Reading the review records `review-documents` keeps.
 *
 * A record is Markdown a person reads and an agent edits, one file per scope in
 * `.collab-swarm/reviews/`. Its summary table is also the one place a program
 * can learn whether the documents are fit to build from: a finding that blocks
 * approval and is still open means two readers would build two products. A
 * loop that delivers features without a person watching has to stop on that,
 * so the table is read here rather than left to whoever remembers to look.
 */

import { join, posix } from 'node:path';
import { exists, listFiles, readTextOrNull } from '../util/fs.js';
import { SEPARATOR_ROW, cells, normalizeHeader } from './register.js';

export const REVIEWS_DIR = '.collab-swarm/reviews';

export type ReviewState = 'open' | 'repaired' | 'decision' | 'dismissed';

export interface ReviewFinding {
  /** `FINDING-3`, as the record writes it. */
  id: string;
  severity: string;
  /** The problem in one plain line. */
  sentence: string;
  /** Who found it; empty in a record that has no such column. */
  checker: string;
  route: string;
  /** The status cell as written: `Open`, `Repaired on …`, `Became DECISION-12`, `Dismissed by …`. */
  status: string;
  state: ReviewState;
  /** Open, and severe enough that the documents must not be built from. */
  blocking: boolean;
  /** The documents its block links to, relative to the repository root. */
  files: string[];
}

export interface ReviewRecord {
  /** The file name without its extension: `check-in`. */
  scope: string;
  /** Path relative to the repository root. */
  path: string;
  /** The record's first heading. */
  title: string;
  findings: ReviewFinding[];
  /** What is wrong with the record itself, in plain words. */
  problems: string[];
}

const plain = (cell: string) =>
  cell
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`~]/g, '')
    .trim();

/** What a status cell means. Anything unrecognised counts as open: an unknown state must never read as settled. */
export function reviewState(status: string): ReviewState | null {
  const value = plain(status).toLowerCase();
  if (value === 'open') return 'open';
  if (value.startsWith('repaired')) return 'repaired';
  if (value.startsWith('became')) return 'decision';
  if (value.startsWith('dismissed')) return 'dismissed';
  return null;
}

const blocks = (severity: string) => /^blocks approval$/i.test(plain(severity));

export function parseReview(text: string, path: string): ReviewRecord {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const scope = path.slice(path.lastIndexOf('/') + 1).replace(/\.(?:md|markdown)$/i, '');
  const title = lines.find((line) => /^#\s+/.test(line))?.replace(/^#\s+/, '').trim() ?? scope;
  const record: ReviewRecord = { scope, path, title, findings: [], problems: [] };

  const headed = new Set(
    lines.map((line) => /^#{2,6}\s+(FINDING-\d+)\b/.exec(line)?.[1]).filter((id): id is string => Boolean(id)),
  );

  // Which documents each finding is about: the links inside its own block.
  const linked = new Map<string, Set<string>>();
  let current: string | null = null;
  for (const line of lines) {
    const title = /^#{1,6}\s+(?:(FINDING-\d+)\b)?/.exec(line);
    if (title) current = title[1] ?? null;
    if (current === null) continue;
    for (const match of line.matchAll(/\]\(\s*<?([^)\s>#]+)(?:#[^)\s>]*)?>?\s*\)/g)) {
      const target = match[1]!;
      if (/^[a-z][a-z0-9+.-]*:/i.test(target)) continue;
      const file = posix.normalize(posix.join(posix.dirname(path), target));
      if (!linked.has(current)) linked.set(current, new Set());
      linked.get(current)!.add(file);
    }
  }

  let found = false;
  for (let index = 0; index < lines.length - 1; index++) {
    const line = lines[index]!.trim();
    if (!line.startsWith('|') || !SEPARATOR_ROW.test(lines[index + 1]!.trim())) continue;
    const header = cells(line).map(normalizeHeader);
    const column = (name: string) => header.indexOf(name);
    // The summary is the table that has a finding, a severity and a status in each row.
    if (column('finding') < 0 || column('severity') < 0 || column('status') < 0) continue;
    found = true;
    const sentence = [column('inonesentence'), column('problem'), column('title')].find((at) => at >= 0) ?? -1;
    for (let row = index + 2; row < lines.length && lines[row]!.trim().startsWith('|'); row++) {
      const values = cells(lines[row]!);
      const id = /FINDING-\d+/.exec(plain(values[column('finding')] ?? ''))?.[0];
      if (!id) continue;
      const status = plain(values[column('status')] ?? '');
      const state = reviewState(status);
      const severity = plain(values[column('severity')] ?? '');
      if (state === null) record.problems.push(`${id} has the status "${status}", which is none of Open, Repaired, Became a decision, or Dismissed`);
      if (!headed.has(id)) record.problems.push(`${id} is in the summary and has no block of its own under a heading`);
      record.findings.push({
        id,
        severity,
        sentence: plain(values[sentence] ?? ''),
        checker: plain(values[column('checker')] ?? ''),
        route: plain(values[column('route')] ?? ''),
        status,
        state: state ?? 'open',
        blocking: (state ?? 'open') === 'open' && blocks(severity),
        files: [...(linked.get(id) ?? [])],
      });
    }
    break;
  }
  if (!found) record.problems.push('has no summary table with the columns Finding, Severity and Status');

  const listed = new Set(record.findings.map((finding) => finding.id));
  for (const id of headed) {
    if (found && !listed.has(id)) record.problems.push(`${id} has a block and is missing from the summary table`);
  }
  return record;
}

/** Every review record in the repository, in name order. */
export function readReviews(root: string): ReviewRecord[] {
  const dir = join(root, REVIEWS_DIR);
  if (!exists(dir)) return [];
  return listFiles(dir)
    .filter((file) => /\.(?:md|markdown)$/i.test(file))
    .map((file) => parseReview(readTextOrNull(join(dir, file)) ?? '', `${REVIEWS_DIR}/${file}`));
}

export interface ReviewCounts {
  open: number;
  blocking: number;
  repaired: number;
  decisions: number;
  dismissed: number;
}

export function countReview(record: ReviewRecord): ReviewCounts {
  const of = (state: ReviewState) => record.findings.filter((finding) => finding.state === state).length;
  return {
    open: of('open'),
    blocking: record.findings.filter((finding) => finding.blocking).length,
    repaired: of('repaired'),
    decisions: of('decision'),
    dismissed: of('dismissed'),
  };
}
