# Backlog format

The file at `backlog:` in `collab-swarm.yml` is Markdown a team edits by hand, and a parser reads. Everything below is what the parser requires; prose, tables and sections beyond it are free. Start from [the template](../../workflow/templates/backlog.md).

## Document shape

```markdown
# <Project> delivery plan          — how the board reads this file
## Where the project stands        — what is already built, so sizes mean something
## Delivery principles             — the few rules every row obeys
## Human gates                     — one section per gate, then the gate tracker
## Decisions                   — a link to the decision table, which holds every one
## Milestones and feature register — one heading and one table per milestone
## Dependency graph                — the chains and the cross-lane hand-offs, at a glance
## Risks                           — what would break the order, and the mitigation
## Maintaining this plan           — what to update the day it changes
```

Sections are keyed by the reader's need, not by the parser: only the milestone headings and the table kinds are read. The template seeds the gates and the register; the rest is added as the project grows enough to need it.

## Identifiers

A milestone, a gate and a decision each have an identifier in full words, so a first-time reader knows what it names:

| It names | Write | Also read, as the same row |
| --- | --- | --- |
| A milestone | `MILESTONE-2` | `Milestone 2`, `M2` |
| A gate | `GATE-3` | `Gate 3`, `G3` |
| A decision or open question | `DECISION-9` | `Decision 9`, `D9` |

The short forms are read so that an older plan keeps working. Write the full form in new text, and use one spelling for one row.

## Milestone headings

```markdown
### MILESTONE-2 · Discovery (weeks 9–14)
```

A heading of two to four `#` that starts with a milestone identifier opens a milestone. The rest of the line is its name, after an optional separator (`·`, `:`, `—`, `-`), with one trailing parenthetical dropped — that heading is read as `MILESTONE-2 Discovery`. Every register table must sit under one of these; a table under any other heading belongs to no milestone and sorts ahead of the first one.

## Feature register

```markdown
| Slug | Title | Sources | Owner | Size | Depends on |
| --- | --- | --- | --- | --- | --- |
| `pin-sign-in` | Sign in with a mobile number and PIN | docs/product-requirements/sign-in.md, *Sign in with a PIN* | Developer 1 | Medium | `app-shell`, GATE-3, DECISION-9 |
```

Columns are matched by header name, so they may be renamed and reordered. `Slug` and `Title` are required; the rest are optional and each accepts aliases:

| Column | Aliases accepted | Read as |
| --- | --- | --- |
| Slug | id, feature, key | the plan directory and the branch name |
| Title | name, summary, description, outcome | one sentence naming the outcome a user gets |
| Sources | source, prd, prd/figma, spec, refs, references | where the behaviour is written, by path and heading |
| Owner | lane, assignee, dev, who, team | the lane, matching a name in `lanes:` |
| Size | estimate, points, effort | `Extra small`, `Small`, `Medium`, `Large`, `Extra large`; the short codes `XS`, `S`, `M`, `L`, `XL` are read too |
| Depends on | depends, dependencies, blocked by, waits on, needs | everything the row waits for |
| Repositories | repository, repos, repo, codebases, codebase | in a hub, the code repositories the row's work lands in, by their names under `repositories:` |

The slug cell is kebab-case, normally in backticks. `Depends on` mixes three kinds of blocker in one cell, each resolved differently:

- **`` `other-slug` ``** — another row, freed when its plan is complete on the default branch, or listed as delivered in the delivery history there. The slug may name a row `compact-history` has since retired; it stays done. Backticks are what mark it as a slug.
- **`GATE-<number>`** — a human gate, freed when the tracker's status stops saying `open`.
- **`DECISION-<number>`** — a question in the decision table, freed by an answer or by a recorded working assumption.

A slug must be able to become done: another row, a plan under the plans directory, or a `delivered` or `superseded` row in the history. `validate` reports any other — a misspelling, a deleted row, a dropped one — because the row naming it would stay blocked for good.

The phrase *every earlier feature* (or *all features*) in that cell expands to every row in an earlier milestone, which is how a release-readiness row waits for the whole backlog without listing it.

In a hub, a `Repositories` cell such as `` `api`, `participant` `` lets `claim` open the feature's branch in each of them at once; the specification can add more later. Every name must be configured under `repositories:` in `collab-swarm.yml`, and `validate` reports one that is not. A row whose code lands in a repository is done only once its branch has merged there.

Add no status column: a row's state is derived from Git — claimed by a branch, done by a complete plan on the default branch or a delivered row in the history — and a hand-maintained status cell only contradicts it.

## Gate tracker

```markdown
| Gate | Owner | Blocks | Status | Closed on |
| --- | --- | --- | --- | --- |
| GATE-4 Firebase projects for each flavor | Developer 1 | The end of MILESTONE-0 | closed | 2026-09-11: four flavors registered; residual work rides a deferred ticket |
| GATE-2 Customer API contract | Backend | Live adapters from MILESTONE-2 on | decided: mock-first, one deferred connection ticket per row | 2026-09-08 |
```

Any table with a `Gate` column is read as the tracker. The cell carries the identifier and the gate's title; `Owner` and `Status` are read, the rest is for the reader.

**Status is the switch.** Empty or starting with `open` blocks every row naming the gate. Anything else — `closed`, `decided: …` — does not. A gate named by a row but absent from the tracker blocks, because nobody has said otherwise.

Write each gate's steps above the tracker, under its own heading, so the owner can act without asking what "closed" means.

## Decisions

The delivery plan holds no decisions. Every decision and every open question is one row in the decision table — the file at `sources: decisions:` in `collab-swarm.yml` — written with `to-decision-table` in the [decision table format](../to-decision-table/DECISION-TABLE-FORMAT.md). The plan's `Decisions` section is one sentence that links to it.

A feature row waits for a question by naming it in `Depends on`. The board frees the row when the question is answered, or when it carries a working assumption, and says which of the two it was.

A plan written before the decision table had a file of its own may still hold a `Decision` table and a `Working assumptions` table. The board still reads them, and merges them with the decision table, so a question settled in either is settled. Two places to look is one too many: offer to move those rows with `to-decision-table`, and move them only when the user agrees.

## Reserved column names

A table is classified by its headers before its rows are read: a `Gate` column makes it the gate tracker, a `Decision` or `Question` column makes it a decisions table. Keep those words out of the feature register's headers, or its rows disappear from the board.

## Keep out

Secrets and credentials, ticket numbers from an external tracker, revision tables and changelogs (Git is the history), per-row status columns, and any restatement of how a feature is planned and built — that contract lives in `WORKFLOW.md` and has to stay true in one place.
