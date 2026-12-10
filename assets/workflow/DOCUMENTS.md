# Project documents

This is the shared contract for the four documents a project is planned from. Each document answers one question, has one skill that writes it, and links to the other three. A human and a coding agent read the same files.

## The four documents

| Document | The question it answers | Source kind in `collab-swarm.yml` | Written with | Default path |
| --- | --- | --- | --- | --- |
| Business requirements document (BRD) | Why does the project exist, who is it for, and which business rules must it obey? | `business` | `to-business-requirements` | `docs/business-requirements/<area>.md` |
| Product requirements document (PRD) | How does the product behave, and how is that behaviour judged? | `product` | `to-product-requirements` | `docs/product-requirements/<area>.md` |
| Entity relationship document (ERD) | Which data exists, what does each record hold, and how are records related? | `data` | `to-entity-relationships` | `docs/entity-relationships.md` |
| Decision table | What has been decided — in business, product, data and architecture — and which questions are still open? | `decisions` | `to-decision-table` | `docs/decisions.md` |

Some projects add optional contracts and working documents: see [optional and working documents](topics/document-contracts.md) ([the API contract](topics/document-contracts.md#the-api-contract), [the design brief](topics/document-contracts.md#the-design-brief), [UI mockups](topics/document-contracts.md#user-interface-mockups), [codebase map](topics/document-contracts.md#a-product-built-before-its-documents), and [feedback record](topics/document-contracts.md#what-comes-back-after-a-release)). For handover roles, review before approval, and change order, see [document handover, review, and change order](topics/document-review.md).

The path of each document in this project is under `sources:` in `collab-swarm.yml`. The default path is used only when the project has no document of that kind yet. The skill that creates the first one adds it under `sources:` and runs `npx collab-swarm sync`, so every agent reads it from then on.

## How the documents connect

```mermaid
flowchart TD
    BUSINESS["Business requirements<br/>why, for whom, business rules"]
    PRODUCT["Product requirements<br/>behaviour and acceptance criteria"]
    DATA["Entity relationship document<br/>entities, fields, relationships"]
    DECISIONS["Decision table<br/>every decision and open question"]
    BACKLOG["Delivery plan<br/>features in order"]
    PLAN["Feature plan<br/>requirements, specification, tickets"]

    BUSINESS -- "each capability traces to a business requirement" --> PRODUCT
    PRODUCT -- "each capability names the entities it uses" --> DATA
    DECISIONS -. "applies to" .-> BUSINESS
    DECISIONS -. "applies to" .-> PRODUCT
    DECISIONS -. "applies to" .-> DATA
    PRODUCT -- "each feature row cites its sources" --> BACKLOG
    DATA --> BACKLOG
    BACKLOG -- "one claimed row" --> PLAN
    DECISIONS -. "read before planning and building" .-> PLAN
```

Every link is written in both directions, so a reader can start from any document and reach the others.

| From | To | How the link is written |
| --- | --- | --- |
| A product capability | The business requirements it delivers | A `Traces to` line under the capability heading, with one link per business requirement identifier |
| A business requirements document | The product capabilities that deliver it | The `Traceability` table at the end of the product requirements document, one row per business requirement |
| A product capability | The entities it reads or writes | A `Data` line under the capability heading, with one link per entity heading |
| An entity | The product capabilities that use it | A `Used by` line under the entity heading |
| A decision row | Every document section it changed | The `Applies to` cell, with one link per section |
| A document section changed by a decision | The decision row | The decision identifier in the changed sentence, linked to the decision table: `([DECISION-12](../decisions.md))` |
| A feature row in the delivery plan | The sections it is planned from | The `Sources` cell, by path and heading |

## One fact, one home

A fact is written in one document. Every other document links to it and does not repeat it.

| The fact | Its home | Never write it in |
| --- | --- | --- |
| A goal, a business rule, the scope, a priority | Business requirements | Product requirements, as a second copy |
| What the user sees and does, a state, an acceptance criterion | Product requirements | Business requirements, the entity relationship document |
| An entity, a field, a relationship, a record life cycle | Entity relationship document | Product requirements, as a field list |
| An operation, what a caller sends and receives, an error code, a convention all operations share | API contract, or the machine-readable contract for the shapes | Product requirements, a feature plan as the only record |
| Where things stand on a surface, what is seen first, how a state looks, a rule every surface shares | Design brief, or the design tool for the pictures | Product requirements, as a description of a screen |
| A sentence a user reads: a message, a label, an error | Product requirements | The design brief, in other words |
| A choice between options, the reason, who made it and when | Decision table | The body of another document, as the only record |
| An architecture decision that is hard to reverse: a database, a framework, who owns which data | Decision table, with a decision record for the long form when the row is not enough | A record file that has no row |
| A word of the project's own language | Domain vocabulary (`domain` source) | Any document, with a different meaning |
| A choice inside one feature, or a convention of the code: a layer, a table index, a file name | The feature plan's specification, or the rule set | Any of the four documents |
| What came back from real use: a count of reports, the value of a measure in a period, what the owner said about a finding | Feedback record, until the finding has a home | Any document, as a requirement. A decision row cites the finding and keeps the count |
| What the code does today, where no document says it yet | Codebase map, until the owner has answered it and a document holds it | Any document, before the owner said it is wanted |

## Identifiers

An identifier is full words in capital letters, joined by hyphens, and ends with a number. The reader can tell what it names without a legend.

| It names | Form | Example | Defined in |
| --- | --- | --- | --- |
| A business rule | `BUSINESS-RULE-<number>` | `BUSINESS-RULE-04` | Business requirements |
| A business requirement | `<AREA>-<number>`, where the area is full words | `ADMIN-VOTING-01` | Business requirements |
| A decision or an open question | `DECISION-<number>` | `DECISION-12` | Decision table |
| A product capability | The capability heading, in plain words | *Vote for one contestant* | Product requirements |
| An acceptance criterion | A bold plain name | **Second vote refused** | Product requirements |
| An entity | The entity name, one word or two, the same in every document | *Participant* | Entity relationship document |
| An operation | The operation heading, in plain words for what the caller gets | *Cast a vote* | API contract |
| An error a caller reads | Capital words joined by underscores, as the caller receives it | `VOTE_ALREADY_CAST` | API contract |
| A surface | The surface heading, in plain words for what the user comes to do | *Choose a contestant* | Design brief |

- An identifier is given once and is never reused. A withdrawn requirement keeps its row and says *Withdrawn*, with the decision that withdrew it.
- A decision number is unique in the whole project. A second document never starts its own `DECISION-1`.
- Where the project already numbers something another way, keep its numbers and write the scheme in full words.

## The shape every document shares

Each of the four documents starts the same way, so a reader always knows where they are.

```markdown
# <Product or area> <document kind>

| Item | Value |
| --- | --- |
| Status | Draft, In review, or Approved by <name> on <date> — approved only after [a review](topics/document-review.md#review-before-approval) |
| Owner | <who answers questions about this document> |

## Related documents

| Document | What to read it for |
| --- | --- |
| [Business requirements](../business-requirements/<area>.md) | Why this exists and which business rules apply |
| [Product requirements](../product-requirements/<area>.md) | How the product behaves |
| [Entity relationship document](../entity-relationships.md) | The data behind it |
| [Decision table](../decisions.md) | What is decided and what is still open |
```

- **Headings are stable.** Other documents link to them. Rename a heading only together with every link to it.
- **Git is the history.** A document holds no version table and no change log. A change of meaning is a decision row; the edit itself is a commit.
- **One file stays readable.** When a file grows past about 400 lines, split it by product area and keep one file per area.
- **Open questions are not kept in the document.** The document's `Open questions` section lists links to rows in the decision table.

## Writing rules

These documents follow the readability rules in the agent guide (`AGENTS.md` or `CLAUDE.md`), under *Readability and visuals*. For these four documents that means:

1. **Tables for lists of things.** Rules, requirements, fields, states and decisions are table rows. A cell holds at most two sentences; a longer explanation goes under its own heading, and the cell links to it.
2. **A diagram for every flow and every relationship.** Use Mermaid: `flowchart` for a process, `erDiagram` for entities, `stateDiagram-v2` for a record's life cycle, `sequenceDiagram` for a conversation between systems. Label every arrow with words.
3. **Words under every diagram.** A diagram is followed by a table or a list that says the same thing in words, because a symbol such as `||--o{` needs decoding and a sentence does not.
4. **Full words everywhere.** Column headers, cell values, identifiers and file names: *Priority*, not *Pri*; *Must have*, not *M*.
5. **Short sentences in plain English.** One idea per sentence. A term the project invented is defined in the domain vocabulary before it is used.
