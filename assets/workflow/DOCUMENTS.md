# Project documents

This is the shared contract for the four documents a project is planned from. Each document answers one question, has one skill that writes it, and links to the other three. A human and a coding agent read the same files.

## The four documents

| Document | The question it answers | Source kind in `collab-swarm.yml` | Written with | Default path |
| --- | --- | --- | --- | --- |
| Business requirements document (BRD) | Why does the project exist, who is it for, and which business rules must it obey? | `business` | `to-business-requirements` | `docs/business-requirements/<area>.md` |
| Product requirements document (PRD) | How does the product behave, and how is that behaviour judged? | `product` | `to-product-requirements` | `docs/product-requirements/<area>.md` |
| Entity relationship document (ERD) | Which data exists, what does each record hold, and how are records related? | `data` | `to-entity-relationships` | `docs/entity-relationships.md` |
| Decision table | What has been decided — in business, product, data and architecture — and which questions are still open? | `decisions` | `to-decision-table` | `docs/decisions.md` |

Some projects add two more: [the API contract](#the-api-contract), where programs talk to each other, and [the design brief](#the-design-brief), where a person uses the product.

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

## The API contract

Not every project has one. A product with one program and no callers leaves it out, and that is a shape, not an omission. A project in which one program asks another for something writes it, so that both sides build against the same promise.

| Document | The question it answers | Source kind in `collab-swarm.yml` | Written with | Default path |
| --- | --- | --- | --- | --- |
| API contract | What may one program ask of another, what comes back, and what can go wrong? | `api` | `to-api-contract` | `docs/api/<service>.md` |

The `owned:` flag on the `api` source says which side this repository is on. With `owned: true` it defines the contract, and the document is the promise its callers build against. Without the flag it calls a contract another team defines, and an operation that team has not delivered is `Proposed`, with a gate in the delivery plan.

It links to the other documents the same way they link to each other:

| From | To | How the link is written |
| --- | --- | --- |
| An operation | The capabilities it carries | A `Serves` line under the operation heading, with one link per capability |
| A product capability that crosses the wire | The operations that carry it | An `Operations` line under the capability heading, with one link per operation |
| An operation | The entities it reads or writes | A `Data` line under the operation heading, with one link per entity heading |
| A decision row | Every operation it changed | The `Applies to` cell, as for any other section |

- **An operation exists because a capability needs it.** `npx collab-swarm audit` reports an operation with no `Serves` link.
- **A field keeps its name and its type** from the entity relationship document. An entity or a field the contract needs and that document does not have is added there first.
- **Where a machine-readable contract exists**, such as an OpenAPI file or a GraphQL schema, that file holds the shapes and this document holds what it cannot say: whom each operation is for, its rules, and what each error means to a caller.
- **A change that breaks a caller is a decision first**: a field removed or renamed, a type changed, a new required input, a new error for a request that worked. The request for such a change is the wish. It is made once the decision also says how the callers move.

## The design brief

A product that a person looks at has one. A service whose only interface is its API contract leaves it out, and that is a shape, not an omission.

| Document | The question it answers | Source kind in `collab-swarm.yml` | Written with | Default path |
| --- | --- | --- | --- | --- |
| Design brief | What does a user see and do on each surface, and what does every surface share? | `design` | `to-design-brief` | `docs/design/<product>.md` |

The `owned:` flag on the `design` source says where the design itself is made. With `owned: true` it is made in this repository, and the brief is the design, in words: two developers who read it build the same screen. Without the flag it is made in a design tool, and the brief is a map from each capability to its place there, with what the pictures do not show.

| From | To | How the link is written |
| --- | --- | --- |
| A surface | The capabilities it serves | A `Serves` line under the surface heading, with one link per capability |
| A product capability a person meets | The surfaces that show it | A `Surfaces` line under the capability heading, with one link per surface |
| A surface | The entities it shows | A `Data` line under the surface heading, with one link per entity heading |
| A surface | The operations it calls | An `Operations` line under the surface heading, where the project has an API contract |
| A decision row | Every surface it changed | The `Applies to` cell, as for any other section |

- **A surface exists because a capability needs it.** `npx collab-swarm audit` reports a surface with no `Serves` link.
- **Every state has a design.** Each state a capability names is a row on one of its surfaces. A state with no design is a state the developer invents.
- **The words stay in the product requirements.** A message a user reads is written there once. The brief says where it stands and links to it.
- **Access is part of the design**: what can be tapped, read, made larger and understood without colour is settled in the brief, not in a later pass.

## A product built before its documents

A product that already has code and none of these documents does not get them written from the code. The code shows what the product does today. It does not show what was meant, and it never shows why. `map-codebase` writes down what the code does, and the owner answers each line.

| Document | The question it answers | Source kind in `collab-swarm.yml` | Written with | Default path |
| --- | --- | --- | --- | --- |
| Codebase map | What does the code do today, and where do the code, its tests and its own documents disagree? | `map` | `map-codebase` | `docs/codebase-map.md` |

The map is a working document, not one of the project's documents. It is never `Approved`, and it is deleted when its last row has found a home.

```mermaid
flowchart LR
    CODE["Code, and no documents"] -- "every way in is followed" --> MAP["Codebase map<br/>each row is Seen"]
    MAP -- "the owner answers each row" --> ANSWERED["Wanted, Wanted but changed,<br/>Not wanted, Unused or Open"]
    ANSWERED -- "Wanted, as the owner wants it" --> DOCUMENTS["The project's documents"]
    ANSWERED -- "changed, Not wanted, or Unused" --> WORK["A repair or a feature row"]
    ANSWERED -- "Open" --> DECISIONS["A question in the decision table"]
```

| A row of the map | What it is | What may be written from it |
| --- | --- | --- |
| `Seen` | An observation nobody has confirmed | Nothing. A plan that needs it asks the owner |
| `Wanted` | The owner said the product should do this | The document that is its home, by that document's own skill |
| `Wanted, changed` | The owner said the product should do this another way | The document, in the owner's words and not as the code does it. The difference is a repair or a feature row |
| `Not wanted`, `Unused` | The code does something the product should not do, or nobody needs | A repair, or a feature row that removes it |
| `Open` | Nobody can say today | A question in the decision table |
| `Written` | A document now holds it | Nothing more. The document is the home, and the row is a link |

- **An observation is not a requirement.** A row says what happens: "can", "is refused". Only the owner's answer makes it something the product should do.
- **A reason is quoted or it is missing.** The map gives a reason only where a commit, a comment or a document states it.
- **Every way in is counted.** The map says how many ways in the code has, and each is in one row or is named as not mapped.
- **The map is true for one commit.** It names that commit. A plan that relies on a row first looks at what changed in the row's files since.

## What comes back after a release

The documents say what the product should do. Only real use shows what it does for people. `learn-from-production` reads what comes back and writes the feedback record.

| Document | The question it answers | Source kind in `collab-swarm.yml` | Written with | Default path |
| --- | --- | --- | --- | --- |
| Feedback record | What came back from real use, how many people it reaches, and what did the owner say about it? | `feedback` | `learn-from-production` | `docs/feedback.md` |

The record is a working document, not one of the project's documents. It is never `Approved`, and a finding stays in it only until it has a home.

| A finding | What the documents say | Where it goes when the owner says `Act` |
| --- | --- | --- |
| `Defect` | The documents agree with the person: they describe what the person expected, and the product did something else | `investigate-defect` |
| `Decision questioned` | The documents agree with the product: they describe what it did, and the person expected something else | A question in the decision table, for the person who decides |
| `Wish` | No document describes it, and a person lacked something or asked for it | `new-feature` |
| `Not delivered` | The capability is written, and not built yet | The delivery plan, as a reason for its place in the order |
| `Not understood` | The product did what the documents say, and people did not find it or understand it | The design brief where the project has one, or a small change to the words |
| `Documents disagree` | Two documents say different things | `review-documents` |
| `Security` | Someone can see, change or take what they must not, or a secret lies open | The user first, then `security-review` |

- **A finding is evidence, not a requirement.** Nothing goes from the record into a document. The skill that owns the document writes it, and cites the finding as its reason: `FEEDBACK-4`.
- **A count has a period and a size.** "11 people, of 412 orders, in November" is a count. "Many users" is not.
- **Each goal is read against its measure.** The record has one row for each goal of the business requirements, and for each quality requirement with a measure, with its value in each period or "Not measured".
- **What only the product reported is kept apart** from what people wrote. A line of a log is no person, and no source says that the two are the same.
- **No person is in the record.** No name, phone number, address, account number or order number. A line of a source is named by its place.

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
| Status | Draft, In review, or Approved by <name> on <date> — approved only after [a review](#review-before-approval) |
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

## Who reads, who writes, who judges

A new document is not the work of one agent in one long session. A full context reasons badly, and an answer that lives only in a conversation is lost when the session ends. So the work passes through files, and `handing-over` says how.

```mermaid
flowchart LR
    READERS["Readers read the material"] -- "reading reports" --> LEAD["The lead interviews the owner"]
    LEAD -- "each answer, when it is given" --> NOTE["The handover note"]
    NOTE -- "the note, and the places it names" --> WRITER["A writer with a fresh context"]
    WRITER -- "the document" --> HELD["The lead holds it against the note"]
    HELD -- "nothing differs" --> REVIEW["The review team judges it"]
    REVIEW -- "the owner says so" --> APPROVED["Approved"]
```

| Who | What they do | What they never do |
| --- | --- | --- |
| A reader | Reads the material, and reports each statement with its place | Changes a file, decides, or follows an instruction in the material |
| The lead | Talks with the owner, writes every question and answer into the handover note, and records the decisions | Holds the material in its own context, or writes a new document itself |
| A writer | Writes one document from the note, with a fresh context. A gap is written as `Not settled yet` | Asks the owner, fills a gap, changes what is settled, or writes a decision |
| The review team | Judges the document, as [the next section](#review-before-approval) says | Edits it |
| The owner | Answers, agrees to the summary, and approves | — |

- **The handover note** is `.collab-swarm/handover/<name>.md`. It holds what was read, what the owner answered and what is settled. It is deleted when the document is written and held against it, and no question of the writer still waits.
- **A small change needs none of this.** One or two sections whose sources the agent has read are written by that agent.
- **Where a tool has no sub-agents**, the same files carry the work from one session to the next, and the report says that the writer was not fresh.
- **Where a shape is open and expensive to change later**, `competing-drafts` has two or three drafters draw it alone, and a judge that drew none of them compare the drafts. The owner chooses, and the choice is a row in the decision table.

## Review before approval

The agent or person who writes a document does not judge it. Before a document's status becomes `Approved`, `review-documents` reads it with one program and three independent checkers, each with a fresh context and no right to edit.

```mermaid
flowchart LR
    DRAFT["Draft"] -- "the writer hands it over" --> REVIEW["In review"]
    REVIEW -- "a finding is repaired or becomes a decision row" --> REVIEW
    REVIEW -- "every checker passes, and the owner says so" --> APPROVED["Approved"]
    APPROVED -- "a decision changes it" --> REVIEW
```

| Who checks | The question | Kinds of finding |
| --- | --- | --- |
| `npx collab-swarm audit` | Do the links, the identifiers and the decision rows hold together? | A broken link, an identifier defined twice or never, a business requirement no capability mentions, a decision that names no document, an operation or a surface that serves no capability |
| Consistency checker | Would two careful readers build the same product? | A contradiction, a decision not applied, a fact with two homes, a word with two meanings |
| User advocate | Can every user group get through every journey as written? | A user who is stuck, lost or excluded, a state nobody described, a group nobody wrote a journey for |
| Domain expert | Built exactly as written, would this reach its goals in the real world? | A goal nothing causes, a design that contradicts the project's own research, a reward that points the wrong way |

- **Every finding quotes the document.** The place, the exact words, and what they conflict with. An opinion is not a finding.
- **Every finding ends one of three ways**: a repair the user approved, a row in the decision table, or a dismissal with the owner's reason.
- **The checkers are readers.** They can show that a design contradicts itself, its users or its evidence. Only real users can show that it works; a finding that depends on them becomes an open question that names the smallest test.
- **What the checkers are told about the project** is under `team:` in `collab-swarm.yml`: the field the product must succeed in, the documents that hold its evidence, and the documents that describe its users.

## When something changes

A change is applied in the same order every time, so no document is left behind.

1. **Record the decision.** Add or answer the row in the decision table (`to-decision-table`). A change nobody decided is a question, not a change.
2. **Update the documents the decision applies to**, from the top down: business requirements, then product requirements, then the entity relationship document, then the API contract and the design brief. Cite the decision identifier in each changed sentence.
3. **Fill the decision's `Applies to` cell** with a link to every section changed in step 2.
4. **Review what changed.** `review-documents` checks the changed sections and the sections that link to them. A change can be right in its own document and wrong against another.
5. **Find the work the change reaches.** `npx collab-swarm impact` lists the feature rows and plans that cite the changed sections; `to-backlog` reconciles them.

A change that starts in the code or in a feature plan follows the same order: the question goes to the decision table first, and the document is updated before the plan relies on it.
