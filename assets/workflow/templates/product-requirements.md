# Product or area product requirements

| Item | Value |
| --- | --- |
| Status | Draft |
| Owner | Who answers questions about this document |
| Audience | Developers, designers, testers and coding agents |

## Related documents

| Document | What to read it for |
| --- | --- |
| [Business requirements](../business-requirements/area.md) | Why each capability exists and which business rules apply |
| [Entity relationship document](../entity-relationships.md) | The entities and fields each capability reads or writes |
| [Decision table](../decisions.md) | What is decided and what is still open |

## Overview

### Problem

Two or three sentences, in the user's words. The business case lives in the business requirements.

### Goals

- What a user can do when this is delivered.

### Non-goals

- What this product will not do, with the reason.

## Users and roles

| Role | What they do in the product | What they must never be able to do |
| --- | --- | --- |

## How it fits together

```mermaid
flowchart LR
    VISITOR["Visitor opens the app"] --> SIGNIN["Signs in"]
    SIGNIN --> HOME["Sees the home screen"]
```

| Step | Capability | Role |
| --- | --- | --- |

## Capabilities

One heading per capability, named by what the user can do. A capability is something a user can be shown.

### Capability name

- **Traces to:** [AREA-NAME-01](../business-requirements/area.md#area-name)
- **Data:** [Entity name](../entity-relationships.md#entity-name)
- **Decisions:** [DECISION-1](../decisions.md), or `None`

One or two sentences: what the user can do, and why it matters to them.

#### Stories

- As a **role**, I want **behaviour** so that **outcome**.

#### Acceptance criteria

- **Criterion name:** Given a situation, when the user acts, then something specific is true.

#### States

| State | When it happens | What the user sees | What the user can do |
| --- | --- | --- | --- |
| Loading | | | |
| Empty | | | |
| Content | | | |
| Failure | | | |
| No permission | | | |

Leave out a state the capability can never be in, and say why in one line.

#### Rules

| Rule | Example |
| --- | --- |
| A rule a developer cannot see in a picture: ordering, limits, rounding, what a long value does | One real example with real values |

## Data and privacy

| Data | Who can see it | Who can change it | How long it is kept |
| --- | --- | --- | --- |

## Quality requirements

| Requirement | Measure | Traces to |
| --- | --- | --- |

## Open questions

Each question is a row in the [decision table](../decisions.md). List the links here; do not repeat the questions.

- None.

## Traceability

One row per business requirement, so nothing approved is left without a capability.

| Business requirement | Capability | Notes |
| --- | --- | --- |
| [AREA-NAME-01](../business-requirements/area.md#area-name) | [Capability name](#capability-name) | |
