# Entity relationship format

The entity relationship document is one file that every product of the project shares, because the data is shared. Start from [the template](../../workflow/templates/entity-relationships.md), and keep [the shape every document shares](../../workflow/DOCUMENTS.md#the-shape-every-document-shares).

## Document shape

```markdown
# <Project> entity relationship document
## Related documents      — the three other documents, by link
## Overview               — the overview diagram, then every relationship in words
## Entities               — one heading per entity, in alphabetical order
## Rules across entities  — rules no single entity can state alone
## Open questions         — links to rows in the decision table
```

## The overview diagram

```mermaid
erDiagram
    EVENT ||--o{ PARTICIPANT : "has"
    PARTICIPANT ||--o{ STAMP : "collects"
    COUNTER ||--o{ STAMP : "gives"
    PARTICIPANT ||--o| VOTE : "casts"
```

| From entity | Relationship | To entity | In words |
| --- | --- | --- | --- |
| Event | has | Participant | One event has zero or more participants. A participant belongs to exactly one event. |
| Participant | collects | Stamp | One participant collects zero or more stamps. A stamp belongs to exactly one participant. |
| Counter | gives | Stamp | One counter gives zero or more stamps. A stamp comes from exactly one counter. |
| Participant | casts | Vote | One participant casts zero or one vote. A vote belongs to exactly one participant. |

- **The diagram shows entities and relationships only.** Fields live in each entity's table, so the picture stays readable.
- **Every line has a row in the table**, with the same three names, and a sentence that states both directions.
- **Entity names in the diagram** are the entity headings in capital letters, with underscores for spaces: `GUEST_WRISTBAND` for *Guest wristband*.
- **Past about twelve entities**, draw one diagram per area, each under its own heading, and keep one small diagram of the areas.

How to write each line of the diagram:

| The sentence | The line |
| --- | --- |
| One event has zero or more participants | `EVENT \|\|--o{ PARTICIPANT : "has"` |
| One order has one or more lines | `ORDER \|\|--\|{ ORDER_LINE : "contains"` |
| One participant casts zero or one vote | `PARTICIPANT \|\|--o\| VOTE : "casts"` |
| One user has exactly one profile | `USER \|\|--\|\| PROFILE : "has"` |
| Many students attend many courses | Add an entity between them, such as *Enrolment*, and draw two "one to many" lines |

## An entity

```markdown
### Participant

One person who attends the event: an employee, a family member or a guest.

- **Created:** When the staff list is imported, or when a volunteer registers a guest at the gate with [Check in a participant](product-requirements/volunteer-app.md#check-in-a-participant)
- **Used by:** [Check in a participant](product-requirements/volunteer-app.md#check-in-a-participant), [Vote for one contestant](product-requirements/participant-app.md#vote-for-one-contestant)
- **Decisions:** [DECISION-9](decisions.md)

#### Fields

| Field | Type | Required | Rules | Example |
| --- | --- | --- | --- | --- |
| Participant identifier | Text | Yes | Unique in the event. Never changes. | `0142` |
| Full name | Text | Yes | Personal data. Shown to staff only. Up to 100 characters. | `Lin Htet` |
| Participant type | One of a list: Employee, Family member, Guest | Yes | Set when the record is created. | `Guest` |
| Checked in at | Date and time | No | Empty until the first check-in. Set once. | `2026-12-05 09:14` |
| Event | Reference to Event | Yes | | |
```

| Part | Rule |
| --- | --- |
| Heading | The entity name from the domain vocabulary. One word or two, singular |
| First sentence | What one record is. The same sentence as the domain vocabulary |
| `Created` | What causes a new record, and the capability that does it. An entity that another system fills says which system |
| `Used by` | Every capability that reads or writes the entity. Never empty |
| Field | Full words, as a person would say it: *Checked in at*, not `chk_in_ts` |
| Type | One of the plain type words in the table below |
| Rules | Unique or not, limits, allowed values, personal data, who may see it, when it may change |
| Example | One real-looking value. Never real personal data |

Plain type words:

| Type | Use it for |
| --- | --- |
| Text | Names, codes, free text. Give the length limit in `Rules` |
| Whole number | Counts and positions |
| Decimal number | Amounts and measures. Give the unit and the number of decimal places in `Rules` |
| Yes or no | A fact that is true or false |
| Date | A calendar day |
| Date and time | A moment. Say the time zone rule once, in the overview |
| One of a list | A fixed set of values. Name every value |
| Reference to another entity | A link to one record of the named entity |
| List | Several values of one kind. Say of what |

## A life cycle

Only for an entity whose records move through states.

```mermaid
stateDiagram-v2
    [*] --> Registered: imported or registered at the gate
    Registered --> CheckedIn: a volunteer scans the wristband
    CheckedIn --> RewardClaimed: a volunteer marks the reward as claimed
    RewardClaimed --> [*]
```

| From state | To state | What causes the change | Who may cause it |
| --- | --- | --- | --- |
| Registered | Checked in | A wristband scan at a check-in counter | Volunteer |
| Checked in | Reward claimed | The reward is handed over | Volunteer at the gift counter |

Every arrow has a label, and every arrow has a row.

## Keep out

Table and column names, indexes, keys of a specific database, storage sizes and query design (a feature plan's specification); screens and behaviour (the product requirements); real personal data in examples; a version table or change log (Git is the history); and anything the user did not confirm.
