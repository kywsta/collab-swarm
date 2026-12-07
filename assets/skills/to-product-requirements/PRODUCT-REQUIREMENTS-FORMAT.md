# Product requirements format

A product requirements document is read by the people and agents who build and test the product. Start from [the template](../../workflow/templates/product-requirements.md), and keep [the shape every document shares](../../workflow/DOCUMENTS.md#the-shape-every-document-shares).

## Document shape

```markdown
# <Product or area> product requirements
## Related documents      — the three other documents, by link
## Overview               — problem, goals, non-goals
## Users and roles        — a table: role, what they do, what they must never do
## How it fits together   — the main journey as a diagram, then as a table
## Capabilities           — one heading per capability
## Data and privacy       — a table: data, who sees it, who changes it, how long it is kept
## Quality requirements   — a table, each with a measure
## Open questions         — links to rows in the decision table
## Traceability           — one row per business requirement
```

One file per product or area. Capabilities that several products share live in one file of their own, and each product's file links to it.

## A capability

```markdown
### Vote for one contestant

- **Traces to:** [PARTICIPANT-VOTING-01](../business-requirements/participant-app.md#participant-voting), [BUSINESS-RULE-04](../business-requirements/programme.md#business-rules)
- **Data:** [Vote](../entity-relationships.md#vote), [Contestant](../entity-relationships.md#contestant)
- **Decisions:** [DECISION-18](../decisions.md)

A checked-in participant chooses one contestant while voting is open.

#### Stories

- As a **participant**, I want **to vote for my favourite contestant** so that **they can win the audience award**.

#### Acceptance criteria

- **Vote recorded:** Given voting is open and the participant has not voted, when they confirm a contestant, then the vote is saved and the screen shows "Thanks for voting".
- **Second vote refused:** Given the participant has already voted, when they open the voting screen, then they see their choice and cannot choose again.

#### States

| State | When it happens | What the user sees | What the user can do |
| --- | --- | --- | --- |
| Not open yet | Before the voting window opens | "Voting opens at 3:00 PM" | Nothing |
| Content | Voting is open and the participant has not voted | The contestant list | Choose one contestant and confirm |
| Failure | The vote could not be saved | "We could not save your vote. Try again." | Try again |

#### Rules

| Rule | Example |
| --- | --- |
| Contestants are listed in the order the organiser set. | Contestant 3 is shown first when the organiser moved it to the top. |
```

| Part | Rule |
| --- | --- |
| Heading | What the user can do, starting with a verb. Other documents link to it, so it stays stable |
| `Traces to` | Every business requirement and business rule this capability delivers. Never empty: a capability nobody asked for is a question |
| `Data` | Every entity it reads or writes. `None` for a capability that touches no stored data |
| `Operations` | Only where one program asks another for something, and the project has an [API contract](../../workflow/topics/document-contracts.md#the-api-contract): a link to every operation that carries this capability. Leave the line out otherwise |
| `Surfaces` | Only where the project has a [design brief](../../workflow/topics/document-contracts.md#the-design-brief): a link to every surface that shows this capability. Leave the line out otherwise |
| `Decisions` | Every decision row that shaped it, or `None` |
| Acceptance criteria | Each has a bold plain name. Given, when, then. One behaviour per criterion |
| States | Leave out a state the capability can never be in, and say why in one line |
| Rules | What no picture shows. Each with one example that uses real values |

A criterion that rests on a working assumption ends with `(assumed, [DECISION-14](../decisions.md))`, so the answer changes one line.

## Traceability

```markdown
| Business requirement | Capability | Notes |
| --- | --- | --- |
| [PARTICIPANT-VOTING-01](../business-requirements/participant-app.md#participant-voting) | [Vote for one contestant](#vote-for-one-contestant) | |
| [PARTICIPANT-VOTING-04](../business-requirements/participant-app.md#participant-voting) | Not delivered | Could have; left out of the first release |
```

Every business requirement of the area has one row, in the order of the business requirements document. This table is how a stakeholder checks that nothing approved was lost.

## Diagrams

- **The main journey** — a Mermaid `flowchart`, one box per step, with the capability each step belongs to in the table under it.
- **A conversation between systems** — a `sequenceDiagram`, only when the order of messages changes what the user sees.
- **A record's life cycle** belongs to the entity relationship document; link to it.

## Keep out

Architecture, type names, file layout and library choices (a feature plan's specification); field lists and data types (the entity relationship document); business cases and priorities (the business requirements); a version table or change log (Git is the history); and anything the user did not confirm.
