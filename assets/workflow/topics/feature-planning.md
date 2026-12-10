# Feature Planning and Implementation

Part of the [workflow contract](../WORKFLOW.md). Covers where features start, plan layout, sources of truth, specification, tickets, and implementation.

## Where features come from

The backlog is one Markdown file — `backlog:` in `collab-swarm.yml` — holding the milestones, the feature register and the human gates. The questions a row waits for are rows in the [decision table](../DOCUMENTS.md), a file of its own that lists every decision the project has made. The backlog is the swarm's queue: a row is claimed by a branch, done when its plan is complete on the default branch — or, once compacted, listed as delivered in the [history](small-and-maintenance.md#compacting-history) there — and, in a [hub](rule-sets-and-repositories.md#code-repositories), once its code has merged in every repository the plan names; it is never offered while a dependency, an open gate or an unanswered decision stands in its way. `to-backlog` writes and reorders it from the project's sources, ordered by dependency and cut so every lane has work; `whats-next` reads it.

A row is planned from the [sources](#sources-of-truth), so a capability no source describes is shaped before it is registered: `new-feature` researches what exists, interviews until the behaviour is settled, writes the product, design and API documents, and hands the rows to `to-backlog`. The documents themselves — business requirements, product requirements, the entity relationship document and the decision table — each have a skill that writes them and a fixed way of linking to the others: see [project documents](../DOCUMENTS.md). Before a document is approved, `review-documents` has it [judged by checkers who did not write it](document-review.md#review-before-approval). A change to behaviour a source already describes skips that and goes straight to a plan.

A product that already has code and no documents starts with `map-codebase`. It writes down [what the code does today](document-contracts.md#a-product-built-before-its-documents): every way in, what each lets someone do, the rules the code enforces, and each place where the code, its tests and its own documents disagree. The owner answers each line, and only what they call wanted goes on to the document skills. It changes no code and writes no requirement.

A product that real people use sends something back: messages, error reports, numbers. `learn-from-production` reads it [after a release](releases-and-feedback.md#after-a-release), counts it, and holds each finding against the documents. The owner answers each finding, and what they call work comes back here as a defect, a question, a wish or a row.

Not every change is a feature. A fix, a tweak, or a copy or configuration change that fits one ticket is a [small change](small-and-maintenance.md#small-changes): no row, no plan, and a short contract instead. A problem whose cause nobody knows yet is a [defect](small-and-maintenance.md#defects): it is investigated before anything is changed. A change to how delivered code is built, with no change in what it does, is a [refactoring](small-and-maintenance.md#refactoring).

## Package

One feature plan lives at `<plans>/<feature-slug>/`, where `<plans>` is the `plans:` directory in `collab-swarm.yml` (`.docs/changes` by default):

```text
.docs/changes/password-recovery/
├── plan.yml
├── requirements.md
├── specification.md
└── tickets/
    ├── request-reset-email.md
    └── handle-reset-result.md
```

Use a short kebab-case feature slug. Reuse an existing open plan when it describes the same outcome. Create another plan only for a distinct outcome.

`plan.yml` records where work should resume. `deliver-change` owns its stage and status and each ticket's status. The content skills own their Markdown files.

## Flow

The normal path is:

```text
requirements → specification → tickets → implementation → review → complete
```

Planning is one uninterrupted pass:

1. `to-requirements` grounds the feature in the project's configured sources.
2. `to-spec` decides how the current codebase will implement it.
3. `to-tickets` splits it into small vertical outcomes.
4. `deliver-change` presents the complete plan in [plain names](plain-names.md#plain-names).

When the user asked only for a plan, stop after presenting it. "Implement", "proceed", or an equivalent instruction starts implementation. A material product ambiguity blocks planning; a local technical choice does not.

Implementation follows the ticket order and dependency names:

1. Mark the next unblocked ticket `in-progress`.
2. Use `implement`, which applies TDD and the concern skills the ticket names, through the pack's router when it has one.
3. Run the [project checks](delivery-loop.md#project-checks) with a ticket-focused test path.
4. Mark the ticket `done` only after its behaviour and checks pass.
5. After all tickets are done or deferred, review the full feature diff with `code-review`, and with every review-role skill an installed pack adds, for the surfaces that changed.
6. Repair blocking findings and run the full [project checks](delivery-loop.md#project-checks).
7. Mark the plan complete and report the delivered behaviour, review result, and commands run.

Use the current checkout unless the user or repository policy asks for another branch or worktree. Parallel ticket work is optional and requires independent tickets; it is not part of the default path.

## Sources of truth

Requirements contain product facts, not implementation design. Where those facts live is declared under `sources:` in `collab-swarm.yml`; read that list first, then read the sources it names.

A source is cited by path and heading, never summarised from memory. For each source kind:

- **business** — why the project exists, the business rules and the priorities. Cite the identifier of each rule or requirement a feature must obey, such as `BUSINESS-RULE-04`.
- **product** — the behaviour the feature must have, and how it will be judged. Cite the file and heading.
- **data** — the entities, their fields and how records are related. Cite the entity heading.
- **design** — which screens or components a surface must match. An index is a map to the design tool, not a substitute for the design: open the linked node during implementation or review when visual or interaction detail matters. When `mockups:` is configured in `collab-swarm.yml` (`html` or `figma`) and the feature impacts the UI, use `align-mockups` if mockups contradict the domain documentation — never guess which side is right, update HTML/CSS/JS mockups only after alignment and approval, and never edit Figma files.
- **api** — the operations, payloads and error cases the feature works with. Cite each one and where it came from, whether a local contract file or a connected server.
- **domain** — the words to use in code, tests and plans. Add a term before inventing one.
- **map** — what the code does today, where no document says it yet. A row is an observation, not a requirement: plan from a row the owner answered `Wanted`, and ask about a row that is still `Seen`.
- **feedback** — what came back from real use, counted. A finding is evidence, not a requirement: plan from the document or the decision it led to, and cite the finding as the reason.
- **decisions** — the decision table: every decision in force, every open question, and the working assumptions standing behind them. It is the one place decisions are listed — business, product, data and architecture alike — so read it before planning and before building.

How the business requirements, the product requirements, the entity relationship document and the decision table link to each other, and which skill writes each, is [project documents](../DOCUMENTS.md).

A project declares the kinds it has, and a kind with no counterpart here is omitted rather than stubbed. A service that renders nothing declares no design source and lists the operations and events it exposes as its interfaces; an app that calls a contract it does not define declares `api` and never edits it.

**Read or owned.** `owned: true` marks a contract this repository *defines*: a feature extends it as part of delivery, and an operation or surface it lacks is the work itself, added here and cited by everything downstream. Every other source is *read*: the contract is taken as given, and something the feature needs but the contract lacks is a gate — planned around with a stand-in and one deferred ticket, never invented. The same `api:` source therefore means opposite things to the service that defines it and the app that calls it, and this flag is what tells them apart. It belongs on a contract a feature reads or extends; the project's own registers — the product documents, the vocabulary, the decisions — are written here whoever else reads them, so they carry no flag, and `validate` reports one that does.

A source marked `required: true` must be read before planning proceeds. A project that declares no sources plans from the user's request and the code already present, and says so. Where more than one feature will be planned that way, `map-codebase` first writes down what that code does, so that each plan starts from the same record and not from its own guess.

Write acceptance criteria as named, observable statements. Names such as **Unknown email privacy** are useful to humans and can be linked from tickets. A plan names its criteria rather than numbering them. Where a source document gives a rule or a requirement an identifier in full words, such as `ADMIN-VOTING-01`, cite it beside the heading.

If a required source is missing or contradictory, write the question under `Constraints and open questions`. When the decision table records a working assumption for that question, plan on the assumption, mark the affected criteria as assumed with the decision id, and continue; otherwise stop before technical planning. Mark unrelated concerns `Not applicable` with a short reason.

## When the sources change

Product, design and contract documents keep moving after the backlog is cut and after plans are written. Two records make a change traceable to the work it reaches: every register row cites its sources, and every plan records the commit its requirements were read from as `sources_sha` in `plan.yml`.

- **The backlog is reconciled from the impact.** `npx collab-swarm impact` diffs the sources since the delivery plan was last committed — when it last agreed with them — and matches each changed section against the rows' `Sources` cells. It sorts the rows it reaches by what they have already done, and lists the changes no row cites. `to-backlog` works from that list.
- **Done stays done.** A delivered row whose sources changed is never reopened or renamed: the changed behaviour is a new row that depends on it, and `compact-history` later records the original as superseded by it.
- **A plan in flight is revised, not finished against stale requirements.** `validate` warns when a source the plan cites has changed on the default branch since its `sources_sha`. The plan merges the default branch, returns to requirements, revises what the changed sections touch, and records the new `sources_sha`. Whether a plan the change makes pointless is dropped instead is the user's call.
- **Not started is free to change.** A row nobody has claimed is revised, resequenced or retired outright.

A change to a source no row cites is either new work or a document the cited ones must absorb first — a business requirement the product documents have not caught up with yet is reconciled into them before any row moves.

## Specification

The specification turns requirements into engineering decisions. It covers only relevant concerns: domain boundaries, data and integration mapping, dependency graph and lifetimes, state and concurrency, failure behaviour, interface and interaction, security, observability, performance, accessibility, localization, migration, and rollback. A concern an installed pack owns is decided in that pack's vocabulary.

The `Test plan` names the public boundaries where behaviour will be tested. These are ordinary interface or feature names, not seam identifiers. If implementation exposes a product ambiguity, return to requirements. If it exposes a materially different architecture choice, update the specification before continuing.

## Tickets

A ticket is a vertical outcome that fits one focused agent context. Its filename is its descriptive slug. Frontmatter contains only title, status, dependencies, and applicable skills.

Tickets link to named requirements and specification sections where useful. Each ticket states:

- the behaviour to deliver;
- the relevant requirements;
- implementation constraints;
- tests and checks;
- a concrete done condition.

Dependencies use ticket slugs. The graph must be acyclic, and a ticket starts only when its dependencies are done. Prefer a short sequential list over an elaborate graph unless the feature is genuinely parallel.

`skills` may name only skills whose role is *implements a ticket*. `npx collab-swarm packs` lists them, and the validator rejects any other name — a coordinator, a router, a review skill and a reference skill are each reached another way, not by scheduling them.

A ticket that waits on an external gate the feature can ship without (an API another team owes, a third-party account) is `deferred`, with a `## Deferred` section naming what it waits for and who owns it. Deferred tickets do not block review or completion and are reopened as `planned` when the gate closes. `blocked` is for a ticket that stops the feature until the user decides; it records the decision it needs under `## Blocked`.

## Implementation

Changed behaviour starts with a failing test at a public boundary named in the specification's test plan. Use `tdd` for the loop, and the smallest set of concern skills each slice needs.

Which concern skills exist depends on the installed packs. Read the ticket's `skills` list, and consult `npx collab-swarm packs` when a slice touches a concern the ticket did not anticipate. Generated files remain machine-owned: change the annotated source, then regenerate.

A pack with several concerns ships a **router**: one skill that reads the ticket and selects the smallest applicable set for each slice, so a ticket touching only error handling never loads the navigation skill. Where a router exists, `implement` uses it once per slice instead of reading every concern skill the pack ships. A router is never named in a ticket; nor is a review skill. Only ticket-role skills are.

When `mockups:` is configured in `collab-swarm.yml` and a ticket impacts the UI, compare the relevant mockup screens and states against the requirements and domain documentation before building. If a contradiction appears, stop and run `align-mockups` to report it and ask the user to align both sides (conflicts may come from mockup inconsistency or outdated domain documentation). Agents update local HTML/CSS/JS mockups only after alignment and approval, and never edit Figma files. Skip mockup alignment for tickets that do not impact the UI.
