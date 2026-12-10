# Optional and Working Documents

Part of the [project documents contract](../DOCUMENTS.md). Covers optional contracts (API contract and design brief) and working documents (codebase map and feedback record).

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

## User interface mockups

Some projects keep visual User Interface (UI) mockups alongside their domain documentation — either in Figma or as local HTML/CSS/JS files in a `mockups/` folder. Mockups are configured under the top-level `mockups:` block in `collab-swarm.yml`, separate from the Markdown design brief under `sources.design`.

| `mockups.kind` | Where the mockups live | What agents do on contradictions | What agents may edit |
| --- | --- | --- | --- |
| `html` | Local HTML/CSS/JS files matching `mockups.paths` (for example `mockups/**`) | Report contradictions during document review or implementation, ask the user to align them, show a change summary, and apply approved edits | Domain documentation and HTML/CSS/JS mockup files (after alignment and user approval) |
| `figma` | Figma designs reached via `mockups.url`, a connected Figma tool, or a local frame index in `mockups.paths` | Report contradictions during document review or implementation, ask the user to align them, and list exact Figma updates needed | Domain documentation only — agents **never** edit Figma files |

Four rules govern mockup alignment (`align-mockups`):

- **UI-impacting changes only.** Check mockup alignment only when a document review, feature plan, ticket, or small change affects the UI. Skip it for backend-only, data-only, or internal changes.
- **Never assume which side is right.** A conflict can be caused by user inconsistency in the mockups **or** by domain documentation not yet updated to reflect changes made in the mockups. Always ask the user which side is right before updating either side.
- **Approval before editing HTML/CSS/JS mockups.** After alignment answers settle the truth, present a concise change summary and wait for user approval before editing local HTML/CSS/JS mockup files. Run `mockups.check` when configured.
- **Figma stays read-only.** Agents report contradictions and list exact Figma frames to update, and never modify Figma files.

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
