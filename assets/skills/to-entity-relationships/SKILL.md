---
name: to-entity-relationships
description: Write or update the entity relationship document (ERD) — the project's entities, their fields, how records are related and how they change over time — as Mermaid diagrams with plain-word tables. Use when the product requirements name data that no document describes, when a capability or a decision adds or changes an entity, a field or a relationship, when the data model must be drawn from existing code, or when someone asks for the data model or an entity relationship diagram.
---

# Write the Entity Relationship Document

The entity relationship document says **which data exists**: each entity, what one record holds, how records are related, and how a record changes over time. It is the logical model, in the project's own words. Table names, indexes and storage choices are decided in a feature plan's specification.

Read [how the documents connect](../../workflow/DOCUMENTS.md) and the [entity relationship format](ENTITY-RELATIONSHIPS-FORMAT.md) before writing. This skill writes documents, not code, and writes nothing the user did not confirm.

**Who does which step.** For a change to one or two sections, you do all five steps, with no readers, no note and no writer. For a new document, or a change to three sections or more, [the work is handed over](../handing-over/SKILL.md): readers do the reading of step 1, you do steps 1, 2 and 5 with the handover note, and a writer with a fresh context does steps 3 and 4. The list of step 1 then says what the readers read, and before the interview you read the list of parts in the format, so that you ask for what the document needs.

## 1. Read the ground

Read `collab-swarm.yml` for `sources:`. The `data` source is where this document lives; when there is none, the default path is `docs/entity-relationships.md`.

Then read, in this order:

1. The product requirements: every `Data` line, every capability, every rule that mentions a record.
2. The business requirements, for the business terms and the rules the data must make possible.
3. The domain vocabulary, for the name each thing already has.
4. The decision table, for decisions about data: what is kept, for how long, who may see it.
5. The code, when it exists: models, migrations, schemas, contract files. The code shows what is stored today; it does not decide what should be.

List every noun the capabilities read or write. Each is an entity, a field of an entity, or a word that needs a definition first.

Where there is more to read than you will cite, [send readers](../handing-over/SKILL.md#send-readers) and work from their reports. Then start [the handover note](../handing-over/SKILL.md#the-handover-note) with what the material states.

Done when every capability's data is on the list, and each item is marked as an entity, a field, or a question.

## 2. Settle the model

**For a new document or a new area, ask first whether drafts should compete.** When more than one model would meet what is settled, and other documents will be built on it, offer [competing drafts](../competing-drafts/SKILL.md) before you work one out yourself: two or three drafters each draw the overview diagram and the entity list alone, a judge that drew none of them compares the drafts, and the user chooses. Offer it with what it costs, and start only on the user's yes. The shape that is chosen is then the one you show below, and you draw none of your own. A change to an area that is there needs no drafts.

For each entity, work out:

1. What one record is, in one sentence.
2. What identifies a record, and whether that can ever change.
3. Its fields: what each holds, whether it is required, and the rules for its values.
4. Its relationships: how many of one belong to how many of the other, and what happens to them when a record is deleted.
5. Its life cycle, when a record moves through states: which states, what causes each change, who may cause it.

Where the code and the documents disagree, show both and ask. Ask only what the sources do not answer, with the answer you recommend. A question the user cannot answer today goes to the decision table with `to-decision-table`.

Then show the user the overview diagram and the entity list, and get a clear yes before writing the detail.

Write each answer into the handover note in the turn in which it is given. What the user agrees to at the end of this step is the note's `Settled` part.

Done when every entity has one sentence, an identifier and its relationships, the user has agreed to the overview, and each remaining question is a row in the decision table.

## 3. Write the document

A change to one or two sections is written by you. A new document, or a change to three sections or more, is written by [a writer with a fresh context](../handing-over/SKILL.md#a-writer-with-a-fresh-context), from the handover note. When you are that writer, the note is your only source of what the user said.

Start from [the template](../../workflow/templates/entity-relationships.md) for a new document. Extend the existing document for a change.

- **One overview diagram**, a Mermaid `erDiagram` with entities and relationships only. Past about twelve entities, draw one diagram per area instead.
- **A table under every diagram** that says each line in words: "One event has zero or more participants."
- **One heading per entity**, in alphabetical order, named with the word from the domain vocabulary.
- **Fields are a table**: field, type in plain words, required, rules, one real example.
- **A life cycle is a `stateDiagram-v2`**, with every arrow labelled by its cause, and the same changes as a table under it.
- **A change is a decision first** when it changes meaning: a removed field, a new rule, a different relationship. Record it with `to-decision-table`, then edit the entity, and cite the decision.

A field that holds personal data says so in its `Rules` cell, with who may see it.

When this is the project's first entity relationship document, add it under `sources:` in `collab-swarm.yml` as `data`, with a `use:` line, and run `npx collab-swarm sync`. Mark it `owned: true` when this project defines the data, and leave the flag out when another system defines it.

Done when every entity on the list has a heading with its fields and relationships, every diagram has its table, and no field uses a type or a name that needs decoding.

## 4. Connect it

Follow [the links every document carries](../../workflow/DOCUMENTS.md#how-the-documents-connect):

- Under each entity, fill `Used by` with a link to every capability that reads or writes it. An entity nothing uses is a question: remove it, or find the capability that is missing.
- Check the other direction: every entity in a capability's `Data` line has a heading here. Update the product requirements with `to-product-requirements` where a line is missing.
- Add each new entity name to the domain vocabulary, with the same one-sentence definition.
- Where the project has an API contract and an operation carries an entity or a field changed here, update it with `to-api-contract`: a renamed or removed field breaks a caller.
- For a change, fill the decision's `Applies to` cell with a link to every entity changed here.

Done when every entity links to its capabilities and every capability links back, in both files.

## 5. Verify and report

Where a writer wrote the document, first [hold it against the note](../handing-over/SKILL.md#hold-what-comes-back-against-the-note). Delete the note when nothing differs.

```bash
npx collab-swarm impact      # the feature rows and plans the changed sections reach
npx collab-swarm validate
```

Check that each diagram renders: every entity in a relationship line is declared, and every label is in quotation marks. Reread the document as a developer who joined today.

Report in plain words: the entities added or changed, in a table; the overview diagram; where the code stores something different from the document; the questions still open, with who decides each; and the feature rows the change reaches. Then suggest the next action — usually `to-backlog` for the features that deliver the change, or the owner who must approve the model.

You wrote this document, so you do not judge it. Offer `review-documents` before its status becomes `Approved`: it reads the document against the others, as each user group, and as an expert in the project's field, and it reports what you could not see from inside.

Done when `validate` passes, the diagrams render, the report names what changed and what it reaches, and the user knows the next action.
