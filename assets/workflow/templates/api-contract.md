# Service API contract

| Item | Value |
| --- | --- |
| Status | Draft |
| Owner | Who answers questions about this document |
| Audience | Developers of the service and of its callers, testers and coding agents |
| Defined by | This repository, or the team that defines it |
| Machine-readable form | A link to the file, or `None` |

## Related documents

| Document | What to read it for |
| --- | --- |
| [Business requirements](../business-requirements/area.md) | Why the service exists and which business rules apply |
| [Product requirements](../product-requirements/area.md) | The capabilities each operation serves |
| [Entity relationship document](../entity-relationships.md) | The entities and fields the operations carry |
| [Decision table](../decisions.md) | What is decided and what is still open |

## Overview

Two or three sentences: what the service does for its callers, and who they are.

| Operation | What the caller gets | Who may call it | Serves | Status |
| --- | --- | --- | --- | --- |
| [Operation name](#operation-name) | One sentence | A role | [Capability name](../product-requirements/area.md#capability-name) | Proposed |

Status words: Proposed, Agreed, Delivered, Withdrawn.

## Conventions

| Convention | Rule |
| --- | --- |
| Address | The base address of each environment, and where the version is written |
| Who the caller is | How a caller proves who it is |
| Names | How an entity's field name is written on the wire: one rule for every field |
| Status numbers | Which number each kind of answer gets |
| Errors | The shape every error has, and what each part is for. A code is capital words joined by underscores, and is never reused |
| Lists | How a long list is cut into pages, the largest page, and the order |
| Formats | How a date, a date and time, an amount of money and an identifier are written |
| Repeated requests | What the service does when the same request arrives twice |
| Change | What breaks a caller, and how long an old form keeps working |
| Limits | How many requests a caller may send, and what the service answers past the limit |

Leave out a line the service has no rule for.

### Errors every operation shares

| When | Status | Code | What the caller should do |
| --- | --- | --- | --- |
| The caller did not prove who it is | `401` | `SIGN_IN_REQUIRED` | Ask the user to sign in, then send the request again |

## Operations

One heading per operation, at this level, named in plain words for what the caller gets. Do not group them under headings of their own.

### Operation name

`METHOD /path/{identifier}`

One sentence: what it does for the caller.

- **Serves:** [Capability name](../product-requirements/area.md#capability-name)
- **Data:** [Entity name](../entity-relationships.md#entity-name)
- **Called by:** The program that calls it
- **Who may call it:** A role
- **Status:** Proposed
- **Decisions:** [DECISION-1](../decisions.md), or `None`
- **Sent twice:** What happens. Leave this line out for an operation that only reads

#### Request

| Field | Where | Type | Required | Rules | Example |
| --- | --- | --- | --- | --- | --- |
| `identifier` | Path | Reference to Entity name | Yes | An existing record | `record-0142` |

Type words: Text, Whole number, Decimal number, Yes or no, Date, Date and time, One of a list (name the values), Reference to another entity (name it; on the wire it is that entity's identifier), List (say of what), Object (give it a table of its own).

#### Response

`200 OK`

| Field | Type | Always present | Meaning | Example |
| --- | --- | --- | --- | --- |

#### Errors

| When | Status | Code | What the caller should do |
| --- | --- | --- | --- |

#### Example

A request and the answer to it, with invented values. Never a real person's data, and never a secret.

## Events

Messages the service sends without being asked. Leave this heading out when there are none.

## Open questions

A list of links to rows in the [decision table](../decisions.md), each with a few words. The questions themselves are written there. Do not make this a table.
