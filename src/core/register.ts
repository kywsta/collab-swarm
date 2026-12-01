/**
 * The feature register: the backlog every human and agent picks from.
 *
 * It is a Markdown file the team already maintains, not a database. Rows live
 * in tables under milestone headings; two optional tables record the human
 * gates a row waits for and the product decisions still open. Columns are
 * matched by header name, so a team may reorder or add columns freely.
 */

export interface RegisterRow {
  slug: string;
  title: string;
  /** Milestone id such as `M2`, or `""` when the file has no milestones. */
  milestone: string;
  /** The sources cell, verbatim: which PRD, design file or contract to read. */
  sources: string;
  /** Owner lane: `Dev 1`, `Backend`, a name. */
  lane: string;
  /** Relative size: `Small`, `Medium`, `Large`, or the short codes `S`, `M`, `L`. */
  size: string;
  /** Other row slugs this row waits for. */
  dependsOn: string[];
  /** Gate ids (`G4`) this row waits for. */
  gates: string[];
  /** Decision ids (`D6`) this row waits for. */
  decisions: string[];
  /** Code repositories the row's work lands in, when the backlog lives in a hub. */
  repositories: string[];
}

export interface Gate {
  /** The short key rows are matched by: `G4`, however the document spells it. */
  id: string;
  /** The identifier as the tracker writes it: `GATE-4`, `Gate 4` or `G4`. */
  label: string;
  name: string;
  owner: string;
  status: string;
}

export interface Decision {
  /** The short key rows are matched by: `D6`, however the document spells it. */
  id: string;
  /** The identifier as the decision table writes it: `DECISION-6`, `Decision 6` or `D6`. */
  label: string;
  /** The question, or the topic of a decision that was never asked as one. */
  question: string;
  /** Answered by the decider, or carrying a working assumption. Either unblocks. */
  settled: boolean;
  /** How it was settled, so the board can say which without guessing. */
  settledBy: 'answer' | 'assumption' | null;
}

/**
 * How a register names a milestone, a gate or a decision.
 *
 * Each has a full form a first-time reader understands (`DECISION-12`, also
 * written `Decision 12`) and a short form older registers use (`D12`). Both
 * name the same row, so every identifier is reduced to one short key for
 * matching, and the spelling the document chose is kept for showing it back.
 */
type IdKind = 'milestone' | 'gate' | 'decision';

const ID_WORDS: Record<IdKind, { word: string; letter: string }> = {
  milestone: { word: 'milestone', letter: 'M' },
  gate: { word: 'gate', letter: 'G' },
  decision: { word: 'decision', letter: 'D' },
};

/** `DECISION-12`, `Decision 12`, `decision-12` or `D12`; the number is the first group. */
const idSource = (kind: IdKind): string => {
  const { word, letter } = ID_WORDS[kind];
  const capital = word[0]!.toUpperCase() + word.slice(1);
  return `\\b(?:(?:${word.toUpperCase()}|${capital}|${word})[- ]|${letter})(\\d+)\\b`;
};

const ID_PATTERN: Record<IdKind, string> = {
  milestone: idSource('milestone'),
  gate: idSource('gate'),
  decision: idSource('decision'),
};

interface Mention {
  /** The short key: `D12`. */
  key: string;
  /** The identifier as written: `DECISION-12`. */
  label: string;
}

/** Every identifier of one kind in a piece of text, in order. */
function mentions(text: string, kind: IdKind): Mention[] {
  const { letter } = ID_WORDS[kind];
  return [...text.matchAll(new RegExp(ID_PATTERN[kind], 'g'))].map((match) => ({
    key: `${letter}${Number(match[1])}`,
    label: match[0],
  }));
}

/** Whether a text names the row with this short key, in either spelling. */
export function mentionsId(text: string, key: string): boolean {
  const kind = (Object.keys(ID_WORDS) as IdKind[]).find((name) => ID_WORDS[name].letter === key[0]);
  if (!kind || !/^[A-Z]\d+$/.test(key)) return new RegExp(`\\b${key}\\b`).test(text);
  return mentions(text, kind).some((mention) => mention.key === key);
}

const MILESTONE_HEADING = new RegExp(
  `^#{2,4}\\s+(${ID_PATTERN.milestone.replace('(\\d+)', '\\d+')})\\s*(?:[·:—-]\\s*)?(.*?)\\s*(?:\\([^)]*\\))?\\s*$`,
);
const BACKTICKED = /`([a-z0-9]+(?:-[a-z0-9]+)*)`/g;

/** A cell that was filled in only to say it is empty. */
const blank = (value: string) => /^(?:|[-–—]+|none\.?|n\/a|not yet\.?|tbd)$/i.test(value.trim());
export const SEPARATOR_ROW = /^\|[\s:|-]+\|$/;

export const cells = (line: string): string[] => {
  const trimmed = line.trim();
  const inner = trimmed.slice(1, trimmed.endsWith('|') ? -1 : undefined);
  return inner.split('|').map((cell) => cell.trim());
};

export const normalizeHeader = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '');

/** Header aliases, so a team may name a column the way it already does. */
const COLUMNS: Record<keyof Omit<RegisterRow, 'gates' | 'decisions' | 'milestone'>, string[]> = {
  slug: ['slug', 'id', 'feature', 'key'],
  title: ['title', 'name', 'summary', 'description', 'outcome'],
  sources: ['sources', 'source', 'prdfigma', 'prd', 'spec', 'refs', 'references'],
  lane: ['owner', 'lane', 'assignee', 'dev', 'who', 'team'],
  size: ['size', 'estimate', 'points', 'effort'],
  dependsOn: ['dependson', 'depends', 'dependencies', 'blockedby', 'waitson', 'needs'],
  repositories: ['repositories', 'repository', 'repos', 'repo', 'codebases', 'codebase'],
};

/** Columns of the gate tracker and the decision table. */
const META_COLUMNS = {
  gate: ['gate'],
  decision: ['decision'],
  question: ['question'],
  topic: ['topic', 'subject', 'about'],
  owner: ['owner', 'askedby', 'who'],
  status: ['status'],
  answer: ['answer', 'resolution', 'decisionmade', 'whatwasdecided', 'decided'],
  assumption: ['workingassumption', 'assumption'],
  blocks: ['blocks'],
} as const;

interface Header {
  index: Partial<Record<keyof typeof COLUMNS, number>>;
  meta: Partial<Record<keyof typeof META_COLUMNS, number>>;
  kind: 'feature' | 'gate' | 'decision' | 'unknown';
}

function readHeader(line: string): Header {
  const names = cells(line).map(normalizeHeader);
  const index: Header['index'] = {};
  for (const [field, aliases] of Object.entries(COLUMNS) as [keyof typeof COLUMNS, string[]][]) {
    const at = names.findIndex((name) => aliases.includes(name));
    if (at >= 0) index[field] = at;
  }
  const meta: Header['meta'] = {};
  for (const [field, aliases] of Object.entries(META_COLUMNS) as [
    keyof typeof META_COLUMNS,
    readonly string[],
  ][]) {
    const at = names.findIndex((name) => aliases.includes(name));
    if (at >= 0) meta[field] = at;
  }
  if (meta.gate !== undefined) return { index, meta, kind: 'gate' };
  if (meta.decision !== undefined || meta.question !== undefined) {
    return { index, meta, kind: 'decision' };
  }
  if (index.slug !== undefined && index.title !== undefined) return { index, meta, kind: 'feature' };
  return { index, meta, kind: 'unknown' };
}

/**
 * Reads one decision row.
 *
 * A row under a "working assumption" heading, or carrying an assumption
 * column, settles the question for planning without answering it — the
 * distinction the board reports back to the reader.
 */
function readDecisionRow(
  values: string[],
  header: Header,
  underAssumptions: boolean,
  known: Map<string, Decision>,
): Decision | null {
  const at = (field: keyof typeof META_COLUMNS) => {
    const index = header.meta[field];
    return index === undefined ? '' : (values[index] ?? '');
  };
  const id = mentions(at('decision') || values[0] || '', 'decision')[0];
  if (!id) return null;
  const existing = known.get(id.key);

  const status = at('status').toLowerCase();
  const answered = (status !== '' && !status.startsWith('open')) || !blank(at('answer'));
  const assumed = underAssumptions || !blank(at('assumption'));

  const settledBy: Decision['settledBy'] =
    answered || existing?.settledBy === 'answer' ? 'answer' : assumed ? 'assumption' : null;
  return {
    id: id.key,
    label: existing?.label ?? id.label,
    question: at('question') || existing?.question || at('topic') || '',
    settled: answered || assumed || (existing?.settled ?? false),
    settledBy,
  };
}


/** `` `api`, `participant` `` or `api, participant`: names, in order, once each. */
const repositoryNames = (cell: string): string[] => [
  ...new Set(
    cell
      .split(/[,;\s]+/)
      .map((name) => name.replace(/`/g, '').trim())
      .filter((name) => /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/i.test(name)),
  ),
];

export class Register {
  private constructor(
    readonly rows: RegisterRow[],
    private readonly gates: Map<string, Gate>,
    private readonly decisions: Map<string, Decision>,
    private readonly milestoneNames: Map<string, string>,
    /** How the document spells each identifier, by short key. */
    private readonly labels: Map<string, string> = new Map(),
    /** Decisions written in the backlog file itself, rather than in the decision table. */
    private readonly inBacklog: Set<string> = new Set(),
  ) {}

  static empty(): Register {
    return new Register([], new Map(), new Map(), new Map());
  }

  static parse(backlog: string, decisionsFile = ''): Register {
    const rows: RegisterRow[] = [];
    const gates = new Map<string, Gate>();
    const decisions = new Map<string, Decision>();
    const milestoneNames = new Map<string, string>();
    const everyEarlierMilestone = new Set<string>();
    // The spelling a row's own definition uses wins over the spelling of a citation.
    const defined = new Map<string, string>();
    const cited = new Map<string, string>();
    const cite = (found: Mention[]) =>
      found.map((mention) => {
        if (!cited.has(mention.key)) cited.set(mention.key, mention.label);
        return mention.key;
      });

    let milestone = '';
    let header: Header | null = null;
    let underAssumptions = false;

    for (const line of backlog.split('\n')) {
      if (line.startsWith('#')) {
        const match = MILESTONE_HEADING.exec(line);
        const named = match ? mentions(match[1]!, 'milestone')[0] : undefined;
        milestone = named ? named.key : '';
        if (named && !defined.has(named.key)) defined.set(named.key, named.label);
        if (named && match![2]) milestoneNames.set(named.key, match![2].trim());
        underAssumptions = /working assumption/i.test(line);
        header = null;
        continue;
      }
      if (!line.trimStart().startsWith('|')) {
        header = null;
        continue;
      }
      if (SEPARATOR_ROW.test(line.trim())) continue;
      if (header === null) {
        header = readHeader(line);
        continue;
      }

      const values = cells(line);
      const at = (field: keyof typeof COLUMNS) => {
        const index = header!.index[field];
        return index === undefined ? '' : (values[index] ?? '');
      };

      if (header.kind === 'gate') {
        const gateCell = values[header.meta.gate ?? 0] ?? '';
        const id = mentions(gateCell, 'gate')[0];
        if (id) {
          const cell = (field: keyof typeof META_COLUMNS) => {
            const index = header!.meta[field];
            return index === undefined ? '' : (values[index] ?? '');
          };
          if (!defined.has(id.key)) defined.set(id.key, id.label);
          gates.set(id.key, {
            id: id.key,
            label: defined.get(id.key)!,
            name: gateCell.replace(id.label, '').replace(/^[\s·:—-]+/, '').trim(),
            owner: cell('owner'),
            status: cell('status'),
          });
        }
        continue;
      }

      if (header.kind === 'decision') {
        const decision = readDecisionRow(values, header, underAssumptions, decisions);
        if (decision) {
          decisions.set(decision.id, decision);
          if (!defined.has(decision.id)) defined.set(decision.id, decision.label);
        }
        continue;
      }

      if (header.kind !== 'feature') continue;
      const slug = /`?([a-z0-9]+(?:-[a-z0-9]+)*)`?/.exec(at('slug'))?.[1];
      if (!slug) continue;
      const depends = at('dependsOn');
      const row: RegisterRow = {
        slug,
        title: at('title'),
        milestone,
        sources: at('sources'),
        lane: at('lane'),
        size: normalizeSize(at('size')),
        dependsOn: [...depends.matchAll(BACKTICKED)].map((match) => match[1]!),
        gates: cite(mentions(depends, 'gate')),
        decisions: cite(mentions(depends, 'decision')),
        repositories: repositoryNames(at('repositories')),
      };
      if (/every (earlier|previous)|all (ui )?features/i.test(depends)) {
        everyEarlierMilestone.add(slug);
      }
      rows.push(row);
    }

    // A row that waits on "every earlier feature" is expanded now, so the board
    // never has to special-case the phrase.
    for (const slug of everyEarlierMilestone) {
      const row = rows.find((candidate) => candidate.slug === slug);
      if (!row) continue;
      const index = milestoneIndex(row.milestone);
      for (const other of rows) {
        if (other.slug === slug) continue;
        if (milestoneIndex(other.milestone) < index && !row.dependsOn.includes(other.slug)) {
          row.dependsOn.push(other.slug);
        }
      }
    }

    // What the backlog itself holds, before the dedicated table is merged in.
    const inBacklog = new Set(decisions.keys());

    if (decisionsFile.trim() !== '') {
      for (const [id, decision] of Register.parseDecisions(decisionsFile)) {
        const existing = decisions.get(id);
        decisions.set(id, {
          id,
          // The dedicated table is where a decision is defined, so its spelling is the one shown.
          label: decision.label,
          question: decision.question || existing?.question || '',
          settled: decision.settled || (existing?.settled ?? false),
          settledBy: decision.settledBy ?? existing?.settledBy ?? null,
        });
        defined.set(id, decision.label);
      }
    }

    return new Register(rows, gates, decisions, milestoneNames, new Map([...cited, ...defined]), inBacklog);
  }

  /**
   * A standalone decision table. Rows under a heading mentioning "working
   * assumption" count as settled even while the question stays open, which is
   * how a team keeps planning while waiting for an answer.
   */
  static parseDecisions(text: string): Map<string, Decision> {
    const parsed = new Map<string, Decision>();
    let underAssumptions = false;
    let header: Header | null = null;

    for (const line of text.split('\n')) {
      if (line.startsWith('#')) {
        underAssumptions = /working assumption/i.test(line);
        header = null;
        continue;
      }
      if (!line.trimStart().startsWith('|')) {
        header = null;
        continue;
      }
      if (SEPARATOR_ROW.test(line.trim())) continue;
      if (header === null) {
        header = readHeader(line);
        continue;
      }
      if (header.kind !== 'decision') continue;
      const values = cells(line);
      const decision = readDecisionRow(values, header, underAssumptions, parsed);
      if (decision) parsed.set(decision.id, decision);
    }
    return parsed;
  }

  row(slug: string): RegisterRow | undefined {
    return this.rows.find((row) => row.slug === slug);
  }

  gate(id: string): Gate | undefined {
    return this.gates.get(id);
  }

  decision(id: string): Decision | undefined {
    return this.decisions.get(id);
  }

  /** Every gate in the tracker, in the order it lists them. */
  listGates(): Gate[] {
    return [...this.gates.values()];
  }

  /**
   * Whether a decision is kept inside the backlog file.
   *
   * The decision table lists every decision for good, so only a question an
   * older plan still keeps beside its rows can be retired from it.
   */
  keptInBacklog(id: string): boolean {
    return this.inBacklog.has(id);
  }

  /** Every decision either register holds. */
  listDecisions(): Decision[] {
    return [...this.decisions.values()];
  }

  milestoneName(id: string): string | undefined {
    return this.milestoneNames.get(id);
  }

  /** The identifier as the documents spell it: `DECISION-6` where they write it in full, `D6` where they do not. */
  label(id: string): string {
    return this.labels.get(id) ?? id;
  }

  /** `M2 Discovery`, or the bare id when the heading carried no name. */
  describeMilestone(id: string): string {
    const name = this.milestoneNames.get(id);
    return name ? `${this.label(id)} ${name}` : this.label(id) || 'no milestone';
  }

  /** `G4 Firebase per flavor`, or the bare id for an untracked gate. */
  describeGate(id: string): string {
    const gate = this.gates.get(id);
    return gate && gate.name ? `${this.label(id)} ${gate.name}` : this.label(id);
  }

  /** `D6 (Which metrics must the rewrite instrument?)`, or the bare id. */
  describeDecision(id: string): string {
    const decision = this.decisions.get(id);
    return decision && decision.question ? `${this.label(id)} (${decision.question})` : this.label(id);
  }

  /**
   * A gate blocks only while its tracker status is open. An untracked gate
   * blocks, because nobody has said otherwise.
   */
  gateBlocks(id: string, neverBlocking: string[] = []): boolean {
    if (neverBlocking.includes(id)) return false;
    const status = (this.gates.get(id)?.status ?? '').toLowerCase();
    return status === '' || status.startsWith('open');
  }

  decisionBlocks(id: string): boolean {
    return !(this.decisions.get(id)?.settled ?? false);
  }

  dependents(slug: string): RegisterRow[] {
    return this.rows.filter((row) => row.dependsOn.includes(slug));
  }
}

export const milestoneIndex = (milestone: string): number =>
  milestone === '' ? 0 : Number.parseInt(milestone.slice(1), 10) || 0;

/** Sizes as a register may write them: the short codes, or the words a first-time reader understands. */
const SIZES: string[][] = [
  ['xs', 'extrasmall', 'verysmall', 'tiny'],
  ['s', 'small'],
  ['m', 'medium'],
  ['l', 'large'],
  ['xl', 'extralarge', 'verylarge', 'huge'],
];

const sizeKey = (size: string) => size.toLowerCase().replace(/[^a-z]+/g, '');

/** A short code is shown in capitals, as registers have always written it; a word is shown as written. */
const normalizeSize = (size: string): string =>
  SIZES.some(([code]) => code === sizeKey(size)) && size.trim().length <= 2 ? size.trim().toUpperCase() : size.trim();

export const sizeIndex = (size: string): number => {
  const at = SIZES.findIndex((names) => names.includes(sizeKey(size)));
  return at < 0 ? 2 : at;
};
