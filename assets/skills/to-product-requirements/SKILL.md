---
name: to-product-requirements
description: Write or update a product requirements document (PRD) — how the product behaves, capability by capability, with stories, named acceptance criteria, states and rules — from the business requirements, the decision table and the designs. Use when business requirements exist and the product behaviour is not yet written, when a business requirement or a decision changes behaviour already described, or when a product area needs its requirements written or restructured. One feature's own requirements file inside a plan is written by `to-requirements`, not here.
---

# Write Product Requirements

The product requirements document says **how the product behaves**, exactly enough to build and test. Each capability traces to the business requirement it delivers and names the data it uses. Feature plans are written from it, so a behaviour that is missing here gets invented later.

Read [how the documents connect](../../workflow/DOCUMENTS.md) and the [product requirements format](PRODUCT-REQUIREMENTS-FORMAT.md) before writing. This skill writes documents, not code, and writes nothing the user did not confirm.

**Who does which step.** For a change to one or two sections, you do all five steps, with no readers, no note and no writer. For a new document, or a change to three sections or more, [the work is handed over](../handing-over/SKILL.md): readers do the reading of step 1 where it is more than you will cite, you do steps 1, 2 and 5 with the handover note, and a writer with a fresh context does steps 3 and 4. The list of step 1 then says what the readers read, and before the interview you read the list of parts in the format, so that you ask for what the document needs.

## 1. Read the ground

Read `collab-swarm.yml` for `sources:`. The `product` source is where these documents live; when there is none, the default path is `docs/product-requirements/<area>.md`.

Then read, in this order:

1. The business requirements for the area: every rule, requirement and priority. Where the project has none, say so, and ask whether to write them first with `to-business-requirements` or to work from the user's description.
2. The decision table: decisions in force and open questions on this area.
3. The product requirements that already exist, so a change extends the document that owns the capability.
4. The design source and the entity relationship document, for the screens and the data the capabilities use.
5. The code, for what is already built and the words it already uses. Where the project has a codebase map (`map` under `sources:`), read it first: a row the owner answered `Wanted` is confirmed, and a row that is still `Seen` is a question for the user, not a capability.

Make a working list: each business requirement, and the capability that will deliver it. A requirement with no capability is a gap; a capability with no requirement is a question.

Where there is more to read than you will cite, [send readers](../handing-over/SKILL.md#send-readers) and work from their reports. Then start [the handover note](../handing-over/SKILL.md#the-handover-note) with what the material states.

Done when every business requirement of the area is on the list with a capability or a question beside it.

## 2. Settle the behaviour

For each capability, work out what a developer cannot guess:

1. What the user can do, and which role may do it.
2. Every state the user can meet: loading, empty, content, failure and recovery, offline, no permission, signed out.
3. The rules at the edges: limits, ordering, rounding, what a very long value does, what happens the second time.
4. The data it reads and writes.
5. How it will be judged done.

Ask only what the sources do not answer, in small groups, with the answer you recommend for each. A question the user cannot answer today goes to the decision table with `to-decision-table`, with a working assumption when work can continue. A capability built on an assumption says so beside the criterion.

Then write the capability list back to the user — one line each, with its states and its open questions — and get a clear yes.

Write each answer into the handover note in the turn in which it is given. What the user agrees to at the end of this step is the note's `Settled` part.

Done when two careful developers would build the same thing from the answers, and each remaining question is a row in the decision table.

## 3. Write the document

A change to one or two sections is written by you. A new document, or a change to three sections or more, is written by [a writer with a fresh context](../handing-over/SKILL.md#a-writer-with-a-fresh-context), from the handover note. When you are that writer, the note is your only source of what the user said.

Start from [the template](../../workflow/templates/product-requirements.md) for a new document. Extend the existing document for a change.

- **One heading per capability**, named by what the user can do: *Vote for one contestant*, not *Voting module*.
- **Three link lines under each heading**: `Traces to` the business requirements, `Data` to the entities, `Decisions` to the decision rows. Where the project has an API contract, a capability that crosses the wire has a fourth, `Operations`, which `to-api-contract` writes. Where it has a design brief, a capability a person meets has a `Surfaces` line, which `to-design-brief` writes.
- **Acceptance criteria are named and observable**: a bold plain name, then given a situation, when the user acts, then something specific is true. Tickets and reviews cite the name.
- **States are a table**, one row per state, with what the user sees and can do in each.
- **Rules come with one real example**, with real values.
- **The main journey is a diagram**, with the steps as a table under it.
- **A change is a decision first.** Record it with `to-decision-table`, then edit the capability, and cite the decision in the changed sentence.

Keep architecture, type names, file layout and library choices out; those are a feature plan's specification. Keep field lists out; those are the entity relationship document.

When this is the project's first product requirements document, add it under `sources:` in `collab-swarm.yml` as `product`, with a `use:` line, and run `npx collab-swarm sync`.

Done when every capability has its three link lines, its stories, its named criteria and its states, and no criterion depends on a decision the user never saw.

## 4. Connect it

Follow [the links every document carries](../../workflow/DOCUMENTS.md#how-the-documents-connect):

- Fill the `Traceability` table: one row per business requirement of the area, with the capability that delivers it. A requirement with no capability is listed with the reason, never left out.
- Check that every entity named in a `Data` line has a heading in the entity relationship document. A missing entity or field is added with `to-entity-relationships`.
- List each open question as a link to its row in the decision table.
- For a change, fill the decision's `Applies to` cell with a link to every capability changed here.

Done when every link opens the section it names, every business requirement has a row in `Traceability`, and every entity named exists.

## 5. Verify and report

Where a writer wrote the document, first [hold it against the note](../handing-over/SKILL.md#hold-what-comes-back-against-the-note). Delete the note when nothing differs.

```bash
npx collab-swarm impact      # the feature rows and plans the changed sections reach
npx collab-swarm validate
```

Reread the document as a developer who joined today: fix every word that needs decoding.

Report in plain words: the capabilities added or changed, in a table with the business requirement each traces to; the business requirements still without a capability; the questions still open, with who decides each; and the feature rows the change reaches. Then suggest the next action — usually `to-backlog`, to put the new capabilities on the delivery board.

You wrote this document, so you do not judge it. Offer `review-documents` before its status becomes `Approved`: it reads the document against the others, as each user group, and as an expert in the project's field, and it reports what you could not see from inside.

Done when `validate` passes, the report names what changed and what it reaches, and the user knows the next action.
