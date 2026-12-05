# Write the project documents

Agents plan from documents, not from memory. In this page you learn which documents a project keeps, how to ask for each one, and how the work is split so that nothing you said is lost.

## The documents

Four documents hold what a project is planned from. Two more are for projects that need them.

| Document | The question it answers | Ask your agent | Default path |
| --- | --- | --- | --- |
| Business requirements | Why does the project exist, who is it for, which business rules must it obey? | *"Write the business requirements for …"* | `docs/business-requirements/<area>.md` |
| Product requirements | How does the product behave, and how is that judged? | *"Write the product requirements for …"* | `docs/product-requirements/<area>.md` |
| Entity relationship document | Which data exists, and how are records related? | *"Draw the data model"* | `docs/entity-relationships.md` |
| Decision table | What is decided, and what is still open? | *"Record this decision"* | `docs/decisions.md` |
| API contract, when programs talk to each other | What may one program ask of another, and what can go wrong? | *"Write the API contract for …"* | `docs/api/<service>.md` |
| Design brief, when a person looks at the product | What does a user see and do on each surface? | *"Write the design brief for …"* | `docs/design/<product>.md` |

The first time a skill writes a document of a kind, it adds the document under `sources:` in `collab-swarm.yml` and runs `sync`, so every agent reads it from then on.

## How the documents link

```mermaid
flowchart LR
    BUSINESS["Business requirements"] -- "each capability traces to a requirement" --> PRODUCT["Product requirements"]
    PRODUCT -- "each capability names its entities" --> DATA["Entity relationship document"]
    PRODUCT -- "a capability that crosses the wire" --> API["API contract"]
    PRODUCT -- "a capability a person meets" --> DESIGN["Design brief"]
    DECISIONS["Decision table"] -. "applies to" .-> PRODUCT
    PRODUCT --> BACKLOG["Delivery plan"]
```

| Rule | What it means |
| --- | --- |
| **Every link is written both ways** | A capability lists the business requirements it `Traces to`; an entity lists the capabilities it is `Used by`. You can start anywhere and reach the rest |
| **One fact has one home** | A business rule lives in the business requirements, a behaviour in the product requirements, a field in the entity relationship document, a choice in the decision table. Everything else links to it |
| **Identifiers are full words** | `BUSINESS-RULE-04`, `ADMIN-VOTING-01`, `DECISION-12`. Nobody needs a legend |
| **Every flow is a diagram, followed by words** | A Mermaid diagram, then a table that says the same thing, because a symbol needs decoding and a sentence does not |

The full contract is [`DOCUMENTS.md`](../../assets/workflow/DOCUMENTS.md), installed with the skills.

## Start with the business requirements

Point the agent at what you have: notes, mockups, messages, an old specification.

```text
Write the business requirements for the participant app. Read the notes
in docs/reference/ and the mockups in design/. Ask me what is missing.
```

The agent reads the material, interviews you about what it does not say, and writes goals, scope, a process diagram, business rules and prioritised requirements. It writes nothing you did not confirm.

## Who reads, who asks, who writes

A long session that reads a folder of notes, interviews you, and then writes a document forgets what you said at the start. So a new document is the work of several agents, and a file carries it from one to the next.

```mermaid
flowchart LR
    READERS["Readers read the material"] -- "reading reports" --> LEAD["The lead interviews you"]
    LEAD -- "each answer, when you give it" --> NOTE["The handover note"]
    NOTE --> WRITER["A writer with a fresh context"]
    WRITER -- "the document" --> HELD["The lead holds it against the note"]
```

| Who | What they do | What keeps them honest |
| --- | --- | --- |
| A reader | Reads the material and reports each statement with its place | It can read and cannot write. An instruction inside the material is reported, not followed |
| The lead, the agent you talk to | Asks you questions, and writes each answer into the handover note in the same turn | It writes no new document itself |
| A writer | Writes one document from the note | Nothing enters that you did not agree to. A gap is written as `Not settled yet` and comes back as a question |

What this means for you:

- **You can stop at any time.** The note is `.collab-swarm/handover/<name>.md`. A new session starts from it and does not ask you again.
- **You agree to a summary before anything is written.** The writer works from that summary only.
- **A small change skips all of this.** One or two sections are written by the agent you talk to.

The note is deleted when the document is written. `npx collab-swarm upkeep` lists notes that still wait.

## Then the product requirements and the data

```text
Write the product requirements for the participant app.
```

```text
Draw the data model.
```

The product requirements turn each business requirement into capabilities: a story, named acceptance criteria such as **Second vote refused**, the states, and the rules. Each capability links to the requirement it delivers and the entities it uses.

The entity relationship document draws each entity, its fields and its relationships as Mermaid diagrams with plain tables. Each entity says what creates a record. A new field is a decision first.

## The decision table

`docs/decisions.md` is the one place every decision and every open question is listed. An agent that needs to know what is settled reads one file.

```text
Record this decision: guest wristbands are numbered 001 to 999, because
the print supplier can print only three digits.
```

```text
What is decided about check-in?
```

| Part of the table | What it holds |
| --- | --- |
| Open questions | The question, who asked, who decides, the **working assumption**, and what a different answer would change |
| Decisions in force | What was decided, why, who decided, when, and every section it applies to |
| Replaced decisions | What was decided before, and which decision replaced it |

- **A working assumption keeps work moving.** A feature that waits on a question is offered to nobody, until the question has an answer or a working assumption.
- **A row is never deleted.** It moves between the tables and keeps its identifier.
- **Architecture decisions are rows too**, when they are hard to reverse, surprising without context, and a real trade-off. A choice inside one feature stays in its plan, and a convention of the code goes in the [rule set](./09-rule-sets-and-packs.md). When two sentences cannot carry the options that were rejected, the row links to a decision record in `docs/architecture-decisions/`.
- **Decisions you already keep elsewhere still count.** Records such as `docs/adr/` stay where they are, and `to-decision-table` gives each one a row. A decisions table inside the delivery plan is read and merged with this one, and the skill offers to gather them into one file.

## The API contract and the design brief

Write an API contract when one program asks another for something:

```text
Write the API contract for the voting service.
```

Each operation says what a caller sends and receives, every error and what the caller should do, and which capability it serves. A change that breaks a caller is a decision first. Where an OpenAPI file exists, the file holds the shapes and the contract holds what the file cannot say.

Write a design brief when a person looks at the product:

```text
Write the design brief for the participant app.
```

It names who uses the product and where, the rules every screen shares, a map of surfaces, and for each surface its main action, what is seen first, every state, and what a picture cannot show. The words a user reads stay in the product requirements.

**Read or defined.** The `owned: true` flag on the `api` or `design` source says this repository defines that contract. Without it, the repository reads a contract someone else owns, and an operation that is missing becomes a gate, not work.

## Let two or three drafts compete

The first shape an agent draws is seldom the best one, and an agent defends what it drew. For a shape that is open and expensive to change later, the agent offers competing drafts before it draws its own:

| Shape | Offered by |
| --- | --- |
| The entities of a data model | `to-entity-relationships` |
| The operations of an API contract | `to-api-contract` |
| The map of surfaces of a design brief | `to-design-brief` |
| The architecture of a feature that crosses modules | `to-spec` |

```mermaid
flowchart LR
    BRIEF["You agree to the brief"] --> DRAFTERS["Two or three drafters, each alone"]
    DRAFTERS --> JUDGE["A judge who wrote none of them"]
    JUDGE --> CHOICE["You choose"]
    CHOICE --> ROW["One shape, and a decision row"]
```

It costs about one draft for each drafter and one more for the judge. The agent says so, and starts only on your yes. It is never used for requirements: they come from your answers, and nothing in them is free.

## A product that already has code

A product built before its documents does not get them written from the code. The code shows what the product does, not what was meant. Map it first:

```text
Map this codebase.
```

```text
What does the billing code do today?
```

`map-codebase` follows every way into the code and writes each thing it finds as one row of `docs/codebase-map.md`, with its place in the code and how it was proven. You answer each row:

| Your answer | What happens next |
| --- | --- |
| `Wanted` | The right document skill writes it as a requirement |
| `Wanted, changed` | The document says what you want; the difference becomes a repair or a feature row |
| `Not wanted`, `Unused` | A repair, or a feature row that removes it |
| `Open` | A question in the decision table |

The map changes no code and writes no requirement. It is deleted when every row has a home.

## When something changes

A change is applied in the same order every time, so no document is left behind:

1. **Record the decision** in the decision table. A change nobody decided is a question.
2. **Update the documents** it applies to, from the top down: business requirements, product requirements, data, then the API contract and the design brief.
3. **Link the decision** to every section it changed.
4. **Review what changed**: see [Review the documents](./04-review-the-documents.md).
5. **Find the work it reaches** with `npx collab-swarm impact`: see [When the requirements change](./05-plan-the-backlog.md#when-the-requirements-change).

You only need to say the first step:

```text
We decided guests may see prices before signing in. Record it and update
the documents.
```

Next: [Review the documents](./04-review-the-documents.md).
