# Comparison format

One comparison has one folder: `.collab-swarm/drafts/<name>/`. It holds the brief, one file for each draft, and the comparison. They are working files. The folder is deleted when the chosen shape is written into its document or its specification.

```text
.collab-swarm/drafts/data-model-booking/
  brief.md        — the contract of every drafter, and what the judge compares by
  draft-a.md      — one draft, in the form of the drafter's rules
  draft-b.md
  comparison.md   — who was told what, the judge's report, the user's choice
```

## The brief

```markdown
# Brief: <the question>

## Purpose          — what the shape is for, and which document or specification it goes into
## Fixed            — what every draft must keep, each line with its origin
## Free             — what a drafter decides
## Open             — what nobody has decided yet, and the shape must live with
## Criteria         — what a good answer does, three to six, each with its origin
## Places to read   — the files a drafter opens, and what for
## Form of a draft  — the form the shape must have
```

### An example

```markdown
# Brief: which entities hold a grooming appointment, and how do they belong together?

## Purpose

The data model of the grooming area. It goes into docs/entity-relationships.md, and the API contract will be written from it.

## Fixed

- A groomer grooms one dog at a time. (docs/business-requirements/grooming.md, BUSINESS-RULE-21)
- Every appointment needs a deposit, and the deposit is taken off the price. (DECISION-14)
- A customer may move an appointment, and the deposit moves with it. (docs/business-requirements/grooming.md, BUSINESS-RULE-28)

## Free

- Which entities there are, what identifies each, and how many of one belong to how many of another.
- Where the deposit lives, and which states an appointment has.

## Open

- May a customer move an appointment, and until when? Working assumption: no. (DECISION-19)

## Criteria

| Number | A good answer | Origin |
| --- | --- | --- |
| 1 | An answer of yes to DECISION-19 adds to the shape, and changes no entity that is there | DECISION-19, under `Open` |
| 2 | An hour cannot be given to two customers by the shape itself, not by a check in code | docs/business-requirements/grooming.md, GOAL-2 |
| 3 | Every state of an appointment has one cause and one role that may cause it | docs/product-requirements/grooming.md, "Appointments" |

## Places to read

| Place | What it holds | Read it for |
| --- | --- | --- |
| docs/entity-relationships.md, "Order" and "Payment" | The entities the shop already has | The names and the types that are in use |
| docs/domain-vocabulary.md | The words of the project | The names of the entities |

## Form of a draft

One Mermaid `erDiagram` with entities and relationships only, and a table under it that says each line in words. One `stateDiagram-v2` for the appointment, with the same changes as a table.
```

### The rules of the brief

- **`Purpose`** is two sentences. A drafter who reads nothing else knows what the shape is for.
- **`Fixed`** holds lines that are settled: from the handover note, from a document, from the decision table, from the rule set. Each ends with its origin. A line with no origin is not fixed. Each is a line that a draft in the form below can show.
- **`Free`** is written in words. It names what a drafter decides, and it proposes no answer.
- **`Open`** holds the open rows of the decision table that touch the shape, each with its working assumption and its row. Where there is none, it says "Nothing". A drafter answers none of them.
- **`Criteria`** has three to six rows. Each can be checked against a draft, and each names where it comes from. No criterion repeats a fixed line: a fixed line is kept or broken, and a criterion is met more or less.
- **`Places to read`** names a path with a heading, a row or a line.
- **`Form of a draft`** is the form the document will have for this shape.
- **The brief holds no lean, no answer you expect, no secret and no person's data.**

## The comparison

```markdown
# Comparison: <the question>

| Item | Value |
| --- | --- |
| Work | The data model of the grooming area, for `to-entity-relationships` |
| Brief agreed | "Yes, three drafts", 3 December 2026 |
| Chosen | Not yet |
| Started | 3 December 2026 |

## Drafters

| Draft | Lean | Model | State |
| --- | --- | --- | --- |
| A | The smallest | Not chosen | Written |
| B | Open to change | Not chosen | Written |
| C | Closest to what exists | Not chosen | Returned nothing |

## The judge's report

The report, as the judge gave it. A row that you corrected against a draft says so.

## Shown to the user

The date, and the questions that were asked, each with the answer you recommended. Then each place where you saw it differently from the judge, with your reason.

## The choice

| Item | Value |
| --- | --- |
| Base | Draft B |
| Parts taken | The state "moved" from Draft A |
| Left out | The mark for a regular customer of Draft B: the owner decides each time (DECISION-22) |
| Decision row | DECISION-21 |

## Where this stands

| Step | State |
| --- | --- |
| Brief | Agreed |
| Drafts | Two written, one missing |
| Judge | Reported |
| Shown to the user | Not yet |
| Choice | Not yet |

Next: "Go on with the comparison in `.collab-swarm/drafts/data-model-booking/`."
```

### The rules of the comparison

- **`Brief agreed`** holds the user's words and the date. Until then it says `Not yet`, and no drafter starts.
- **`Chosen`** says `Not yet` until the user chooses. Then it holds their words in quotation marks, and the date. Only the user's own choice is written there.
- **`Drafters`** is written when the drafters start. `Model` names the model of a drafter where you chose one. The judge is not given this file.
- **`The judge's report`** is kept as it was given. You do not improve it. Its headings go one level down, and no word changes. A row that the draft itself proves wrong is corrected, with the words "corrected against the draft" at the end of the corrected cell.
- **`The choice`** names the decision row. The reasons are in that row, and not here.
- **`Where this stands`** is brought up to date at the end of every turn in which the comparison is not done.

## Keep out

A draft by the lead, a score, copied file content beyond a short quotation, a secret, and a person's data. The judge's report is no copied content: it is kept whole.
