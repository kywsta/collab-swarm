# Decision record format

A decision record is the long form of one row in the decision table. Most decisions need none: the two sentences in the row are enough. Write a record only when a reader must also know which options were rejected, or what the decision makes harder later.

The row is always written first. A record without a row is a decision nobody will find.

## Where it lives

```text
docs/
├── decisions.md                                   # the row: DECISION-12
└── architecture-decisions/
    └── decision-12-dynamodb-is-the-only-database.md   # the long form
```

- **Path:** `architecture-decisions/decision-<number>-<short-name>.md`, beside the decision table. The number is the row's number, so the file and the row can be found from each other.
- **In a hub:** a record about one code repository may live in that repository, at the same path. The row stays in the hub's decision table and links to the file.
- **Link:** the row's `Applies to` cell links to the record, and to every other section the decision changed.
- Create the folder when the first record is written, not before.

## Template

```markdown
# DECISION-12 · DynamoDB is the only database

| Item | Value |
| --- | --- |
| Status | In force |
| Decided by | Technical lead |
| Decided on | 2026-10-30 |
| Row | [DECISION-12](../decisions.md) |

## Context

Two to five sentences: the situation, and what forced a choice.

## Decision

What was decided, in the same words as the row, and the main reason.

## Options considered

| Option | Why it was not chosen |
| --- | --- |
| A relational database beside DynamoDB | Two stores to keep in step, for reports the event does not need |

## Consequences

- What becomes easier.
- What becomes harder, and what the team accepts by choosing this.
```

`Context` and `Decision` are required. Leave out `Options considered` or `Consequences` when there is nothing a reader would miss.

## When a decision is replaced

The record is not rewritten. Change its `Status` to `Replaced by DECISION-<number>`, with a link to the new row. The row moves to **Replaced decisions** in the decision table, as every replaced row does.

## Records written before the decision table

A project may already keep architecture decision records, often in `docs/adr/` with their own numbers. Leave those files where they are and as they are numbered. `to-decision-table` gathers them: one new row for each record, with the next free `DECISION-<number>`, a link to the file in `Applies to`, and the old number named in `Why`. Renaming or moving the old files is a separate change, made only when the user asks for it.
