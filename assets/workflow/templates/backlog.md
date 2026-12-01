# {{project}} delivery plan

The feature register below is the backlog every human and agent picks from, and Git is the tracker. Nothing outside this repository records state.

- A row is **claimed** by the branch `{{branchPrefix}}<slug>` on `{{remote}}`.
- A row is **done** when `{{plans}}/<slug>/plan.yml` is complete on `{{defaultBranch}}`.
- A row is **blocked** while a dependency is not done, a gate it names is open, or a question it names in the decision table has neither an answer nor a working assumption.

```bash
npx collab-swarm status      # the whole board
npx collab-swarm next        # the best unclaimed rows
npx collab-swarm claim <slug>
```

## Delivery principles

1. One feature is one plan. No plan, no code.
2. Behaviour comes from the sources, not from invention. A question the sources leave open is recorded in the decision table, not answered in code.
3. A missing external dependency is planned around, never waited on: build against a stand-in and carry one deferred ticket for the real connection.

## Human gates

A gate is work only a human can do: an account, a credential, a contract another team owes, a decision someone must make. A row that names an open gate is not offered to anyone.

### Gate tracker

| Gate | Owner | Blocks | Status | Closed on |
| --- | --- | --- | --- | --- |
| GATE-1 Example: production credentials | Operations | the release milestone | open | |

Status values: `open` blocks; anything else (`decided`, `closed`, a note) does not. Delete the example row once the real gates are listed.

## Decisions

Every decision and every open question is one row in the [decision table]({{decisions}}). This plan holds none of them. A row below names the question it waits for in `Depends on`, as `DECISION-<number>`; a question with a working assumption there does not block.

## Feature register

One row per feature. The `Slug` cell is the plan directory and the branch name, so keep it short, in lower case with hyphens, and stable. `Depends on` may name other slugs in backticks, gates and decisions together.

Column headers are matched by name, so add or reorder columns freely; `Slug` and `Title` are the two the board requires. `Size` is `Small`, `Medium` or `Large`.

### MILESTONE-0 · Foundation

Goal: state what "this milestone is finished" means, in one sentence.

| Slug | Title | Sources | Owner | Size | Depends on |
| --- | --- | --- | --- | --- | --- |
| `example-feature` | One sentence naming the outcome a user gets | where its requirements live | Developer 1 | Small | GATE-1 |

### MILESTONE-1 · Next milestone

| Slug | Title | Sources | Owner | Size | Depends on |
| --- | --- | --- | --- | --- | --- |
| `another-feature` | Another outcome | where its requirements live | Developer 2 | Medium | `example-feature`, DECISION-1 |

## Maintaining this plan

Update a gate's status the day it changes; a stale `open` row hides work the swarm could already start. Add a register row before starting the work, not after: the row is how everyone else learns the work exists.
