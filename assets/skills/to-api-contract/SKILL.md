---
name: to-api-contract
description: Write or update the API contract — the operations a service offers or consumes, what a caller sends and receives, every error a caller can meet, and the conventions all operations share — as tables and diagrams in plain words. Use when a capability in the product requirements needs an operation no document describes, when an operation, a field or an error changes, when the contract must be written from existing code, or when someone asks for the API specification. Each operation is linked to the capability it serves and the entities it carries.
---

# Write the API Contract

The API contract says **what one program may ask of another**: each operation, what the caller sends, what comes back, and what can go wrong. It is the promise between the service and its callers. How the service keeps the promise, in handlers, queries and frameworks, is decided in a feature plan's specification.

Read [how the documents connect](../../workflow/DOCUMENTS.md#the-api-contract) and the [API contract format](API-CONTRACT-FORMAT.md) before writing. This skill writes documents, not code. Nothing enters the contract that the user did not confirm; a question may be recorded at any time, because a question changes no document's meaning.

**Who does which step.** For a change to one or two sections, you do all five steps, with no readers, no note and no writer. For a new document, or a change to three sections or more, [the work is handed over](../handing-over/SKILL.md): readers do the reading of step 1 where it is more than you will cite, you do steps 1, 2 and 5 with the handover note, and a writer with a fresh context does steps 3 and 4. The list of step 1 then says what the readers read, and before the interview you read the list of parts in the format, so that you ask for what the document needs.

## 1. Read the ground

Read `collab-swarm.yml` for `sources:`. The `api` source is where this document lives, and its `owned:` flag says which side of the wire this repository is on:

| The `api` source | This repository | What the document is |
| --- | --- | --- |
| `owned: true` | Defines the contract | The promise its callers build against |
| No `owned:` flag | Calls a contract another team defines | What this project needs from that team. An operation the other team has not delivered is `Proposed`, and the wait is a gate in the delivery plan |
| No `api` source yet | Not known | Ask the user which side this repository is on. Do not conclude it from the code: say what the documents suggest, and ask. The default path is `docs/api/<service>.md`, named as the project's other documents name this service or area |

Then read, in this order:

1. The product requirements: every capability in which one program asks another for something, with its states and its acceptance criteria.
2. The entity relationship document: the entities and fields the operations carry.
3. The decision table: decisions about sign-in, versions, who may see what, and how long data is kept. A decision in force can add a rule to a capability that no acceptance criterion states: note it with that capability. Behaviour that only a decision describes, and no capability carries, is a question: the product requirements need the capability first.
4. The domain vocabulary and the rule set's `STACK.md`: the words and the conventions the project already has. Where the project has neither yet, go on without it and say so.
5. A machine-readable contract, when the project has one: an OpenAPI file, a GraphQL schema, a protocol file.
6. The code, when it exists: routes, handlers, clients. Run it when that is the surest way to see what it answers. The code shows what is served today; it does not decide what should be.

When these disagree, each has its own weight. The requirements and the decisions say what must be true. An agreed machine-readable contract says the shapes. The code says only what happens today.

List every capability that crosses the wire. For each, write down the program that calls, what it needs to send, what it needs back, and each way it can fail. Every refusal and every failed state in the product requirements is one way to fail.

Where there is more to read than you will cite, [send readers](../handing-over/SKILL.md#send-readers) and work from their reports. Then start [the handover note](../handing-over/SKILL.md#the-handover-note) with what the material states.

Done when every such capability is on the list with its caller, its inputs, its outputs and its failures, or is marked as a question.

## 2. Settle the contract

**For a new document or a new area, ask first whether drafts should compete.** When more than one set of operations would meet what is settled, and other documents will be built on it, offer [competing drafts](../competing-drafts/SKILL.md) before you work one out yourself: two or three drafters each draw the table of operations alone, a judge that drew none of them compares the drafts, and the user chooses. Offer it with what it costs, and start only on the user's yes. The shape that is chosen is then the one you show below, and you draw none of your own. A change to an area that is there needs no drafts.

Settle the conventions first, once, because every operation uses them. The [format](API-CONTRACT-FORMAT.md#conventions) lists them. They live in the contract. A convention is also a row of the decision table only when the user chose between real options and the reason should be kept.

Then, for each operation, work out:

1. What it does for the caller, in one sentence that names no table and no framework.
2. Which program calls it, and who may call it. These are two things: the participant app calls, and a signed-in participant may.
3. What the caller sends: each field, whether it is required, and the rules for its value.
4. What comes back on success.
5. Every error: when it happens, the stable code the caller reads, and what the caller should do next. When two errors can apply to one request, say which one the caller gets.
6. What happens when the same request arrives twice. Networks repeat requests, so every operation that changes something says so.

Four rules keep a contract honest:

| Rule | What it means |
| --- | --- |
| **An operation exists because a capability needs it** | No operation is written "for completeness". One with no capability behind it is a question, also when the code already serves it |
| **Every refusal is an error a caller can tell apart** | Where the product requirements show the user two different messages, the contract has two different codes |
| **The contract speaks the project's words** | A field means what it means in the entity relationship document, and has the type it has there. Its name on the wire follows the one naming rule in the conventions, never a table or a column name |
| **Nothing a caller relies on changes in silence** | See the two tables below |

Where the documents say nothing and the code has a value, such as a path or a status number, propose what the code serves today, and say that it comes from the code. Names and error codes follow the rules of the conventions also where the code differs. The examples in the format are examples, not rules.

For a change to a contract that a caller uses, or is being built against, sort the change:

| The change | Breaks a caller? |
| --- | --- |
| A new operation, a new field in a response, a new input that is not required | No |
| A field removed or renamed, a type changed, a new required input, a new error for a request that worked, a stricter rule for a value, a changed meaning | Yes |

A change that breaks a caller is a decision first. Record it with `to-decision-table`, name every caller you can find, and write how they move: the old form, the new form, and how long both work. Callers often live in other repositories: when you can see none, say so and ask.

The user's request for such a change is the wish, not yet the decision. Until the user has also said how the callers move, the change is not made: it waits as an open question, and the contract says so at that place.

Two more changes wait for something first:

| The change | It waits for |
| --- | --- |
| A new name on the wire for a field that exists | The same change to the field's name in the entity relationship document. The two names never differ |
| A field the entity relationship document does not have | Its name, its type and its rule from the user, and the field added there with `to-entity-relationships` |

For a small change the request itself is the yes, where every detail follows from the documents. The rest of this step is for a new contract or a large change.

A first contract written for code that already runs, where no contract document existed, is a special case:

| Does a program call the service today, as the code serves it? | What each difference between the code and the contract is |
| --- | --- |
| No | Free. The contract is written from the documents, and the code is brought in line later |
| Yes | A change that breaks that caller, for each difference |
| Nobody in this session knows | A question for the owner, before any caller builds against the contract |

Where the code and the documents disagree, show both and ask. A difference is a defect, and is said first, when the code breaks a business rule, a decision, a requirement or an acceptance criterion, or when it lets a caller change or read something no document allows. It is a defect whatever happens to the contract.

Sort what the sources do not answer into two kinds:

| Kind | What it is | Where it goes |
| --- | --- | --- |
| A proposal | Something you can recommend and the user can settle by saying yes: what a second request gets, which error wins, the order of items that are equal, the name of an error code | The message below. A proposal the user asked you to make is still a proposal until they have seen it |
| A question | A fact only the owner knows, or a choice the contract cannot be written without: which side this repository is on, whether a program calls the service today, an operation with no capability behind it | A row in the decision table, recorded with `to-decision-table` before you show the message, and named in the message |

That skill writes a working assumption only when the user agreed to one, so your recommendation goes in your message, and the cell stays empty until then.

Then show the user one message, and get a clear yes before writing the detail. It holds:

| Part | What it holds |
| --- | --- |
| **Conventions** | The table, and the errors every operation shares, each line with where it comes from: a document, a decision, the code, or your proposal. "No pages: a list comes whole" is a rule, and is written |
| **Operations** | One row each: the name, the method and path, what the caller gets, the program that calls, who may call it, the capability it serves, and its error codes |
| **Proposals** | Each thing you chose that no source states |
| **Left out** | What the code serves, or a decision mentions, that has no capability behind it |
| **Differences** | Where the code and the documents disagree, the defects first |
| **Questions** | Each with the answer you recommend and who decides |

The yes covers what that message shows: the conventions, the operations, their paths, their error codes and the proposals. The fields need no yes of their own: they follow from the entity relationship document by the naming rule.

When the yes came before the message, in the user's first request, it covers what the request names. Anything else in the message is written into the document marked "(open, DECISION-n)", with a question behind it.

Write each answer into the handover note in the turn in which it is given. What the user agrees to at the end of this step is the note's `Settled` part.

Done when the user has agreed to that message, and each question that is still open is a row in the decision table.

## 3. Write the document

A change to one or two sections is written by you. A new document, or a change to three sections or more, is written by [a writer with a fresh context](../handing-over/SKILL.md#a-writer-with-a-fresh-context), from the handover note. When you are that writer, the note is your only source of what the user said.

Start from [the template](../../workflow/templates/api-contract.md) for a new document. Extend the existing document for a change.

- **One overview**: a table of every operation, and a Mermaid `sequenceDiagram` for each flow that takes more than one call, with the same steps in words under it.
- **Conventions in one place**, near the top. An operation never repeats them.
- **One heading per operation**, at the third level, directly under `## Operations`, in the order a caller meets them. It is named in plain words for what the caller gets: "Cast a vote", with the method and the path on the first line under it.
- **Requests, responses and errors are tables**, in the columns the format gives. Types are plain words.
- **One real example** for each operation: a request and its answer, with values that could be real and are not. Never a real person's data, and never a secret, a token or a key.
- **A field that holds personal data says so**, with who may receive it.
- **A part that waits for an open question says so at that place**, with the decision's identifier: "(open, DECISION-7)". A change that was asked for and is not made is one line under the table it would change: "Asked for, not made: `stagePosition` becomes `order` (open, DECISION-12)".
- **The `Open questions` section is a list of links.** Never a table whose first column is `Decision`: the audit reads such a table as a second definition of each decision.

The status of an operation says how far the promise is kept. It is `Agreed` once the user has confirmed it, and `Delivered` only when the service answers as this document says. An operation the code serves in another form is `Agreed`.

One fact has one home. Where the project has a machine-readable contract, that file holds the shapes, and this document holds what that file cannot say: whom the operation is for, its rules, and what each error means to a caller. It names each operation by the name it has in that file, and does not copy the field lists. The [format](API-CONTRACT-FORMAT.md#with-a-machine-readable-contract) says what stays and what goes.

A change the user agreed to goes into both files in the same commit, and the machine-readable one is checked with the project's own tool. Where the project has no such tool, say that the file was not checked. A proposal goes into neither file as agreed: it is marked open here, and is not added to the machine-readable file until the user agrees.

When this is the project's first API contract, add it under `sources:` in `collab-swarm.yml` as `api`, with a `label:`, the `paths:` it lives at and a `use:` line, and run `npx collab-swarm sync`. Mark it `owned: true` when this repository defines the contract.

Done when every operation on the list has a heading with its request and its response, or where they are, its errors and its example, and no table uses a type or a name that needs decoding.

## 4. Connect it

Follow [the links every document carries](../../workflow/DOCUMENTS.md#the-api-contract):

- Under each operation, fill `Serves` with a link to every capability it carries, and `Data` with a link to every entity it reads or writes. An operation may read an entity only to decide, such as an event's closing time; name it too. Where the capability's own `Data` line, or the entity's `Used by` line, does not name it, say so in your report: those lines are changed with their own skills.
- Write the other direction yourself: under each capability that crosses the wire, add an `Operations` line with a link to each operation.
- For a first contract, add it to the `Related documents` table of the product requirements and of the entity relationship document. These two, the `Operations` lines and that one row, are all this skill writes in another document.
- For a change, repair the lines the change touches. Offer the rest: an older operation without a `Called by` line is named in the report, not rewritten.
- An entity or a field the contract needs and the entity relationship document does not have is a gap there: add it with `to-entity-relationships`, never only here. A value the service works out, such as a count, is not a field of an entity: say how it is worked out where it is returned.
- For a change, fill the decision's `Applies to` cell with a link to every operation changed here.
- For an operation that is `Proposed`, check that the delivery plan has a gate that names the team it waits for.

Done when every operation links to a capability and every such capability links back, in both files.

## 5. Verify and report

Where a writer wrote the document, first [hold it against the note](../handing-over/SKILL.md#hold-what-comes-back-against-the-note). Delete the note when nothing differs.

```bash
npx collab-swarm audit       # links, identifiers, and operations that serve no capability
npx collab-swarm impact      # the feature rows and plans the changed sections reach
npx collab-swarm validate
```

Check each example against its tables: every required field is there, no field is there that the table does not have, and every value follows its rule. Check that each diagram renders. Reread the document as a developer who must call this service tomorrow and can ask nobody.

Report in plain words:

| Part | What it says |
| --- | --- |
| **Defects** | Where the code breaks what a document says, or allows what none allows. First, when there is one. Each goes to `investigate-defect`, or to a feature row with `to-backlog` |
| **Operations** | Those added or changed, in a table |
| **Changes that break a caller** | Each one, with the callers it reaches, or that you could see no caller |
| **Left out** | What the code serves, or a decision mentions, that is not in the contract, and why |
| **Differences** | Where the code serves something else than the document now says |
| **Questions** | Those still open, with who decides each and the answer you recommend |
| **Reach** | The feature rows the change reaches |

For a small change, report what the change touches. A defect that is older than the change is named once, as seen on the way.

Then suggest the next action: usually `to-backlog` for the feature that brings the service in line with the contract, or the owner who must approve it.

You wrote this document, so you do not judge it. Offer `review-documents` before its status becomes `Approved`.

Done when the audit and `validate` pass, each example matches its tables, the report names what changed and whom it reaches, and the user knows the next action.
