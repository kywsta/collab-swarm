# Project entity relationship document

| Item | Value |
| --- | --- |
| Status | Draft |
| Owner | Who answers questions about this document |
| Audience | Developers, testers and coding agents |

## Related documents

| Document | What to read it for |
| --- | --- |
| [Business requirements](business-requirements/area.md) | The business rules the data must make possible |
| [Product requirements](product-requirements/area.md) | The capabilities that read and write each entity |
| [Decision table](decisions.md) | What is decided and what is still open |

## Overview

Two or three sentences: what the data describes, and which system keeps it.

```mermaid
erDiagram
    EVENT ||--o{ PARTICIPANT : "has"
    PARTICIPANT ||--o{ STAMP : "collects"
```

Read the diagram with this table. Every line of the diagram is one row.

| From entity | Relationship | To entity | In words |
| --- | --- | --- | --- |
| Event | has | Participant | One event has zero or more participants. A participant belongs to exactly one event. |
| Participant | collects | Stamp | One participant collects zero or more stamps. A stamp belongs to exactly one participant. |

## Entities

One heading per entity, in alphabetical order. The name is the word in the domain vocabulary.

### Entity name

One sentence: what one record of this entity is.

- **Created:** What causes a new record, and the capability that does it
- **Used by:** [Capability name](product-requirements/area.md#capability-name)
- **Decisions:** [DECISION-1](decisions.md), or `None`

#### Fields

| Field | Type | Required | Rules | Example |
| --- | --- | --- | --- | --- |
| Identifier | Text | Yes | Unique. Never changes after the record is created. | `participant-0142` |

Type words: Text, Whole number, Decimal number, Yes or no, Date, Date and time, One of a list (name the values), Reference to another entity (name it), List (say of what).

#### Relationships

| Related entity | In words | What happens when this record is deleted |
| --- | --- | --- |

#### Life cycle

Only for an entity whose records move through states. Leave the heading out otherwise.

```mermaid
stateDiagram-v2
    [*] --> Registered
    Registered --> CheckedIn: a volunteer scans the wristband
    CheckedIn --> [*]
```

| From state | To state | What causes the change | Who may cause it |
| --- | --- | --- | --- |

## Rules across entities

| Rule | Entities | Traces to |
| --- | --- | --- |
| A rule that no single entity can state alone, such as "a participant has at most one stamp for each counter" | The entities involved | The business rule or the product capability that needs it |

## Open questions

Each question is a row in the [decision table](decisions.md). List the links here; do not repeat the questions.

- None.
