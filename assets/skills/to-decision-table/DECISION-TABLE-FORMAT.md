# Decision table format

The file at `sources: decisions:` in `collab-swarm.yml` is Markdown a team edits by hand, and the delivery board reads. Start from [the template](../../workflow/templates/decisions.md).

## Document shape

```markdown
# <Project> decision table
## How to use this table      — the six things a reader does here
## Open questions             — waiting for an answer
## Decisions in force         — settled: plan and build on these
## Replaced decisions         — kept so old citations still lead somewhere
```

A row lives in exactly one of the three tables, and moves between them as its state changes.

```mermaid
stateDiagram-v2
    [*] --> OpenQuestion: someone asks
    [*] --> InForce: decided without a question
    OpenQuestion --> InForce: the decider answers
    InForce --> Replaced: a newer decision replaces it
```

| State | Table | The board treats a feature row that names it as |
| --- | --- | --- |
| Open question, no working assumption | Open questions | Blocked |
| Open question, with a working assumption | Open questions | Free to plan; the plan marks what is assumed |
| In force | Decisions in force | Free |
| Replaced | Replaced decisions | Free; the plan follows the newer decision |

## The identifier

`DECISION-<number>`: `DECISION-1`, `DECISION-12`. The number is unique in the whole project, is given once, and is never reused. A row is never deleted.

The board also reads the short form `D12` and the spoken form `Decision 12`, and treats all three as the same row. Write the full form in new text.

## Open questions

```markdown
| Decision | Question | Asked by | Decider | Working assumption | What a different answer changes |
| --- | --- | --- | --- | --- | --- |
| DECISION-14 | May a guest see prices before signing in? | Developer 2 | Product owner | Listings and details are open; payment needs an account | One redirect rule and the entry points on the guest home screen |
```

| Column | What to write |
| --- | --- |
| Decision | The identifier |
| Question | The whole question, answerable by someone who was not in the conversation |
| Asked by | The person, role or feature plan that raised it |
| Decider | The one person or role who may answer |
| Working assumption | What the team builds on until the answer comes. Empty when work must wait |
| What a different answer changes | The files, rules or screens that would change, so the cost of waiting is visible |

An empty `Working assumption` cell is what blocks a feature row. Leave it empty on purpose, never by accident: write `None` or a dash only when work really must wait.

## Decisions in force

```markdown
| Decision | Topic | What was decided | Why | Decided by | Decided on | Applies to |
| --- | --- | --- | --- | --- | --- | --- |
| DECISION-9 | Guest wristband numbers | Guest wristbands are numbered from 001 to 999 in one series. | The print supplier can only print three digits. | Product owner | 2026-11-09 | [Wristbands](business-requirements/check-in.md#wristbands), [Wristband](entity-relationships.md#wristband) |
```

| Column | What to write |
| --- | --- |
| Decision | The identifier. An answered question keeps the identifier it had |
| Topic | Two to four words a reader would search for |
| What was decided | The decision as a statement that is either followed or broken. At most two sentences |
| Why | The reason, or the option that was rejected and why |
| Decided by | The person or role |
| Decided on | The date, as year-month-day |
| Applies to | One link per document section the decision changed, or `No document change`. Where the document it shapes is not written yet, or the section is not changed yet: `Not written yet:` with the name of the document, or `Not changed yet:` with a link to the section. Each is replaced by links when the change is made |

## Replaced decisions

```markdown
| Decision | Topic | What was decided | Replaced by | Replaced on |
| --- | --- | --- | --- | --- |
| DECISION-4 | Guest wristband numbers | Guest wristbands are numbered from 0001 to 0500. | DECISION-9 | 2026-11-09 |
```

The row keeps its old wording. `Replaced by` names the decision in force.

## Architecture decisions

The table lists every kind of decision: business, product, data and architecture. An architecture decision is a row like any other, in the same number series.

Record one only when all three are true. A choice that fails any of them is not a row:

| Condition | The test |
| --- | --- |
| Hard to reverse | Changing it later costs weeks, not hours |
| Surprising without context | A future reader would ask "why did they do it this way?" |
| A real trade-off | There was a second option, and a reason it lost |

What usually passes: the shape of the system, a technology the project is tied to (a database, a message service, a sign-in provider), how two parts of the system talk to each other, who owns which data, a deliberate step away from the usual way, and a limit the code cannot show, such as a rule from a regulator.

Where each kind of technical choice lives:

| The choice | Example | Its home |
| --- | --- | --- |
| Hard to reverse, and many features depend on it | "DynamoDB is the only database." | A row in this table |
| The same, when the rejected options or the consequences must be remembered | Choosing one framework over two others | A row, and a [decision record](DECISION-RECORD-FORMAT.md) the row links to |
| How the code is shaped now: layers, patterns, conventions | "Every endpoint validates through a form request." | The rule set's `STACK.md`; the row that set it links there |
| A choice inside one feature | "This screen keeps its filter in the address bar." | That feature plan's specification |

```markdown
| Decision | Topic | What was decided | Why | Decided by | Decided on | Applies to |
| --- | --- | --- | --- | --- | --- | --- |
| DECISION-12 | Database | DynamoDB is the only database. Nothing is copied to a second store. | One store is enough for the reports the event needs, and a copy can fall out of step. | Technical lead | 2026-10-30 | [Decision record](architecture-decisions/decision-12-dynamodb-is-the-only-database.md), [Stack profile](../.collab-swarm/rules/api/STACK.md) |
```

## What the board reads

- Any table with a `Decision` column is read as a decision table.
- A row counts as answered when it has a `What was decided` cell (or `Answer`) with text in it, or a `Status` cell that says anything other than `open`.
- A row counts as assumed when its `Working assumption` cell has text. The board reports an assumption as an assumption, never as an answer.
- The `Question` cell, or the `Topic` cell when there is no question, is the name the board shows beside the identifier.
- The same table shape inside the delivery plan is still read, and the two are merged. Keep every decision in this file, so there is one place to look.

## Keep out

- **Choices inside one feature**, and conventions of the code. The first belong to the feature plan's specification, the second to the rule set. Only a choice that passes the three conditions under [Architecture decisions](#architecture-decisions) is a row.
- **Task status.** "Done", "in progress" and dates of work belong to the delivery plan and to Git.
- **Long text.** More than two sentences in a cell means the detail belongs in the document the decision applies to.
- **Secrets**, and anything the decider did not confirm.
