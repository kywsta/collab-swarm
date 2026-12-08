/**
 * The always-loaded instruction block every agent reads.
 *
 * It is generated from the project's own configuration and merged into
 * `AGENTS.md` / `CLAUDE.md` between markers, so a team keeps its own prose
 * around a block collab-swarm can keep current.
 */

import { ROLE_LABEL, SKILL_ROLES, type Pack } from '../packs.js';
import { RULES_ROOT, type RuleSet } from '../core/rulesets.js';
import { INVOCATION } from '../util/program.js';
import type { EmitContext } from './types.js';

export const BLOCK_START = '<!-- collab-swarm:start -->';
export const BLOCK_END = '<!-- collab-swarm:end -->';

/** The documents a project is planned from, by source kind, and the skill that writes each. */
const DOCUMENT_SKILLS: Record<string, { name: string; skill: string; optional?: boolean }> = {
  business: { name: 'business requirements', skill: 'to-business-requirements' },
  product: { name: 'product requirements', skill: 'to-product-requirements' },
  data: { name: 'entity relationship document', skill: 'to-entity-relationships' },
  decisions: { name: 'decision table', skill: 'to-decision-table' },
  domain: { name: 'domain vocabulary', skill: 'domain-modeling' },
  // Only a project whose programs talk to each other has one, so it is never reported as missing.
  api: { name: 'API contract', skill: 'to-api-contract', optional: true },
  // Only a product that a person looks at has one.
  design: { name: 'design brief', skill: 'to-design-brief', optional: true },
  // The long form of a decision row: written only when a row is not enough, so never reported as missing.
  architecture: { name: 'architecture decision records', skill: 'to-decision-table', optional: true },
  // A working document for a product built before its documents; deleted when its last row has a home.
  map: { name: 'codebase map', skill: 'map-codebase', optional: true },
  // A working document for what came back from real use; a finding leaves it when it has a home.
  feedback: { name: 'feedback record', skill: 'learn-from-production', optional: true },
};

/**
 * How everything written in the project must read.
 *
 * Always loaded rather than kept behind a skill: it governs chat replies,
 * documents, tables, diagrams, comments and commit messages alike, and a rule
 * an agent has to go and fetch is a rule it applies to some of them.
 */
const READABILITY: string[] = [
  '## Readability and visuals',
  '',
  'Applies to all replies, documents, tables, diagrams, comments, and commit messages.',
  '',
  '### Structure and visuals (critical)',
  '',
  '- Organize with Markdown headers, lists, tables, and ASCII/Mermaid diagrams — never walls of text. Write clear B2-level English.',
  '',
  '### No decoding (critical)',
  '',
  '- Always use full words everywhere (headings, tables, labels, IDs, names): *Priority*, not *Pri*; `"BUSINESS-RULE-04", "ADMIN-VOTING-01"`, not `BR-04`. One symbol has one meaning. Keep full words beside unavoidable technical acronyms on first use (e.g. `single sign-on (SSO)`). Exceptions: universal short forms (e.g., i.e., etc., admin, config, ID, PDF, URL, CLI) and terms the user used first.',
  '',
  '### Check and repair',
  '',
  '- Reread as a first-time reader and fix anything needing decoding. For existing shorthand, write plain words and offer a change list for the old text without editing it unasked.',
  '',
  '### Problem solving and next steps',
  '',
  '- **Ambiguity:** Ask with interactive pop-up questions when supported (else numbered options), showing proposed solutions and marking the recommended one first. When done, suggest the next concrete action.',
  '',
];

const table = (header: string[], rows: string[][]): string[] => [
  `| ${header.join(' | ')} |`,
  `| ${header.map(() => '---').join(' | ')} |`,
  ...rows.map((row) => `| ${row.join(' | ')} |`),
];

/**
 * What a pack says about the stack it implements.
 *
 * A pack that declares a stack is describing an architecture the project has
 * adopted: the layout code lands in, the conventions that hold everywhere, and
 * the libraries already chosen. That belongs in the always-loaded block rather
 * than behind a skill — it is the context an agent needs before it decides
 * which skill to open, and the reason it reaches for an installed library
 * instead of adding a new one.
 */
function stackSection(packs: Pack[], profile: string | null): string[] {
  const described = packs.filter((pack) => pack.stack !== null && !pack.core && !pack.repository);
  if (described.length === 0 && profile === null) return [];

  const lines: string[] = ['## Stack', ''];
  // The researched profile is the project's own account of its stack; a
  // pack's description is the baseline it started from.
  if (profile !== null) lines.push(profile, '');
  for (const pack of described) {
    if (described.length > 1 || profile !== null) lines.push(`### ${pack.title}`, '');
    lines.push(...describeStack(pack));
  }
  return lines;
}

/** One pack's stack declaration: its summary, chosen slots, libraries, layout and conventions. */
export function describeStack(pack: Pack): string[] {
  const stack = pack.stack!;
  const lines: string[] = [];
  if (stack.summary) lines.push(stack.summary, '');

  const answered = pack.options.filter((option) =>
    option.choices.some((choice) => choice.id === pack.selections[option.id]),
  );
  if (answered.length > 0) {
    lines.push(
      ...table(
        ['Slot', 'This project uses'],
        answered.map((option) => {
          const chosen = option.choices.find((choice) => choice.id === pack.selections[option.id])!;
          return [option.question, chosen.label];
        }),
      ),
      '',
      `Answered once in \`collab-swarm.yml\` under \`${pack.repository ? `repositories.${pack.repository}.` : ''}packOptions.${pack.name}\`. ` +
        'The skills and rules installed here are the ones those answers selected; ' +
        'changing an answer changes them, so a concern the table rules out has no skill to route to.',
      '',
    );
  }

  if (stack.packages.length > 0) {
    lines.push(
      ...table(
        ['Library', 'Use it for'],
        stack.packages
          .filter((pkg) => pkg.use)
          .map((pkg) => [`\`${pkg.name}\``, pkg.use!]),
      ),
      '',
      'Reach for one of these before adding a dependency. A library the stack does not list is a decision, not a detail: name it in the specification.',
      '',
    );
  }

  if (stack.layout.length > 0) {
    lines.push('```text', ...stack.layout, '```', '');
  }
  if (stack.conventions.length > 0) {
    lines.push(...stack.conventions.map((line) => `- ${line}`), '');
  }
  return lines;
}

export function renderMemoryBlock(context: EmitContext, workflowRoot: string): string {
  const { config, packs } = context;
  const repositories = Object.values(config.repositories);
  const lines: string[] = [];

  lines.push(BLOCK_START);
  lines.push('<!-- Generated by collab-swarm. Edit collab-swarm.yml, then run `npx collab-swarm sync`. -->');
  lines.push('');
  lines.push('## How work happens here');
  lines.push('');
  lines.push(
    'One feature is one plan. Contract: ' +
      `[\`${workflowRoot}/WORKFLOW.md\`](${workflowRoot}/WORKFLOW.md). ` +
      'Follow the named skill (read its `SKILL.md` directly if not auto-invoked).',
  );
  lines.push('');
  lines.push('```text');
  lines.push('requirements → specification → tickets → implementation → review → complete');
  lines.push('```');
  lines.push('');
  lines.push(
    ...table(
      ['Say', 'Skill and action'],
      [
        ['`What\'s next?` / `How\'s it going?`', '`whats-next`: board status and claim'],
        ['`Make a plan to implement <feature>`', '`deliver-change`: plan (`to-requirements`, `to-spec`, `to-tickets`)'],
        ['`Implement the plan` / `Resume <slug>`', '`deliver-change`: run `implement`, checks, `code-review`'],
        ['`Deliver <feature>` / `Take <feature> to done`', '`run-delivery`: autonomous loop in fresh sub-agents'],
        ['`How does <X> work?` / `Where is <X>?`', '`quick-question`: read-only cited answer'],
        ['`Fix <small thing>` / `Change <small thing>`', '`small-change`: short contract, test-first, review'],
        ['`<X> is broken` / `wrong result`', '`investigate-defect`: reproduce and prove with failing test'],
        ['`Clean up <area>` / `What should we refactor?`', '`refactor`: evidence-backed list, unchanged tests'],
        ['`Map this codebase` / `What does <area> do?`', '`map-codebase`: record current code observations'],
        ['`Here is the feedback` / `Did the release work?`', '`learn-from-production`: count feedback against documents'],
        ['`Research the rule set for <repository>`', '`to-rules`: write `.collab-swarm/rules/<repository>/`'],
        ['`Write business / product / data documents`', '`to-business-requirements`, `to-product-requirements`, `to-entity-relationships`'],
        ['`Write the API contract for <service>`', '`to-api-contract`: operations and errors; breaking changes need a decision'],
        ['`Write the design brief for <product>`', '`to-design-brief`: surfaces and states; user copy stays in product documents'],
        ['`Record this decision` / `What is decided?`', '`to-decision-table`: update decision table and affected documents'],
        ['`Review the documents`', '`review-documents`: `audit` and three independent checkers'],
        ['`Review the security of <area>` / `Is <feature> safe?`', '`security-review`: concrete exploit paths only; no edits'],
        ['`Answer the review on <pull request>`', '`answer-review`: fix agreed items test-first, reply as agent'],
        ['`Release <version>` / `What would the next release contain?`', '`release`: propose from records; publish/deploy only on yes'],
        ['`Look after the repository` / `What has gone stale?`', '`upkeep`: upkeep report and agreed mechanical fixes'],
        ['`Compact the project history`', '`compact-history`: fold completed plans into `HISTORY.md`'],
      ],
    ),
  );
  lines.push('');

  lines.push('## Golden rules');
  lines.push('');
  const rules: string[] = [
    `**Spec first.** Code changes only under a plan in \`${config.plans}/<slug>/\`, a confirmed \`small-change\` contract, or an agreed \`refactor\` list.`,
    Object.keys(config.sources).length > 0
      ? '**Grounded, not invented.** Behaviour comes from the sources below; open questions are recorded and asked, never guessed.'
      : '**Grounded, not invented.** Behaviour comes from the request and existing code; open questions are asked, never guessed.',
    '**Red before green.** Start behaviour changes with a failing test at a public test boundary (generated output, docs, and mechanical config may skip when noted).',
    '**One owner per concern.** Never duplicate state ownership; return failures as values and render loading, empty, failure, and content distinctly.',
    '**Built for the requirements in hand.** Add a new seam (abstraction, layer, registry, or behaviour flag) only for a second real case or a listed rule-set pattern, named in the specification.',
    '**Machine-owned files stay machine-owned.** Edit the source and regenerate; never hand-edit generated output.',
    '**Secrets stay out.** Keys, tokens, and hashes never enter Git or plan documents.',
    config.checks.length > 0 || repositories.some((repository) => repository.checks.length > 0)
      ? `**Checks pass before done.** \`${checkCommand(context)}\` must pass before marking done, committing, or reporting completion; report real results.`
      : '**Checks pass before done.** Run project checks before marking done and report real results; never imply skipped or failing checks passed.',
  ];
  rules.forEach((rule, index) => lines.push(`${index + 1}. ${rule}`));
  lines.push('');

  lines.push(...READABILITY);

  const sources = Object.entries(config.sources);
  if (sources.length > 0) {
    lines.push('## Sources of truth');
    lines.push('');
    lines.push(
      `Each document answers one question and links to the others; [\`${workflowRoot}/DOCUMENTS.md\`](${workflowRoot}/DOCUMENTS.md) says how they connect.`,
    );
    lines.push('');
    lines.push(
      ...table(
        ['Source', 'Where', 'Use it for', 'Written with'],
        sources.map(([key, source]) => [
          `${source.label}${source.required ? ' *(required)*' : ''}`,
          source.paths.map((path) => `\`${path}\``).join(', '),
          source.use ?? key,
          DOCUMENT_SKILLS[key] ? `\`${DOCUMENT_SKILLS[key]!.skill}\`` : 'the team',
        ]),
      ),
    );
    lines.push('');
  }

  const installed = new Set(packs.skills.map((skill) => skill.name));
  const unwritten = Object.entries(DOCUMENT_SKILLS).filter(
    ([key, document]) => !document.optional && !config.sources[key] && installed.has(document.skill),
  );
  if (unwritten.length > 0) {
    lines.push(
      'Not written yet here: ' +
        unwritten.map(([, document]) => `${document.name} (\`${document.skill}\`)`).join(', ') +
        '. The skill creates the document and adds it to the table above.',
    );
    lines.push('');
  }

  const decisionTable = config.sources.decisions?.paths[0];
  if (decisionTable) {
    lines.push('## Decision table');
    lines.push('');
    lines.push(
      `Every decision in force (business, product, data and architecture) and open question is one row in [\`${decisionTable}\`](${decisionTable}).`,
    );
    lines.push('- Search it before planning or building; follow working assumptions explicitly.');
    lines.push('- Record unanswered questions with `to-decision-table`.');
    lines.push('- **An architecture decision that is hard to reverse** is a row too.');
    lines.push('- Update affected documents in the same change and cite the decision row.');
    lines.push('');
  }

  if (installed.has('review-documents')) {
    const { domainExpert, userAdvocate } = config.team;
    const paths = (values: string[]) => values.map((path) => `\`${path}\``).join(', ');
    lines.push('## Document review team');
    lines.push('');
    lines.push(
      `- **A maker never approves its own work.** Run \`review-documents\` (\`${cli(context)} audit\` and consistency, user advocate, domain expert checkers) before marking a document \`Approved\`. Open findings live in \`.collab-swarm/reviews/\` (\`${cli(context)} reviews\`).`,
    );
    lines.push(
      `- **User advocate:** ${userAdvocate.users.length > 0 ? `The user groups in ${paths(userAdvocate.users)}` : 'Not set yet: where the user groups are described'}.`,
    );
    lines.push(
      `- **Domain expert:** ${domainExpert.field !== null ? `The field: ${domainExpert.field}${domainExpert.evidence.length > 0 ? `. The evidence: ${paths(domainExpert.evidence)}` : ''}` : 'Not set yet: the field the product must succeed in'}.`,
    );
    lines.push('');
  }

  if (installed.has('handing-over')) {
    lines.push('## Handing work over');
    lines.push('');
    lines.push('Follow `handing-over` when reading heavily, writing documents, or handing work across sessions:');
    lines.push('');
    lines.push('- **Reading goes to readers.** Send more than 10 files or 2,000 lines to a read-only sub-agent; open only the lines you build on.');
    lines.push('- **A brief names the purpose and the paths.** Hold no copied content and state no expected answer.');
    lines.push('- **An answer is written down when it is given.** Record questions and answers into `.collab-swarm/handover/` in the same turn.');
    lines.push('- **One document, one writer.** Write new documents in a fresh context from settled note lines; delete the note once verified.');
    lines.push('- **Start from the note.** Check `.collab-swarm/handover/` first when starting document work.');
    lines.push('');
  }

  if (installed.has('competing-drafts')) {
    lines.push('## Competing drafts');
    lines.push('');
    lines.push('For open, expensive-to-change shapes, follow `competing-drafts`:');
    lines.push('');
    lines.push('- **Offer it before you draw, and start on the user\'s yes.** In a run without a person it does not start.');
    lines.push('- **Each drafter works alone, from one brief.** Agree on the brief and criteria first.');
    lines.push('- **The judge wrote none of the drafts** and does not know who wrote which.');
    lines.push('- **The user chooses.** Show both views if you disagree with the judge; never average drafts.');
    lines.push('');
  }

  if (installed.has('run-delivery')) {
    lines.push('## Working without a person');
    lines.push('');
    lines.push(
      `\`${cli(context)} run <slug>\` delivers step by step in fresh contexts (contract: [\`${workflowRoot}/topics/delivery-loop.md\`](${workflowRoot}/topics/delivery-loop.md)). Reversible code choices, checks, repairs, and local commits proceed autonomously; new product behaviour, destructive migrations, secrets/permissions, open decisions, and push/pull-request/merge/release stop and ask.`,
    );
    lines.push('');
    lines.push('- **A maker never approves its own work.** Reviewers and verifiers start fresh and edit no code.');
    lines.push('- **A file says it is done, not an agent.** Update ticket, `review.md`, and `verification.md` truthfully; the program marks `plan.yml` complete.');
    lines.push('- **Stop where the program stops.** Report gates, blockers, unchecked criteria, or round limits and wait.');
    lines.push(`- **A hook is not skipped.** Never pass \`--no-verify\`, edit, or remove a hook; if \`${cli(context)} guard\` is wrong, report and stop.`);
    lines.push('- **One yes covers one thing.** Never weaken tests or checks; never report more than is true.');
    lines.push('');
  }

  if (config.backlog) {
    lines.push('## Delivery board');
    lines.push('');
    lines.push(
      `Backlog: [\`${config.backlog}\`](${config.backlog}). Branch \`${config.git.branchPrefix}<slug>\` on \`${config.git.remote}\` claims a row; ` +
        `\`${config.plans}/<slug>/plan.yml\` complete on \`${config.git.defaultBranch}\` marks it done` +
        (repositories.length > 0
          ? ' once the same branch has also merged in every code repository the plan names.'
          : '.'),
    );
    lines.push('');
  }

  if (repositories.length > 0) {
    lines.push('## Code repositories');
    lines.push('');
    lines.push(
      'This repository is the hub: it holds the sources, the backlog and the plans. The code lives in the repositories below, ' +
        'each a Git repository of its own with its own default branch and checks.',
    );
    lines.push('');
    const ruleSets = new Map((context.ruleSets ?? []).map((set) => [set.scope.name, set]));
    lines.push(
      ...table(
        ['Repository', 'Path', 'Merges into', 'Checks', 'Rules'],
        repositories.map((repository) => [
          `\`${repository.name}\``,
          `\`${repository.path}\``,
          `\`${repository.defaultBranch}\``,
          repository.checks.length > 0 ? repository.checks.map((check) => check.name).join(', ') : 'none configured',
          rulesCell(ruleSets.get(repository.name), repository.packs),
        ]),
      ),
    );
    lines.push('');
    lines.push(
      `- A plan lists the repositories it touches in \`plan.yml\`, each with the \`base_sha\` its review starts from, and every ticket names the one it is built in with \`repository:\`.`,
    );
    lines.push(
      `- A feature's branch is \`${config.git.branchPrefix}<slug>\` in the hub and in each of those repositories. Commit code in the repository it belongs to, on that branch; commit plan and document changes here.`,
    );
    lines.push(
      `- \`${cli(context)} repos <slug>\` shows where the code stands in each one; \`--open <name>\` adds a repository the plan did not know about and opens its branch.`,
    );
    lines.push(
      `- Verify a ticket with \`${cli(context)} check --repo <name> --focus <path>\`; the commands run in that repository's directory.`,
    );
    lines.push(
      "- Each repository's rules are published scoped to its path, so they load for its files and no others. " +
        `They are researched with \`to-rules\`, and \`${cli(context)} rules\` says when one has fallen behind its code.`,
    );
    lines.push('');
  }

  if (config.checks.length > 0 || repositories.some((repository) => repository.checks.length > 0)) {
    lines.push('## Commands');
    lines.push('');
    const commands: [string, string][] = [
      [checkCommand(context), 'project checks (add `--focus <path>` per ticket)'],
      ...(repositories.length > 0
        ? ([[`${cli(context)} repos <slug>`, 'branch state per code repository']] as [string, string][])
        : []),
      [`${cli(context)} validate`, 'workflow contract and plans'],
      [`${cli(context)} guard`, 'contract, agent files, and documents'],
      [`${cli(context)} upkeep`, 'stale rules, documents, findings, dependencies'],
      [`${cli(context)} audit`, 'cross-document links, identifiers, decisions'],
      [`${cli(context)} reviews`, 'open blocking document findings'],
      [`${cli(context)} status`, 'delivery board'],
      [`${cli(context)} run <slug> --next`, 'next delivery-loop step'],
    ];
    const width = Math.max(...commands.map(([command]) => command.length));
    lines.push('```bash');
    for (const [command, comment] of commands) {
      lines.push(`${command.padEnd(width)}  # ${comment}`);
    }
    lines.push('```');
    lines.push('');
  }

  lines.push(...stackSection(packs.packs, context.profile ?? null));

  const skills = [...packs.skills].sort((a, b) => a.name.localeCompare(b.name));
  if (skills.length > 0) {
    lines.push('## Skills');
    lines.push('');
    // Driven by the role list rather than a fixed set of groups, so a pack
    // that adds a router or a review skill still appears here.
    for (const role of SKILL_ROLES) {
      const named = skills.filter((skill) => skill.role === role);
      if (named.length === 0) continue;
      const label = ROLE_LABEL[role].replace(/^./, (first) => first.toUpperCase());
      lines.push(`- **${label}:** ${named.map((skill) => `\`${skill.name}\``).join(', ')}`);
    }
    lines.push('');
    lines.push(
      'Only skills in the *implements a ticket* group may appear in a ticket\'s `skills` list; the validator enforces it.',
    );
    lines.push('');
  }

  lines.push(BLOCK_END);
  return lines.join('\n');
}

/**
 * Thin pointer block emitted into `CLAUDE.md` when another target already
 * emits the full managed block into `AGENTS.md`.
 *
 * Claude Code natively expands `@AGENTS.md`, avoiding duplicate instruction
 * text across both files while preserving any project-specific prose written
 * outside the managed markers.
 */
export function renderClaudePointerBlock(): string {
  return [
    BLOCK_START,
    '<!-- Generated by collab-swarm. Edit collab-swarm.yml, then run `npx collab-swarm sync`. -->',
    '',
    '@AGENTS.md',
    '',
    '- Claude Code sub-agents live in `.claude/agents/`; Claude Code path-scoped rules live in `.claude/rules/`.',
    BLOCK_END,
  ].join('\n');
}

/** Where a repository's rules come from, for the repositories table. */
function rulesCell(set: RuleSet | undefined, packs: string[]): string {
  const written = set !== undefined && (set.rules.length + set.skills.length > 0 || set.stack !== null);
  const parts: string[] = [];
  if (written) parts.push(`\`${RULES_ROOT}/${set!.scope.name}/\``);
  if (packs.length > 0) parts.push(`${written ? 'on ' : ''}${packs.join(', ')} baseline`);
  return parts.length > 0 ? parts.join(' ') : 'none yet';
}

/**
 * How a generated document tells a reader to run the CLI.
 *
 * The package name rather than the short `swarm` bin: these documents are read
 * in checkouts and containers that may have nothing installed, and `npx swarm`
 * resolves an unrelated package on the registry. Somebody who has installed it
 * can still type `swarm`; nothing here tells them to.
 */
export const cli = (_context: EmitContext) => INVOCATION;

export const checkCommand = (context: EmitContext) => `${cli(context)} check`;

/** Inserts or replaces the managed block, leaving everything else untouched. */
export function mergeBlock(existing: string | null, block: string, title: string): string {
  if (existing === null || existing.trim() === '') {
    return `# ${title}\n\n${block}\n`;
  }
  const start = existing.indexOf(BLOCK_START);
  const end = existing.indexOf(BLOCK_END);
  if (start >= 0 && end > start) {
    return existing.slice(0, start) + block + existing.slice(end + BLOCK_END.length);
  }
  return `${existing.trimEnd()}\n\n${block}\n`;
}
