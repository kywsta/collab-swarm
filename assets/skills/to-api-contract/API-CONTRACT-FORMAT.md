# API contract format

The API contract is one file for each service, or for each product area of a large service. Start from [the template](../../workflow/templates/api-contract.md), and keep [the shape every document shares](../../workflow/DOCUMENTS.md#the-shape-every-document-shares).

## Document shape

```markdown
# <Service> API contract
## Related documents      — the four other documents, by link
## Overview               — who calls the service, every operation in one table, and a diagram for each flow of several calls
## Conventions            — what every operation shares, in one table, then the errors every operation shares
## Operations             — one heading per operation, at the third level, in the order a caller meets them
## Events                 — messages the service sends without being asked; leave the heading out when there are none
## Open questions         — links to rows in the decision table
```

Operations are not grouped under headings of their own: every third-level heading under `## Operations` is read as one operation.

The header table has two lines the other documents do not have:

| Item | Value |
| --- | --- |
| Defined by | This repository, or the team that defines it |
| Machine-readable form | A link to the OpenAPI file, the GraphQL schema or the protocol file, or `None` |

## The overview

```markdown
| Operation | What the caller gets | Who may call it | Serves | Status |
| --- | --- | --- | --- | --- |
| [Cast a vote](#cast-a-vote) | One vote recorded for one contestant | A signed-in participant | [Vote for one contestant](../product-requirements/participant-app.md#vote-for-one-contestant) | Agreed |
| [List the contestants](#list-the-contestants) | The contestants of one event, in stage order | Anyone | [Vote for one contestant](../product-requirements/participant-app.md#vote-for-one-contestant) | Delivered |
```

| Status | What it means |
| --- | --- |
| `Proposed` | Written down, and the team that defines the contract has not agreed yet. Say which team |
| `Agreed` | The defining team and the user have agreed. A caller may build against it |
| `Delivered` | It works in the service. Say since which version, where the project has versions |
| `Withdrawn` | No caller may use it any more. The row stays, with the decision that withdrew it |

A flow that takes more than one call gets a `sequenceDiagram`, with every arrow labelled in words, and the same steps as a numbered list under it:

```mermaid
sequenceDiagram
    participant APP as Participant app
    participant SERVICE as Voting service
    APP->>SERVICE: List the contestants
    SERVICE-->>APP: The contestants in stage order
    APP->>SERVICE: Cast a vote
    SERVICE-->>APP: The vote, or "already voted"
```

1. The participant app lists the contestants of the event.
2. The participant chooses one, and the app casts the vote.
3. The service answers with the vote, or with the error that says this participant has voted.

## Conventions

One table with the columns `Convention` and `Rule`, near the top. An operation refers to a convention and never repeats it. Under the table, one more heading, `Errors every operation shares`, holds the errors any operation can answer with.

| Convention | What its rule says |
| --- | --- |
| **Address** | The base address of each environment by name, never with a secret in it, and where the version is written |
| **Who the caller is** | How a caller proves it, in words: "a bearer token from the sign-in service, in the `Authorization` header". How to get one is a link to the operation or the document that says it. Where nothing says it, that is a question |
| **Names** | How the name of a field in the entity relationship document is written on the wire, as one rule for every field: "the words joined, each after the first with a capital letter: *Stage position* is `stagePosition`" |
| **Status numbers** | Which number each kind of answer gets: a success, a success that created something, a caller who is not known, a caller who is not allowed, a request the service cannot read, a refusal by a rule of the product |
| **Errors** | The one shape every error has, and what each part is for: the code for the caller's program, the message for a developer, and whether an app may show the message to a user. The rule for a code: capital words joined by underscores, never reused, never renamed. Whether an error may carry more data, such as the record that already exists |
| **Lists** | How a long list is cut into pages, the largest page a caller may ask for, and the order of the items |
| **Formats** | How a date, a date and time with its time zone, an amount of money and an identifier are written |
| **Repeated requests** | How a caller marks a request it may send twice, and what the service does with the second one |
| **Change** | What counts as a change that breaks a caller, how long an old form keeps working, and where a change is announced |
| **Limits** | How many requests a caller may send, and what the service answers past the limit |

Leave out a line the service has no rule for. When a caller cannot build without it, as with the address, add it as a question.

## An operation

```markdown
### Cast a vote

`POST /events/{event}/votes`

Records one vote of the signed-in participant for one contestant.

- **Serves:** [Vote for one contestant](../product-requirements/participant-app.md#vote-for-one-contestant)
- **Data:** [Vote](../entity-relationships.md#vote), [Contestant](../entity-relationships.md#contestant)
- **Called by:** The participant app
- **Who may call it:** A signed-in participant of the event
- **Status:** Agreed
- **Decisions:** [DECISION-14](../decisions.md)
- **Sent twice:** The second request records nothing, and gets `VOTE_ALREADY_CAST` with the vote that exists

#### Request

| Field | Where | Type | Required | Rules | Example |
| --- | --- | --- | --- | --- | --- |
| `event` | Path | Reference to Event | Yes | An event that is open for voting | `spring-fair-2026` |
| `contestant` | Body | Reference to Contestant | Yes | A contestant of this event | `contestant-07` |

#### Response

`201 Created`

| Field | Type | Always present | Meaning | Example |
| --- | --- | --- | --- | --- |
| `identifier` | Text | Yes | The identifier of the vote | `vote-4471` |
| `contestant` | Reference to Contestant | Yes | The contestant the vote is for | `contestant-07` |
| `castAt` | Date and time | Yes | When the service recorded the vote, in Coordinated Universal Time | `2026-03-14T10:42:07Z` |

#### Errors

| When | Status | Code | What the caller should do |
| --- | --- | --- | --- |
| The participant has already voted in this event | `409` | `VOTE_ALREADY_CAST` | Show the vote that exists. Do not send the request again |
| Voting for this event is closed | `409` | `VOTING_CLOSED` | Tell the participant that voting has ended |
| The contestant is not part of this event | `422` | `CONTESTANT_NOT_IN_EVENT` | Load the list of contestants again |

When voting is closed and the participant has also voted, the caller gets `VOTING_CLOSED`. The errors every operation shares are under [Conventions](#conventions).

#### Example

A request, and the answer to it:

    POST /events/spring-fair-2026/votes
    { "contestant": "contestant-07" }

    201 Created
    { "identifier": "vote-4471", "contestant": "contestant-07", "castAt": "2026-03-14T10:42:07Z" }
```

| Part | Rule |
| --- | --- |
| The heading | Plain words for what the caller gets, as a capability is named. Not the method and the path: those change, and the link must not |
| The first line | The method and the path, or the name of the query, the mutation, the procedure or the message |
| The sentence | What it does for the caller. No table, no handler, no framework |
| `Serves` | Every capability it carries. Never empty: an operation nothing needs is a question |
| `Data` | Every entity it reads or writes, by its heading in the entity relationship document |
| `Called by` | The programs that call it, by the names the product requirements give them |
| `Who may call it` | The role that is allowed, which is not the same thing as the program that calls |
| `Sent twice` | For every operation that changes something: what the second request does, and what it gets. It must agree with the errors table. For an operation that only reads, leave the line out |
| `Field`, in both tables | The name on the wire, in code font, made from the entity's field name by the naming rule in the conventions |
| Request, `Where` | Path, query, header or body |
| A request with no fields | One sentence in place of the table: "The caller sends nothing." |
| A response that is a list | One sentence that says what one item is and in which order they come, then the table for one item |
| A value the service works out | Not a field of an entity. Its `Meaning` cell says how it is worked out: "the number of votes for this contestant" |
| Types | Text, Whole number, Decimal number, Yes or no, Date, Date and time, One of a list (name the values), Reference to another entity (name it; on the wire it is that entity's identifier), List (say of what), Object (give it a table of its own) |
| Errors, `When` | The situation in the user's world, in the words of the product requirements |
| Errors, `Code` | The stable name a caller's program reads. The status alone never tells two refusals apart |
| Errors, `What the caller should do` | Never empty. "Try again later", "ask the user to sign in", "do not try again" are three different answers |
| Two errors for one request | One sentence under the table says which one the caller gets |
| An operation with no errors of its own | One sentence in place of the table: "Only the errors every operation shares." |
| The method, the path and the status numbers in these examples | Examples. Use what the service has, and the rule in the conventions |
| The example | Real enough to copy, and invented. It has every required field and follows every rule in its tables. It leaves out what the conventions already say, such as the header that proves who the caller is |

## Open questions

A list of links to rows of the decision table, each with a few words that say what the question is about. Never a table whose first column is `Decision`: the audit reads such a table as a second definition of each decision.

```markdown
- [DECISION-7](../decisions.md): what the app receives after `VOTE_ALREADY_CAST`
```

## Events

A message the service sends without being asked: a webhook, a message on a queue, a push.

```markdown
### Vote recorded

Sent once for every vote the service records.

- **Serves:** [Show the live result](../product-requirements/stage-screen.md#show-the-live-result)
- **Sent to:** The stage screen service
- **Delivery:** At least once, and not in order. A receiver must accept the same message twice
```

Its fields are a table with the response columns. Say what a receiver must do when it has missed messages.

## With a machine-readable contract

Where the project has an OpenAPI file, a GraphQL schema or a protocol file, that file is the home of every shape. This document then changes in three places:

| Part | With a machine-readable contract |
| --- | --- |
| The first line of an operation | The name the operation has in that file, a link to the file, and the method and path: "[`castVote`](../../openapi.yaml) in the machine-readable contract: `POST /votes`". Such a file has no place inside it to link to, so the name is how a reader finds it |
| The `Request` and `Response` headings | Kept, each with one sentence that says where the fields are: "the `Vote` shape in the machine-readable contract" |
| Request and response tables | Left out, except for what the file cannot say. A small table may stay with only the fields that have a rule in the product's words, a value the service works out, or personal data |
| The errors table | Kept. A caller needs to know what each error means and what to do, and a schema does not say it |
| The example | Kept. Its fields match the shapes in the file |

A change the user agreed to goes into both files in the same commit, and the machine-readable one is checked with the project's own tool. A proposal is marked open in this document and is not added to the file until the user agrees.
