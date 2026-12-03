/**
 * The mechanical half of a document review.
 *
 * A contradiction between two paragraphs takes a reader to find. A link to a
 * heading that was renamed, an identifier given to two rules, a requirement no
 * product document mentions and a decision that names no document do not: they
 * are facts about the text, and a program finds every one of them in a second.
 * `review-documents` runs this first, so its three checkers spend their
 * attention on what only a reader can judge.
 *
 * Nothing here reads Git: a draft is audited as it stands on disk, before it is
 * committed.
 */

import { readdirSync, statSync } from 'node:fs';
import { join, posix } from 'node:path';
import type { Config } from '../config.js';
import { exists, readTextOrNull } from '../util/fs.js';
import { matchesGlob } from '../util/glob.js';
import { headingSlug } from './impact.js';
import { SEPARATOR_ROW, cells, normalizeHeader } from './register.js';

export type AuditCheck =
  | 'broken-link'
  | 'duplicate-identifier'
  | 'undefined-identifier'
  | 'untraced-requirement'
  | 'decision-not-applied'
  | 'operation-without-capability'
  | 'surface-without-capability'
  | 'entity-without-created'
  | 'long-document';

/** The order findings are reported in, and how each group is named to a human. */
export const AUDIT_CHECKS: { id: AuditCheck; title: string }[] = [
  { id: 'broken-link', title: 'Broken links' },
  { id: 'duplicate-identifier', title: 'Identifiers defined twice' },
  { id: 'undefined-identifier', title: 'Identifiers cited and never defined' },
  { id: 'untraced-requirement', title: 'Business requirements no product requirement mentions' },
  { id: 'decision-not-applied', title: 'Decisions in force that name no document' },
  { id: 'operation-without-capability', title: 'Operations of the API contract that serve no capability' },
  { id: 'surface-without-capability', title: 'Surfaces of the design brief that serve no capability' },
  { id: 'entity-without-created', title: 'Entities that do not say what creates a record' },
  { id: 'long-document', title: 'Long documents' },
];

export interface AuditFinding {
  check: AuditCheck;
  severity: 'error' | 'warning';
  /** Path relative to the repository root. */
  path: string;
  /** 1-based line, or null when the finding is about the whole file. */
  line: number | null;
  message: string;
}

export interface AuditReport {
  /** Every document read, relative to the root, sorted. */
  documents: string[];
  /** How many distinct identifiers the documents define. */
  identifiers: number;
  findings: AuditFinding[];
}

/** Past this many lines the document contract asks for a split by product area. */
export const LONG_DOCUMENT_LINES = 400;

// ---------------------------------------------------------------------------
// Which files are documents

const SKIPPED_DIRS = new Set(['node_modules', '.git']);
const MARKDOWN = /\.(?:md|markdown)$/i;

/** The directories of a glob before its first wildcard: the only tree worth walking for it. */
function staticPrefix(pattern: string): string {
  const kept: string[] = [];
  for (const segment of pattern.replace(/^\.\//, '').split('/')) {
    if (/[*?]/.test(segment)) break;
    kept.push(segment);
  }
  return kept.join('/');
}

function walk(root: string, start: string, found: Set<string>): void {
  const absolute = join(root, start);
  if (!exists(absolute)) return;
  if (statSync(absolute).isFile()) {
    found.add(start);
    return;
  }
  for (const entry of readdirSync(absolute, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRS.has(entry.name)) walk(root, start === '' ? entry.name : `${start}/${entry.name}`, found);
    } else if (entry.isFile()) {
      found.add(start === '' ? entry.name : `${start}/${entry.name}`);
    }
  }
}

/** A pattern covers a path when it matches as a glob, or names a directory above it. */
const covers = (pattern: string, path: string) => {
  const plain = pattern.replace(/^\.\//, '').replace(/\/+$/, '');
  return matchesGlob(path, plain) || path.startsWith(`${plain}/`);
};

/** Every file on disk the patterns cover, relative to the root, sorted. */
export function filesMatching(root: string, patterns: string[]): string[] {
  const candidates = new Set<string>();
  for (const pattern of patterns) walk(root, staticPrefix(pattern), candidates);
  return [...candidates].filter((path) => patterns.some((pattern) => covers(pattern, path))).sort();
}

// ---------------------------------------------------------------------------
// Reading one document

interface Table {
  /** The first header cell, normalised: `identifier`, `decision`. */
  first: string;
  header: string[];
  /** The nearest heading above the table. */
  heading: string;
  rows: { line: number; cells: string[] }[];
}

interface Document {
  path: string;
  /** The source kinds whose paths cover it, and `backlog` for the delivery plan. */
  kinds: Set<string>;
  lineCount: number;
  /** Each line with fenced code blanked, so an example is never read as the document's own text. */
  prose: string[];
  anchors: Set<string>;
  tables: Table[];
}

const FENCE = /^\s{0,3}(`{3,}|~{3,})/;
const HEADING = /^\s{0,3}#{1,6}\s+(.*?)\s*#*\s*$/;

function proseLines(text: string): string[] {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  let fence: string | null = null;
  return lines.map((line) => {
    const opener = FENCE.exec(line)?.[1]?.[0];
    if (opener) {
      fence = fence === null ? opener : fence === opener ? null : fence;
      return '';
    }
    return fence === null ? line : '';
  });
}

/** Heading anchors as GitHub makes them: a repeated heading gets `-1`, `-2`. */
function anchorsOf(prose: string[]): Set<string> {
  const anchors = new Set<string>();
  const seen = new Map<string, number>();
  for (const line of prose) {
    const heading = HEADING.exec(line)?.[1];
    if (!heading) continue;
    const slug = headingSlug(heading.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1'));
    const count = seen.get(slug) ?? 0;
    seen.set(slug, count + 1);
    anchors.add(count === 0 ? slug : `${slug}-${count}`);
  }
  return anchors;
}

function tablesOf(prose: string[]): Table[] {
  const tables: Table[] = [];
  let heading = '';
  let current: Table | null = null;
  for (let index = 0; index < prose.length; index++) {
    const line = prose[index]!.trim();
    const title = HEADING.exec(prose[index]!)?.[1];
    if (title) heading = title;
    if (!line.startsWith('|')) {
      current = null;
      continue;
    }
    if (current === null) {
      const next = prose[index + 1]?.trim() ?? '';
      if (!SEPARATOR_ROW.test(next)) continue;
      const header = cells(line);
      current = { first: normalizeHeader(header[0] ?? ''), header: header.map(normalizeHeader), heading, rows: [] };
      tables.push(current);
      index++;
      continue;
    }
    current.rows.push({ line: index + 1, cells: cells(line) });
  }
  return tables;
}

function readDocument(root: string, path: string, kinds: Set<string>): Document | null {
  const text = readTextOrNull(join(root, path));
  if (text === null) return null;
  const prose = proseLines(text);
  return {
    path,
    kinds,
    lineCount: text.replace(/\n$/, '').split('\n').length,
    prose,
    anchors: anchorsOf(prose),
    tables: tablesOf(prose),
  };
}

// ---------------------------------------------------------------------------
// Identifiers

/** `BUSINESS-RULE-04`, `ADMIN-VOTING-01`, and the short codes older documents still use. */
const IDENTIFIER = /\b[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*-\d+\b/g;
/** A decision as an identifier: `DECISION-12`, and the short `D12` older documents use. */
const DECISION = /\b(?:DECISION-|D)(\d+)\b/g;
/**
 * The spoken form, `Decision 12`. Read only in the cell that defines a row:
 * in running text "decision 3" is ordinary English, and often counts within
 * one section rather than across the project.
 */
const SPOKEN_DECISION = /^(?:DECISION|Decision|decision) (\d+)$/;

const canonical = (prefix: string, digits: string) => `${prefix}-${Number.parseInt(digits, 10)}`;
const prefixOf = (key: string) => key.replace(/-\d+$/, '');

interface Mention {
  /** The identifier with its number unpadded, so `RULE-04` and `RULE-4` are one rule. */
  key: string;
  /** As the document spells it. */
  text: string;
}

/** Every identifier a line names, each once. */
export function identifiersIn(line: string): Mention[] {
  const found = new Map<string, Mention>();
  for (const match of line.matchAll(DECISION)) {
    const key = canonical('DECISION', match[1]!);
    if (!found.has(key)) found.set(key, { key, text: match[0] });
  }
  for (const match of line.matchAll(IDENTIFIER)) {
    const text = match[0];
    if (text.startsWith('DECISION-')) continue;
    const cut = text.lastIndexOf('-');
    const key = canonical(text.slice(0, cut), text.slice(cut + 1));
    if (!found.has(key)) found.set(key, { key, text });
  }
  return [...found.values()];
}

/**
 * First-column headers under which a row defines the identifier in its first cell.
 *
 * `Business requirement` is deliberately absent: it heads the traceability
 * table, whose rows point at requirements defined elsewhere.
 */
const DEFINING_HEADERS = new Set(['identifier', 'id', 'decision', 'rule', 'requirement', 'code', 'reference', 'ref', 'number']);

/** A cell's text without emphasis, code marks, strike-through or link syntax. */
const plainCell = (cell: string) =>
  cell
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`~]/g, '')
    .trim();

/** A cell filled in only to say it is empty. */
const blank = (value: string) => /^(?:|[-–—]+|none\.?|n\/a|not yet\.?|tbd)$/i.test(plainCell(value));

interface Definition {
  key: string;
  text: string;
  path: string;
  line: number;
  /** The whole row, for a state such as "Withdrawn". */
  row: string;
  kinds: Set<string>;
}

function definitionsIn(document: Document): Definition[] {
  const definitions: Definition[] = [];
  for (const table of document.tables) {
    if (!DEFINING_HEADERS.has(table.first) || /traceab/i.test(table.heading)) continue;
    for (const row of table.rows) {
      const cell = plainCell(row.cells[0] ?? '');
      const spoken = SPOKEN_DECISION.exec(cell);
      const [mention, ...others] = spoken
        ? [{ key: canonical('DECISION', spoken[1]!), text: cell }]
        : identifiersIn(cell);
      // The cell must be the identifier and nothing else: "GATE-1 Payment account" names a gate, it does not define a rule.
      if (!mention || others.length > 0 || mention.text !== cell) continue;
      if (table.first === 'decision' && prefixOf(mention.key) !== 'DECISION') continue;
      definitions.push({
        key: mention.key,
        text: mention.text,
        path: document.path,
        line: row.line,
        row: row.cells.join(' | '),
        kinds: document.kinds,
      });
    }
  }
  return definitions;
}

// ---------------------------------------------------------------------------
// Links

const LINK = /!?\[(?:[^\]\\]|\\.)*\]\(\s*<?([^)\s>]+)>?(?:\s+["'][^"']*["'])?\s*\)/g;
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const CODE_SPAN = /`[^`]*`/g;

const decode = (value: string) => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

class Anchors {
  private readonly cache = new Map<string, Set<string> | null>();

  constructor(
    private readonly root: string,
    documents: Document[],
  ) {
    for (const document of documents) this.cache.set(document.path, document.anchors);
  }

  /** The heading anchors of a Markdown file, or null when it cannot be read. */
  of(path: string): Set<string> | null {
    if (!this.cache.has(path)) {
      const text = readTextOrNull(join(this.root, path));
      this.cache.set(path, text === null ? null : anchorsOf(proseLines(text)));
    }
    return this.cache.get(path) ?? null;
  }
}

function checkLinks(root: string, document: Document, anchors: Anchors, findings: AuditFinding[]): void {
  document.prose.forEach((line, index) => {
    for (const match of line.replace(CODE_SPAN, '').matchAll(LINK)) {
      const target = decode(match[1]!);
      if (SCHEME.test(target) || target.startsWith('//')) continue;
      const hash = target.indexOf('#');
      const file = hash >= 0 ? target.slice(0, hash) : target;
      const anchor = hash >= 0 ? target.slice(hash + 1) : '';
      const path =
        file === ''
          ? document.path
          : file.startsWith('/')
            ? posix.normalize(file.slice(1))
            : posix.normalize(posix.join(posix.dirname(document.path), file));
      const report = (message: string) =>
        findings.push({ check: 'broken-link', severity: 'error', path: document.path, line: index + 1, message });

      if (!exists(join(root, path))) {
        report(`links to \`${target}\`, and no file is at \`${path}\``);
        continue;
      }
      if (anchor === '' || !MARKDOWN.test(path)) continue;
      const known = anchors.of(path);
      if (known !== null && !known.has(anchor.toLowerCase())) {
        report(
          file === ''
            ? `links to \`#${anchor}\`, and this document has no heading with that name`
            : `links to \`${target}\`, and \`${path}\` has no heading \`#${anchor}\``,
        );
      }
    }
  });
}

// ---------------------------------------------------------------------------
// The audit

function documentsOf(root: string, config: Config): Document[] {
  const kinds = new Map<string, Set<string>>();
  const add = (path: string, kind: string) => {
    if (!MARKDOWN.test(path)) return;
    if (!kinds.has(path)) kinds.set(path, new Set());
    kinds.get(path)!.add(kind);
  };
  for (const [kind, source] of Object.entries(config.sources)) {
    for (const path of filesMatching(root, source.paths)) add(path, kind);
  }
  if (config.backlog && exists(join(root, config.backlog))) add(config.backlog.replace(/^\.\//, ''), 'backlog');
  return [...kinds]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, set]) => readDocument(root, path, set))
    .filter((document): document is Document => document !== null);
}

const where = (definition: Definition) => `\`${definition.path}\` line ${definition.line}`;

export function auditDocuments(root: string, config: Config): AuditReport {
  const documents = documentsOf(root, config);
  const findings: AuditFinding[] = [];
  const anchors = new Anchors(root, documents);

  for (const document of documents) checkLinks(root, document, anchors, findings);

  // One identifier, one definition.
  const defined = new Map<string, Definition[]>();
  for (const document of documents) {
    for (const definition of definitionsIn(document)) {
      if (!defined.has(definition.key)) defined.set(definition.key, []);
      defined.get(definition.key)!.push(definition);
    }
  }
  for (const [key, sites] of defined) {
    const first = sites[0]!;
    for (const site of sites.slice(1)) {
      const sameFile = site.path === first.path;
      const decision = prefixOf(key) === 'DECISION';
      findings.push({
        check: 'duplicate-identifier',
        // Two documents may both list a requirement, one to define it and one to point at it; two decisions with one number never mean the same thing.
        severity: sameFile || decision ? 'error' : 'warning',
        path: site.path,
        line: site.line,
        message: sameFile
          ? `\`${site.text}\` is defined twice in this document: here and on line ${first.line}. An identifier names one thing`
          : decision
            ? `\`${site.text}\` is also a row in ${where(first)}. A decision number is unique in the whole project`
            : `\`${site.text}\` is also defined in ${where(first)}. Keep one definition and link to it from the other`,
      });
    }
  }

  // A citation of an identifier nothing defines, in a numbering scheme the documents do use.
  const schemes = new Set([...defined.keys()].map(prefixOf));
  for (const document of documents) {
    const cited = new Map<string, { text: string; line: number; count: number }>();
    document.prose.forEach((line, index) => {
      for (const mention of identifiersIn(line)) {
        if (defined.has(mention.key) || !schemes.has(prefixOf(mention.key))) continue;
        const entry = cited.get(mention.key);
        if (entry) entry.count++;
        else cited.set(mention.key, { text: mention.text, line: index + 1, count: 1 });
      }
    });
    for (const entry of cited.values()) {
      findings.push({
        check: 'undefined-identifier',
        severity: 'error',
        path: document.path,
        line: entry.line,
        message:
          `\`${entry.text}\` is cited here` +
          (entry.count > 1 ? ` and on ${entry.count - 1} more line${entry.count === 2 ? '' : 's'}` : '') +
          ', and no document defines it',
      });
    }
  }

  // A business requirement the product requirements never mention.
  const product = documents.filter((document) => document.kinds.has('product') && !document.kinds.has('business'));
  if (product.length > 0) {
    const mentioned = new Set<string>();
    for (const document of product) {
      for (const line of document.prose) for (const mention of identifiersIn(line)) mentioned.add(mention.key);
    }
    for (const [key, sites] of defined) {
      const site = sites[0]!;
      if (!site.kinds.has('business') || mentioned.has(key) || /withdrawn/i.test(site.row)) continue;
      findings.push({
        check: 'untraced-requirement',
        severity: 'warning',
        path: site.path,
        line: site.line,
        message: `no product requirement mentions \`${site.text}\`. Either a capability is missing, or the row should say Withdrawn`,
      });
    }
  }

  // A decision in force that changed nothing anybody can find.
  for (const document of documents) {
    for (const table of document.tables) {
      const applies = table.header.indexOf('appliesto');
      if (table.first !== 'decision' || applies < 0) continue;
      for (const row of table.rows) {
        if (!blank(row.cells[applies] ?? '')) continue;
        const name = plainCell(row.cells[0] ?? '') || 'This decision';
        findings.push({
          check: 'decision-not-applied',
          severity: 'warning',
          path: document.path,
          line: row.line,
          message: `\`${name}\` names no document it applies to. Link each section it changed, or write \`No document change\``,
        });
      }
    }
  }

  // An operation or a surface nothing in the product needs: written "for completeness", or its link was never made.
  // An entity with no `Created` line: nobody wrote down what makes a record of it, so two capabilities may each make one.
  const served = (thing: string, needed: string) => (name: string) =>
    `the ${thing} "${name}" serves no capability. Link ${needed} on its \`Serves\` line, or ask whether the ${thing} is needed`;
  const SERVED: { kind: string; section: RegExp; check: AuditCheck; line: RegExp; message: (name: string) => string }[] = [
    { kind: 'api', section: /^operations$/i, check: 'operation-without-capability', line: /\*\*Serves:?\*\*:?.*\]\(/, message: served('operation', 'the capability it carries') },
    { kind: 'design', section: /^surfaces$/i, check: 'surface-without-capability', line: /\*\*Serves:?\*\*:?.*\]\(/, message: served('surface', 'the capability it serves') },
    {
      kind: 'data',
      section: /^entities$/i,
      check: 'entity-without-created',
      line: /\*\*Created:?\*\*:?\s*[^\s*]/,
      message: (name) =>
        `the entity "${name}" does not say what creates a record. Add a \`Created\` line: the cause, and the capability that does it, or the system that fills it`,
    },
  ];
  for (const document of documents) {
    for (const rule of SERVED) {
      if (!document.kinds.has(rule.kind)) continue;
      let inSection = false;
      let entry: { name: string; line: number; found: boolean; withdrawn: boolean } | null = null;
      const close = () => {
        if (entry !== null && !entry.found && !entry.withdrawn) {
          findings.push({
            check: rule.check,
            severity: 'warning',
            path: document.path,
            line: entry.line,
            message: rule.message(entry.name),
          });
        }
        entry = null;
      };
      document.prose.forEach((line, index) => {
        const heading = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
        if (heading) {
          const level = heading[1]!.length;
          if (level <= 3) close();
          if (level <= 2) inSection = level === 2 && rule.section.test(heading[2]!.trim());
          else if (level === 3 && inSection) entry = { name: heading[2]!.trim(), line: index + 1, found: false, withdrawn: false };
          return;
        }
        if (entry === null) return;
        if (rule.line.test(line)) entry.found = true;
        if (/\*\*Status:?\*\*:?\s*Withdrawn/i.test(line)) entry.withdrawn = true;
      });
      close();
    }
  }

  for (const document of documents) {
    if (document.kinds.size === 1 && document.kinds.has('backlog')) continue;
    if (document.lineCount <= LONG_DOCUMENT_LINES) continue;
    findings.push({
      check: 'long-document',
      severity: 'warning',
      path: document.path,
      line: null,
      message: `${document.lineCount} lines. Past about ${LONG_DOCUMENT_LINES}, split it by product area, so one reader can hold one file`,
    });
  }

  const order = new Map(AUDIT_CHECKS.map((check, index) => [check.id, index]));
  findings.sort(
    (a, b) =>
      order.get(a.check)! - order.get(b.check)! || a.path.localeCompare(b.path) || (a.line ?? 0) - (b.line ?? 0),
  );
  return { documents: documents.map((document) => document.path), identifiers: defined.size, findings };
}
