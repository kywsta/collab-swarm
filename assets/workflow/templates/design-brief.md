# Product design brief

| Item | Value |
| --- | --- |
| Status | Draft |
| Owner | Who answers questions about this document |
| Audience | Designers, developers, testers and coding agents |
| The design is made | In this document, in words. Or in a design tool, with a link to the file |

## Related documents

| Document | What to read it for |
| --- | --- |
| [Business requirements](../business-requirements/area.md) | Who the users are, and what the business needs |
| [Product requirements](../product-requirements/area.md) | What each capability does, its states, and every word a user reads |
| [Entity relationship document](../entity-relationships.md) | The fields a surface shows |
| [Decision table](../decisions.md) | What is decided and what is still open |

## Who uses it, and where

| Role | Device | Situation | Language | What that asks of the design |
| --- | --- | --- | --- | --- |
| A role from the product requirements | The device in their hand | Where they are, and how much time they have | The language they read first | What follows for the design |

## Principles

Three to five. Each names something given up.

| Principle | The choice it settles |
| --- | --- |
| One sentence | What is chosen, and what is given up for it |

## Shared rules

| Rule | What every surface does | Where it comes from |
| --- | --- | --- |
| Screen widths | The widths the product is made for, and which comes first | A document, a decision, or "Proposal" |
| Moving through the product | How a user gets from one surface to another, and back | |
| Loading | What a user sees while something is fetched | |
| Empty | How a surface with nothing to show looks, and the next step it offers | |
| Failure | Where a failure is shown, and how the user tries again | |
| Confirmation | How the product says that something worked | |
| Forms | When a field is checked, and where its error stands | |
| Text and language | The languages, which comes first, and how a long word wraps | |
| Money, dates and numbers | How each is written, with one example | |
| Photographs | Their shape, and what stands in for a missing one | |
| Access | The table below | |
| Voice | How the product speaks to a user, with one sentence as an example | |

Leave out a line the product has no rule for.

### Access

These hold unless the project has decided otherwise.

| Rule of access | Measure |
| --- | --- |
| A thing to tap is large enough | At least 44 by 44 points, or what the platform's own guide asks |
| Text can be read | A contrast of at least 4.5 to 1 against its background, and 3 to 1 for large text |
| Text can grow | The surface still works when the user sets text to twice its size |
| Meaning does not rest on colour alone | A state has a word or a sign, not only a colour |
| Every control has a name | A screen reader says what a button does, also when the button shows only a sign |
| Nothing must be done fast | A time limit is shown, and a user who needs longer is warned before it ends |

## Map of surfaces

```mermaid
flowchart LR
    FIRST["Surface name"] -- "what the user does" --> SECOND["Another surface"]
```

| Surface | What the user comes to do | Main action | Roles | Serves | Status |
| --- | --- | --- | --- | --- | --- |
| [Surface name](#surface-name) | One sentence | One action | A role | [Capability name](../product-requirements/area.md#capability-name) | Proposed |

Status words: Proposed, Agreed, Built, Withdrawn.

## Surfaces

One heading per surface, at this level, named for what the user comes to do. Do not group them under headings of their own.

### Surface name

One sentence: the one thing the user does here.

- **Serves:** [Capability name](../product-requirements/area.md#capability-name)
- **Data:** [Entity name](../entity-relationships.md#entity-name)
- **Roles:** A role
- **Main action:** One action, or "None: the user reads"
- **Comes from:** Where the user was before
- **Leads to:** Where the user goes next
- **Status:** Proposed
- **Decisions:** [DECISION-1](../decisions.md), or `None`. Then "Assumed:" and "Open:" with their identifiers, where there are any

#### Layout, top to bottom

| Region | What it holds | Why it stands here |
| --- | --- | --- |

#### States

| State | What changes on the surface | Words |
| --- | --- | --- |

#### Edge cases

| Case | What the surface does |
| --- | --- |

## Open questions

A list of links to rows in the [decision table](../decisions.md), each with a few words. The questions themselves are written there. Do not make this a table.
