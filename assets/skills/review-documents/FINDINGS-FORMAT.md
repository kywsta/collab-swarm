# Findings format

One format for every finding, whoever found it: the audit, the consistency checker, the user advocate or the domain expert. A reader who was not in the review can tell what is wrong, where, and what will happen to it.

## What makes a finding

A finding has a place, the words that are there, and the thing those words conflict with. An opinion has none of these.

| A finding | Not a finding |
| --- | --- |
| "The free trial lasts 14 days" in one document and "7 free days" in another | "The pricing section is confusing" |
| A step asks a child to read an instruction, and the user-group table says children never read instructions | "I would make this button bigger" |
| A goal promises that learners remember words after a month, and no capability shows a word again after the lesson | "This could be more engaging" |

- **Quote exactly.** The words between quotation marks are copied from the document, never rewritten. A quote is at most two sentences.
- **Keep your own words outside the quotation marks.** To describe a table row, a diagram or a long passage, quote the words that matter and say the rest plainly as yours.
- **Name the place.** The file path and the heading, as a link.
- **Name the other side.** The second quote and its place, the user-group fact and its place, or the evidence and its place. General knowledge of a field is named as a principle and marked as general knowledge.
- **Never invent a source.** No study, statistic, author or regulation that the checker has not read in the project's own files.

## Severity

| Severity | The test |
| --- | --- |
| `Blocks approval` | Built from this text, the product would be wrong, would harm a user, or would be built two different ways by two readers |
| `Should fix` | A reader is slowed or misled, and would still build the right thing |
| `Note` | Worth knowing, and no change is asked for |

## What a checker returns

```markdown
## Verdict

Pass, Issues, or Blocked — with one sentence of reason.

## Coverage

What was read and walked: each document section, each user group and journey, or each goal and its chain. What was not checked, and why.

## Findings

One block per finding, most severe first, at most twenty.
```

| Verdict | Meaning |
| --- | --- |
| `Pass` | Everything in the coverage list was checked, and nothing blocks approval |
| `Issues` | At least one finding is `Blocks approval` or `Should fix` |
| `Blocked` | The check could not be done: the reason is named, such as no user group described anywhere |

A checker that found more than twenty says how many more and in which sections, so the next round can take them.

## One finding

```markdown
### FINDING-3 · The free trial has two lengths

| Item | Value |
| --- | --- |
| Checker | Consistency checker |
| Kind | Contradiction |
| Severity | Blocks approval |
| Where | [Subscription, Free trial](../../docs/product-requirements/subscription.md#free-trial) |
| The document says | "The free trial lasts 14 days." |
| It conflicts with | "A new learner gets 7 free days." — [Business requirements, Pricing](../../docs/business-requirements/subscription.md#pricing) |
| Why it matters | A learner is promised two trial lengths, and two developers would build two. |
| Proposed repair or question | Keep 14 days, as DECISION-6 says, and change the business requirements. |
| Route | Repair |
| Status | Open |
```

| Item | What to write |
| --- | --- |
| Heading | `FINDING-<number>`, then the problem in one plain line a reader can act on |
| Checker | `Audit`, `Consistency checker`, `User advocate`, `Domain expert`, or `Mockup checker`; two names when two found it |
| Kind | One of the kinds the checker's brief lists |
| Severity | `Blocks approval`, `Should fix` or `Note` |
| Where | A link to the file and the heading |
| The document says | The exact words |
| It conflicts with | The other words, the user-group fact, or the evidence — each with its place |
| Why it matters | What goes wrong for a user or for the goal when this is built as written. One or two sentences |
| Proposed repair or question | The sentence to change and what to change it to, or the question the owner must answer |
| Route | `Repair`, `Decision needed` or `Evidence needed` |
| Status | `Open`, `Repaired`, `Became DECISION-<number>`, or `Dismissed by <name>: <reason>` |

A checker fills every item except `Route` and `Status`, and leaves the number out. The coordinator numbers the findings and sets those two.

## The change list

What the user approves before a document changes. One numbered edit per sentence, grouped by finding, each group headed by the rule it follows.

```markdown
### FINDING-3 · The free trial has two lengths

Rule followed: DECISION-6.

| Edit | Where | Now | Change to |
| --- | --- | --- | --- |
| 1 | Business requirements, Pricing | A new learner gets 7 free days. | A new learner gets 14 free days (DECISION-6). |
```

| Column | What to write |
| --- | --- |
| Edit | A number that is unique in the whole list, so the user can approve "edits 1 to 8" |
| Where | The document and the heading, or the identifier of the row |
| Now | The exact words that are there. Three dots for words left out at either end |
| Change to | The exact new words, with the decision they follow cited the way the document cites decisions |

- **An edit adds nothing new.** Words the documents do not already hold are a question, not an edit. Write the edit, mark the new words as proposed, and list the finding under the questions.
- **Say what the list does not reach.** After the edits, one table of the other documents, designs and mockups that still show the old wording. Where `mockups.kind` is `html`, align and update the affected HTML/CSS/JS mockups through `align-mockups` once approved; where `mockups.kind` is `figma`, list the exact Figma frames here for the user to update manually.
- **Say what comes with it.** The version note, the change log row, and the status of each finding in the record.

## The review record

The findings of one scope live in `.collab-swarm/reviews/<scope>.md` while the review is open. The scope is a kebab-case name: `check-in`, `subscription`, `all-documents`.

```markdown
# Document review: <scope>

| Item | Value |
| --- | --- |
| Scope | The files reviewed |
| Started on | The date |
| Round | 1, 2 or 3 |

## Verdicts

| Checker | Verdict | Coverage in one sentence |
| --- | --- | --- |
| Audit | | |
| Consistency checker | | |
| User advocate | | |
| Domain expert | | |

## What to do next

The work list: what is repaired, which questions the owner must answer and in which order, which tests would give the missing evidence, which prepared edits wait for a detail, and what was not checked.

## Summary

| Finding | Severity | In one sentence | Checker | Route | Status |
| --- | --- | --- | --- | --- | --- |
| [FINDING-1](#finding-1--the-free-trial-has-two-lengths) | Blocks approval | The free trial has two lengths | Consistency checker | Repair | Open |

## Findings

One block per finding, in number order.
```

- **The summary table is read by a program.** `npx collab-swarm reviews` lists every open finding from it, and `--check` exits 1 while an open one blocks approval. Keep the columns `Finding`, `Severity` and `Status`, and start each status with `Open`, `Repaired`, `Became` or `Dismissed`.
- **The work list comes before the findings.** A reader who opens the record to act should not have to read every block first: questions that block approval, then evidence, then prepared edits, then the rest.

- **A finding is never deleted.** Its status changes.
- **A dismissed finding stays until the review closes**, so the next round does not raise it again.
- **A document never links to the record.** A repaired sentence cites the decision it follows. It may name a finding in plain text, and never as a link, because the record will be removed.
- **A closed record is removed.** When every finding is `Repaired`, a decision or `Dismissed`, the file is deleted in the same commit as the last repair. Git keeps the history; the decision table keeps what was decided.
