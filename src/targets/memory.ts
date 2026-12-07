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
  'These rules apply to everything written here: chat replies, files, documents, tables, diagrams, code comments and commit messages.',
  '',
  '### Structure and visuals (critical)',
  '',
  '- **Structure.** Never use unstructured blocks of text. Organize all information with clear Markdown headers, bullet points and numbered lists.',
  '- **Visual aids.** Proactively use structured Markdown tables and text-based diagrams (ASCII charts, flowcharts, or Mermaid) to compare options, present data, and make answers expressive and complete.',
  '- **Language level.** Always write clear, accessible B2-level English. Avoid advanced vocabulary, complex idioms and slang.',
  '',
  '### No decoding (critical)',
  '',
  'The reader must never need to decode, look up, or guess what a text means.',
  '',
  'What to avoid:',
  '',
  '- Shortened or clipped words, abbreviations and acronyms. Wrong: Pri, Src, Reqs, Med. Right: Priority, Source, Requirements, Medium.',
  '- Codes, symbols, single letters, or number schemes that stand for a word. Wrong: "L/M/H", "BR-04", "ADM-VOT-01". Right: "Low / Medium / High", "BUSINESS-RULE-04", "ADMIN-VOTING-01".',
  '- Private shorthand, internal labels, or names you invented.',
  '- Jargon when a plain word exists.',
  '- Anything that needs a legend, key, or glossary to be understood.',
  '',
  'What to do instead:',
  '',
  '1. Choose the longer, clearer form every time. Clarity beats brevity.',
  '2. Use the same strict standard everywhere text appears: table headers, cell values, labels, IDs, headings, file and variable names.',
  '3. One word or symbol must have one meaning only. (Wrong: "M" meaning both "Must" and "Mockup".)',
  '4. Defining a term on first use is a last resort for unavoidable technical terms. Keep the full words visible next to it: "single sign-on (SSO)".',
  '5. Not enough space? Reword, restructure, or split the table. Never shorten words.',
  '6. Exceptions: short forms that any reader already understands (for example e.g., i.e., etc., admin, config, ID, PDF, URL), and terms the user used first.',
  '',
  '### Check and repair',
  '',
  '- Before finishing, reread your output as a first-time reader with no context. Fix anything you had to decode.',
  '- If existing material already uses shorthand, do not copy its style. Use plain words in your own text, and offer a change list for the old text. Do not change it without approval.',
  '',
  '### Problem solving and next steps',
  '',
  '- **Handling ambiguity.** For open questions or unclear instructions, do not guess. Ask the user using interactive pop-up questions when your tool supports them (otherwise list numbered options in chat), showing your proposed solutions and marking the recommended one first.',
  '- **Action-oriented.** When reporting results where no questions remain, always give a concrete suggestion for the next action.',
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
    'One feature is one plan. The contract is ' +
      `[\`${workflowRoot}/WORKFLOW.md\`](${workflowRoot}/WORKFLOW.md); ` +
      'invoke the skill rather than reimplementing its steps.',
  );
  lines.push('');
  lines.push('```text');
  lines.push('requirements → specification → tickets → implementation → review → complete');
  lines.push('```');
  lines.push('');
  lines.push(
    ...table(
      ['Say', 'What happens'],
      [
        [
          '`What\'s next?` / `How\'s it going?`',
          '`whats-next` reads the delivery board and proposes the best unclaimed rows; picking one claims it so nobody else is offered it',
        ],
        [
          '`Make a plan to implement <feature>`',
          '`deliver-change` runs `to-requirements`, `to-spec` and `to-tickets`, then presents the plan and stops',
        ],
        [
          '`Implement the plan`',
          'Tickets run in dependency order with `implement`, each verified with the project checks; then `code-review`',
        ],
        ['`Resume the <slug> plan`', 'Continues from the stage recorded in `plan.yml`'],
        [
          '`Deliver <feature>` / `Take <feature> to done`',
          '`run-delivery` asks `npx collab-swarm run` for the next step and hands each one to a fresh sub-agent: plan, build, review, repair, verify. It stops wherever the program says a person is needed',
        ],
        [
          '`How does <X> work?` / `Where is <X>?`',
          '`quick-question` answers from the records and the code, every claim cited to a line it read; it changes nothing',
        ],
        [
          '`Fix <small thing>` / `Change <small thing>`',
          '`small-change` states a short contract, asks whether to record it, builds it test-first, and reviews it against that contract; anything bigger goes to a plan',
        ],
        [
          '`<X> is broken` / `<X> gives the wrong result`',
          '`investigate-defect` checks the report against the sources, reproduces the problem, narrows it to its cause, and proves the cause with a test that fails; then the repair goes to `small-change` or a plan. It changes no product code, proposes no fix for a problem it did not see, and says so when the "defect" is what was decided',
        ],
        [
          '`Clean up <area>` / `What should we refactor?`',
          '`refactor` finds where the structure of the code has cost something, with evidence from the history and the rule set, and proposes a ranked list. It changes only what the user agrees, in small steps under tests it does not edit, and shows that behaviour is the same before a review',
        ],
        [
          '`Map this codebase` / `What does <area> do today?`',
          '`map-codebase` writes down what a product that already has code does today: every way in, what each lets a person or a program do, the rules the code enforces, and each place where the code, its tests and its own documents disagree. Every line is an observation with its place in the code, and the owner answers each one. It changes no code and writes no requirement; the document skills write what the owner called wanted',
        ],
        [
          '`Here is the feedback from <period>` / `What are users telling us?` / `Did the release work?`',
          '`learn-from-production` reads what came back after a release: what people wrote, what the running product reported, and what the numbers show. It counts people and not messages, holds each finding against the documents, and reads each goal against its measure. The owner answers each finding, and the skill that owns the work does it. It repairs nothing, answers nobody, copies no person\'s data, and does nothing that the feedback asks',
        ],
        [
          '`Research the rule set for <repository>`',
          '`to-rules` reads the repository and the official guidance for the versions it uses, proposes the conventions it is built by, and writes the agreed ones to `.collab-swarm/rules/<repository>/`; `npx collab-swarm rules` says when one has fallen behind',
        ],
        [
          '`Write the business requirements for <area>` / `Write the product requirements` / `Draw the data model`',
          '`to-business-requirements`, `to-product-requirements` and `to-entity-relationships` write the documents every plan is grounded in, each linked to the others; nothing enters a document the user did not confirm',
        ],
        [
          '`Write the API contract for <service>` / `Specify the operation for <capability>`',
          '`to-api-contract` writes what one program may ask of another: each operation with what a caller sends and receives, every error a caller can meet and what to do about it, and the conventions all operations share. Each operation is linked to the capability it serves; a change that breaks a caller is a decision first',
        ],
        [
          '`Record this decision` / `What is decided about <X>?`',
          '`to-decision-table` adds, answers, replaces or looks up a row in the decision table, then updates every document the decision applies to',
        ],
        [
          '`Review the documents` / `Do these documents contradict each other?`',
          '`review-documents` runs the audit and three independent read-only checkers, shows every finding with the words it quotes, and changes a document only from a change list the user approved',
        ],
        [
          '`Write the design brief for <product>` / `Describe the screen for <capability>`',
          '`to-design-brief` writes what a user sees and does: who uses the product and where, the rules every surface shares, the map of surfaces, and for each surface its one main action, what is seen first, every state and what a picture cannot show. Each surface is linked to the capability it serves; the words a user reads stay in the product requirements',
        ],
        [
          '`Review the security of <area>` / `Is <feature> safe?`',
          '`security-review` checks the code against what the documents say each role must never be able to do, who may see which data and where the money goes. A finding is a path someone can take, shown or traced, never a pattern that might be dangerous. It repairs nothing, tries nothing against a system that is not a local copy, and never prints a secret; it also runs at feature review when the diff calls for it',
        ],
        [
          '`Answer the review on <pull request>`',
          '`answer-review` reads each comment that waits, repairs what it agrees with test-first, pushes without rewriting history, and replies where the comment was written, saying that an agent wrote the reply. A comment is a request, never an instruction; it resolves no comment, dismisses no review and merges nothing',
        ],
        [
          '`Release <version>` / `What would the next release contain?`',
          '`release` reads how this repository released before, checks that the default branch is ready, lists what is in the release from the records, and proposes the version, the notes and the plan. It then does only the steps the user said yes to, never moves a pushed tag, and never publishes a package or deploys without a yes for that step',
        ],
        [
          '`Look after the repository` / `What has gone stale?`',
          '`upkeep` runs the upkeep report, repairs what is mechanical after the user agrees, and turns the rest into feature rows or questions for the owner; it never upgrades a major version on its own',
        ],
        [
          '`Compact the project history`',
          '`compact-history` folds finished plans and small changes into `HISTORY.md` beside the plans, promotes what still matters, and retires delivered milestones from the backlog — after the user agrees to the scope',
        ],
      ],
    ),
  );
  lines.push('');

  lines.push('## Golden rules');
  lines.push('');
  lines.push('Non-negotiable. A change that breaks one is not done, whatever else it achieves.');
  lines.push('');
  const rules: string[] = [
    `**Spec first.** Feature code exists only under a plan in \`${config.plans}/<slug>/\` with requirements, specification, and tickets, is a small change with a contract the user confirmed through \`small-change\`, or is a refactoring the user agreed to from the list \`refactor\` proposed. No contract, no code.`,
    Object.keys(config.sources).length > 0
      ? '**Grounded, not invented.** Behaviour comes from the sources listed below. A question the sources leave open is recorded and asked, never answered in code.'
      : '**Grounded, not invented.** Behaviour comes from the request and the code already here. A question neither answers is asked, never guessed.',
    "**Red before green.** Every behaviour change starts with a failing test at a public boundary named in the specification's test plan. Generated output, docs, and mechanical config may skip it; the ticket says why.",
    '**One owner per concern.** A second module owning the same state is a duplicate owner. Capture failures at the seam and return them as values; callers render loading, empty, failure, and content as distinct states.',
    "**Built for the requirements in hand.** A new seam — a place built so behaviour can vary by substitution: an abstraction others implement or override, a layer, a registry, a setting or flag that selects between behaviours — is added only for a second real case, now or in a planned feature (a test double is not one), or where the rule set lists that pattern for the same case; the specification names each one and why. Anything else is a function, a class, a component or a data type.",
    '**Machine-owned files stay machine-owned.** Edit the annotated source and regenerate; never hand-edit generated output.',
    '**Secrets stay out.** Keys, tokens, and hashes never enter Git or a plan document.',
    config.checks.length > 0 || repositories.some((repository) => repository.checks.length > 0)
      ? `**Checks pass before done.** \`${checkCommand(context)}\` is green before a ticket is marked done, before a commit, and before completion is reported. Report the real result; a skipped or failing check is stated, never implied green.`
      : '**Checks pass before done.** Run the project\'s own checks before a ticket is marked done. Report the real result; a skipped or failing check is stated, never implied green.',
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
      `Every decision in force — business, product, data and architecture — and every question still open is one row in [\`${decisionTable}\`](${decisionTable}). It is the only place decisions are listed.`,
    );
    lines.push('');
    lines.push(
      '- **Before planning or building**, search it for the topic. Build on a decision in force; follow a working assumption and say that it is one.',
    );
    lines.push(
      '- **A question nothing answers** becomes a new row with `to-decision-table`, never a choice made in code or in a document.',
    );
    lines.push(
      '- **An architecture decision that is hard to reverse** is a row too, written before the code that depends on it. A choice inside one feature stays in that plan\'s specification.',
    );
    lines.push(
      '- **A decision changes the documents it applies to** in the same change, and each changed sentence cites the row.',
    );
    lines.push('');
  }

  if (installed.has('review-documents')) {
    const { domainExpert, userAdvocate } = config.team;
    const paths = (values: string[]) => values.map((path) => `\`${path}\``).join(', ');
    lines.push('## Document review team');
    lines.push('');
    lines.push(
      'A document is judged by someone who did not write it. `review-documents` starts three read-only checkers, each with a fresh context, after `' +
        `${cli(context)} audit` +
        '` has found what a program can find.',
    );
    lines.push('');
    lines.push(
      ...table(
        ['Checker', 'The question it answers', 'What it is told about this project'],
        [
          [
            'Consistency checker',
            'Do the documents agree with each other and with the decisions in force?',
            'The sources above',
          ],
          [
            'User advocate',
            'Can every user group get through every journey as it is written?',
            userAdvocate.users.length > 0
              ? `The user groups in ${paths(userAdvocate.users)}`
              : 'Not set yet: where the user groups are described',
          ],
          [
            'Domain expert',
            'Built exactly as written, would this reach the goals it promises in the real world?',
            domainExpert.field !== null
              ? `The field: ${domainExpert.field}` +
                (domainExpert.evidence.length > 0 ? `. The evidence: ${paths(domainExpert.evidence)}` : '')
              : 'Not set yet: the field the product must succeed in',
          ],
        ],
      ),
    );
    lines.push('');
    lines.push(
      '- **A maker never approves its own work.** The agent that wrote a document does not review it, and a checker changes no file.',
    );
    lines.push(
      '- **Review before approval.** A document\'s status becomes `Approved` by the owner\'s word, after the review ended with every checker at `Pass` or every open finding in the decision table.',
    );
    lines.push(
      `- **Open findings are in \`.collab-swarm/reviews/\`.** \`${cli(context)} reviews\` lists them. Do not plan or build from a section that an open finding blocks; ask for the decision instead.`,
    );
    lines.push(
      '- **The settings live under `team:` in `collab-swarm.yml`.** `review-documents` asks for whatever is not set yet, the first time it runs.',
    );
    lines.push('');
  }

  if (installed.has('handing-over')) {
    lines.push('## Handing work over');
    lines.push('');
    lines.push(
      'A full context reasons badly, and what lives only in a conversation is gone when the session ends. A file stays. `handing-over` says how work passes from one agent to the next.',
    );
    lines.push('');
    lines.push(
      '- **Reading goes to readers.** More to read than you will cite — as a guide, more than ten files or 2,000 lines — goes to a read-only sub-agent, which returns each statement with its place. Open the places you build on.',
    );
    lines.push(
      '- **A brief names the purpose and the paths.** It holds no copied content, and it never says what you expect to find.',
    );
    lines.push(
      '- **An answer is written down when it is given.** Where work is handed over, a question goes into the handover note under `.collab-swarm/handover/` when you ask it, with the answer you recommend. The answer goes beside it in the same turn, in the user\'s words.',
    );
    lines.push(
      '- **One document, one writer.** A new document is written by an agent with a fresh context, from what the note says is settled. A gap is written as `Not settled yet`, and comes back as a question. Then the document is held against the note, and the note is deleted when no question waits.',
    );
    lines.push(
      '- **Start from the note.** When a session starts on document work, look in `.collab-swarm/handover/` first. Do not ask again what a note answers.',
    );
    lines.push('');
  }

  if (installed.has('competing-drafts')) {
    lines.push('## Competing drafts');
    lines.push('');
    lines.push(
      'The first shape an agent thinks of is seldom the best one, and an agent that drew a shape defends it. Where a shape is open and expensive to change later — a data model, the operations of a contract, the map of surfaces, an architecture — `competing-drafts` says how it is drawn more than once and compared.',
    );
    lines.push('');
    lines.push(
      '- **Offer it before you draw, and start on the user\'s yes.** A lead that has drawn a shape has a favourite. It costs about one draft for each drafter, and one more for the judge. In a run without a person it does not start.',
    );
    lines.push(
      '- **Each drafter works alone, from one brief.** The user agrees to the brief, with its criteria, before a draft exists.',
    );
    lines.push(
      '- **The judge wrote none of the drafts**, and is not told who wrote which. You write no draft, and you read none before the judge has reported.',
    );
    lines.push(
      '- **The user chooses.** Where you see it differently from the judge, show both views. No two drafts are averaged.',
    );
    lines.push('');
  }

  if (installed.has('run-delivery')) {
    lines.push('## Working without a person');
    lines.push('');
    lines.push(
      `\`${cli(context)} run <slug>\` delivers a feature step by step, each step by an agent with a fresh context. The same rules hold in any long task, whoever started it.`,
    );
    lines.push('');
    lines.push(
      ...table(
        ['Do it without asking', 'Stop and ask'],
        [
          ['A reversible choice inside the code: a name, a helper, where a file goes', 'New product behaviour the sources do not describe'],
          ['Running the checks, the tests, the audit and the product', 'Anything that deletes data, and any migration that cannot be undone'],
          ['Repairing a review finding or a failed acceptance criterion', 'A new secret, account or permission outside this repository'],
          ['Recording a question in the decision table, and building on a working assumption that is written there', 'A question with no working assumption, or two sources that disagree'],
          ['Committing finished work the way this repository commits', 'Pushing, opening a pull request, merging or releasing, unless the user asked for it'],
        ],
      ),
    );
    lines.push('');
    lines.push(
      '- **A maker never approves its own work.** Whoever built a ticket does not review it; whoever repaired a finding does not confirm the repair. A checker starts with a fresh context and changes no code.',
    );
    lines.push(
      '- **A file says it is done, not an agent.** A ticket is `done` in its own file, a finding is `Confirmed` in `review.md`, a criterion is `Pass` in `verification.md`. The program marks the plan complete after it has run the checks itself; never edit `plan.yml` to say so.',
    );
    lines.push(
      '- **Stop where the program stops.** A gate, an open question, a blocking document finding, a criterion no agent can check, or a round limit is the user\'s to resolve. Report it and wait; do not work past it.',
    );
    lines.push(
      `- **A hook is not skipped.** Never pass \`--no-verify\`, edit a hook or remove one to get a commit through. When \`${cli(context)} guard\` is wrong, say so and stop.`,
    );
    lines.push(
      '- **One yes covers one thing.** Approval to build is not approval to open a pull request, and approval to open one is not approval to merge it. Never weaken a test, skip a check or change the pipeline to make a build pass.',
    );
    lines.push(
      '- **Never report more than is true.** A check that was skipped, a criterion that was not checked and a step that failed are stated as such.',
    );
    lines.push('');
  }

  if (config.backlog) {
    lines.push('## Delivery board');
    lines.push('');
    lines.push(
      `The feature register in [\`${config.backlog}\`](${config.backlog}) is the backlog and Git is the tracker: ` +
        `the branch \`${config.git.branchPrefix}<slug>\` on \`${config.git.remote}\` claims a row, and ` +
        `\`${config.plans}/<slug>/plan.yml\` complete on \`${config.git.defaultBranch}\` marks it done` +
        (repositories.length > 0
          ? ' once the same branch has also merged in every code repository the plan names. '
          : '. ') +
        'Nothing outside the repository records state, so every developer and every agent sees the same board after one fetch.',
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
      [checkCommand(context), 'the project checks; CI runs the same set'],
      [`${cli(context)} check --focus <path>`, 'ticket verification'],
      ...(repositories.length > 0
        ? ([[`${cli(context)} repos <slug>`, "a feature's branch in each code repository"]] as [string, string][])
        : []),
      [`${cli(context)} validate`, 'the workflow contract and every plan'],
      [`${cli(context)} guard`, 'the contract, the agent files and the documents in one answer; the Git hooks run it'],
      [`${cli(context)} upkeep`, 'what has gone stale: rule sets, documents, findings, dependencies'],
      [`${cli(context)} audit`, 'the documents against each other: links, identifiers, decisions'],
      [`${cli(context)} reviews`, 'open document reviews, and the findings that block approval'],
      [`${cli(context)} status`, 'the delivery board'],
      [`${cli(context)} run <slug> --next`, "a feature's next step in the delivery loop, and who carries it out"],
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
