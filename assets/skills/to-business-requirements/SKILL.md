---
name: to-business-requirements
description: Write or update a business requirements document (BRD) — why the project exists, who it serves, its scope, its business rules and the requirements stakeholders approve — from interviews, mockups, meeting notes and existing material. Use when a project or product area has no business requirements yet, when a stakeholder changes a rule, a priority or the scope, or when a change request must be applied to them.
---

# Write Business Requirements

The business requirements document says **why** the project exists and **what the business needs**, in words a stakeholder can approve. It names no screen, no field and no technology: how the product behaves is the product requirements document, written from this one with `to-product-requirements`.

Read [how the documents connect](../../workflow/DOCUMENTS.md) and the [business requirements format](BUSINESS-REQUIREMENTS-FORMAT.md) before writing. This skill writes documents, not code, and writes nothing the user did not confirm.

**Who does which step.** For a change to one or two sections, you do all five steps, with no readers, no note and no writer. For a new document, or a change to three sections or more, [the work is handed over](../handing-over/SKILL.md): readers do the reading of step 1 where it is more than you will cite, you do steps 1, 2 and 5 with the handover note, and a writer with a fresh context does steps 3 and 4. The list of step 1 then says what the readers read, and before the interview you read the list of parts in the format, so that you ask for what the document needs.

## 1. Read the ground

Read `collab-swarm.yml` for `sources:`. The `business` source is where these documents live; when there is none, the default path is `docs/business-requirements/<area>.md`.

Then read, in this order:

1. The business requirements that already exist, so a change extends the document that owns the area.
2. The decision table, for decisions in force and open questions on this area.
3. Everything the user points at: mockups, meeting notes, messages, spreadsheets, an older system.
4. The product requirements and the code, only to learn what is already built. They are evidence of what happens today, not of what the business wants.
5. The codebase map, where the project has one (`map` under `sources:`). A rule the owner answered `Wanted` there is confirmed, and still needs its reason. A row that is still `Seen` is confirmed by nobody.

List what the material states, what it leaves out, and where two pieces disagree. Each disagreement becomes a question with both readings.

Where there is more to read than you will cite, [send readers](../handing-over/SKILL.md#send-readers) and work from their reports. Then start [the handover note](../handing-over/SKILL.md#the-handover-note) with what the material states.

Done when every source the user named is read, the area's existing document is found or confirmed missing, and the gaps and disagreements are listed.

## 2. Interview for what is missing

Ask only what the material does not answer. Ask in small groups, and give the answer you recommend with each question, so agreeing takes one word. Work in this order, because each answer limits the next:

1. The problem, and who has it.
2. The goals, and the number or fact that proves each one.
3. The scope: what is in, and what is deliberately out.
4. The people and roles, and the process they follow.
5. The business rules: what must always be true, and why.
6. The priorities: what is required for launch, and what can wait.

A question the user cannot answer today is not guessed. Record it with `to-decision-table`, with the person who decides, and a working assumption when work can continue.

Then write the summary back in a short list — problem, goals, scope, rules, priorities — and get a clear yes.

Write each answer into the handover note in the turn in which it is given. What the user agrees to at the end of this step is the note's `Settled` part.

Done when no open question would change the scope or a business rule, each remaining question is a row in the decision table, and the user has agreed to the summary.

## 3. Write the document

A change to one or two sections is written by you. A new document, or a change to three sections or more, is written by [a writer with a fresh context](../handing-over/SKILL.md#a-writer-with-a-fresh-context), from the handover note. When you are that writer, the note is your only source of what the user said.

Start from [the template](../../workflow/templates/business-requirements.md) for a new document. Extend the existing document for a change.

- **One requirement, one row, one sentence.** A requirement says what the business needs. "A participant is checked in once" is a requirement; "the Check-in button turns grey" is product behaviour and belongs in the product requirements.
- **Every business rule has a reason.** A rule without a `Why` cannot be judged when it meets a case nobody thought of.
- **Every requirement has an identifier and a priority** in full words, as [the format](BUSINESS-REQUIREMENTS-FORMAT.md) describes.
- **Every process has a diagram**, and a table under it that says the same thing in words.
- **A change is a decision first.** Record what changed with `to-decision-table`, then edit the row, and cite the decision in it. A requirement that no longer applies keeps its row and its identifier, and says `Withdrawn` with the decision.

When this is the project's first business requirements document, add it under `sources:` in `collab-swarm.yml` as `business`, with a `use:` line, and run `npx collab-swarm sync`.

Done when every confirmed statement is a row or a sentence in the document, every row has an identifier, and nothing in it describes a screen, a field or a technology.

## 4. Connect it

Follow [the links every document carries](../../workflow/DOCUMENTS.md#how-the-documents-connect):

- Fill the `Related documents` table with the real paths, and remove a row for a document that does not exist yet.
- Link every business rule to the decision that set it.
- List each open question as a link to its row in the decision table.
- For a change, fill the decision's `Applies to` cell with a link to every section changed here.

Then name what the change reaches further down. A changed or new requirement means the product requirements need an update (`to-product-requirements`), and a new business term may mean a new entity (`to-entity-relationships`).

Done when every link in the document opens the section it names, and the user has the list of documents that must follow.

## 5. Verify and report

Where a writer wrote the document, first [hold it against the note](../handing-over/SKILL.md#hold-what-comes-back-against-the-note). Delete the note when nothing differs.

```bash
npx collab-swarm impact      # the feature rows and plans the changed sections reach
npx collab-swarm validate
```

Reread the document as a stakeholder who was in no meeting: fix every word that needs decoding.

Report in plain words: what the document now says, in a short list; the requirements added, changed or withdrawn, in a table; the questions still open, with who decides each; and the feature rows the change reaches. Then suggest the next action — usually who must approve the document, or `to-product-requirements` for the area.

You wrote this document, so you do not judge it. Offer `review-documents` before its status becomes `Approved`: it reads the document against the others, as each user group, and as an expert in the project's field, and it reports what you could not see from inside.

Done when `validate` passes, the report names what changed and what it reaches, and the user knows the next action.
