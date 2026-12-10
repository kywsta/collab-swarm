---
name: to-decision-table
description: Add, answer, replace, or look up a row in the project decision table and update affected documents. Use for recording or checking decisions.
---

# Keep the Decision Table

The decision table is the one place a human or a coding agent looks to learn what is decided. Its path is `sources: decisions:` in `collab-swarm.yml`. `npx collab-swarm status` reads it to know which feature rows an open question blocks, so its tables are a contract: read the [decision table format](DECISION-TABLE-FORMAT.md) and [how the documents connect](../../workflow/DOCUMENTS.md) before writing.

This skill writes rows. It never makes a product decision itself: the user or the named decider decides, and the row records it.

## 1. Find the table and the request

Read `collab-swarm.yml` for `sources: decisions:`. When the project has no decision table, create one from [the template](../../workflow/templates/decisions.md) beside the other documents, add it under `sources:` with the label `Decision table`, and run `npx collab-swarm sync`.

Then name what was asked, because each case edits a different table:

| The request | The case |
| --- | --- |
| "What is decided about check-in?" | **Look up** |
| A question no document answers | **Ask** |
| "We decided that..." or an answer to an open question | **Decide** |
| A decision that changes an earlier one | **Replace** |
| Decisions found in other files, in the delivery plan, in the delivery history's settled questions, in architecture decision records such as `docs/adr/`, or as choices the code already made in a codebase map | **Gather** |

Done when the table's path is known and the request is named as one of the five cases.

## 2. Search before writing

Search the table for the topic words, and for the same question in other words. A question asked twice gets two answers that disagree later.

- **A matching row is in force** — report it and stop, unless the user is replacing it.
- **A matching question is open** — work on that row; do not add a second one.
- **A matching row was replaced** — follow `Replaced by` to the row in force.

For a **look up**, the answer is the row: its identifier, what was decided, why, and the link in `Applies to`. Quote it; do not rephrase a decision from memory. Say plainly when nothing is decided, and offer to add the question.

Done when every row about the topic is found, and a look up is answered from the rows themselves.

## 3. Write the row

Take the next free number: the highest `DECISION-<number>` anywhere in the file, plus one.

- **Ask** — add the row to **Open questions**: the full question, who asked, who decides. When work can continue without the answer, propose a working assumption and what a different answer would change, and write both only after the user agrees. Leave `Working assumption` empty when work must wait: that is what blocks the feature rows that name it.
- **Decide** — confirm the exact wording with the user, then write the row in **Decisions in force**: a topic of two to four words, what was decided, why, who decided, the date. An answered question moves out of **Open questions** and keeps its identifier. An architecture decision is a row only when it passes [the three conditions](DECISION-TABLE-FORMAT.md#architecture-decisions): hard to reverse, surprising without context, and a real trade-off. When two sentences cannot carry the options that were rejected, also write a [decision record](DECISION-RECORD-FORMAT.md) and link it from `Applies to`.
- **Replace** — write the new decision in **Decisions in force**, then move the old row to **Replaced decisions** with `Replaced by` and the date. The old row is never edited to say something new, and never deleted.
- **Gather** — list every decision found outside the table, with where it was found, and show the list to the user first. A choice found only in the code has no recorded reason: write "Reason not recorded" and who confirmed the choice, never a reason that only sounds likely. A project with hundreds of them is gathered one source document at a time, each list approved before the next, so no approval covers rows nobody read. On approval, add each one as a row and replace the original text with a link to the row. A scheme with repeating numbers, such as two documents that each have their own first decision, gets new project-wide numbers; the row's `Why` cell names the old label so old citations can be traced. An architecture decision record that already exists stays where it is: it gets one row, and the row links to the file.

A question or a decision that comes from the feedback record names the finding and keeps its count, such as "11 people of 412 orders in November (FEEDBACK-4)". The count is evidence for the person who decides. It is not the answer, and a decision in force stays in force until that person changes it. Where that person confirms the decision after the feedback questioned it, write no new row and replace nothing: add the count, the finding and the date to the `Why` cell of the row in force.

A cell holds at most two sentences. A decision that needs more is written in the document it changes, and the row links to that section.

Done when the row is in the right table, has every cell filled or deliberately empty, and says nothing the user did not confirm.

## 4. Connect the decision to the documents

A decision changes what a document says. Follow [the change order](../../workflow/topics/document-review.md#when-something-changes):

1. Find every section the decision changes: in the business requirements, the product requirements, the entity relationship document, and the delivery plan. For an architecture decision, also find the lines it changes in the rule set's `STACK.md`, and propose [`to-rules`](../to-rules/SKILL.md) for them.
2. Update each section with the skill that owns the document ([`to-business-requirements`](../to-business-requirements/SKILL.md), [`to-product-requirements`](../to-product-requirements/SKILL.md), [`to-entity-relationships`](../to-entity-relationships/SKILL.md), [`to-backlog`](../to-backlog/SKILL.md)), and cite the decision identifier in the changed sentence.
3. When the decision impacts the UI and `mockups:` is configured in `collab-swarm.yml`, run [`align-mockups`](../align-mockups/SKILL.md) to align local HTML/CSS/JS mockups (on user approval) or list exact Figma updates needed (without editing Figma files).
4. Fill the row's `Applies to` cell with one link per changed section.

A decision that changes no document says `No document change` in `Applies to`, with the reason in `Why`. A decision that changed several sections is worth a `review-documents` pass over them: a change can be right in each document and wrong between them.

Done when every section the decision changes cites it, and the row links back to each of them.

## 5. Verify and report

```bash
npx collab-swarm status --working-tree   # which feature rows the open questions block
npx collab-swarm validate
```

Report in plain words: the decision or question in one sentence, its identifier, who decides, the documents changed, and the feature rows that are now blocked or freed. Then suggest the next action: who must answer, or which row can now be planned.

Done when `status` shows the intended rows blocked or free, `validate` passes, and the user knows the next action.
