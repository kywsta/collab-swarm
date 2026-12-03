# Business requirements format

A business requirements document is read by people who approve budgets and by agents that plan features. Both must find the same rule in the same place. Start from [the template](../../workflow/templates/business-requirements.md), and keep [the shape every document shares](../../workflow/DOCUMENTS.md#the-shape-every-document-shares).

## Document shape

```markdown
# <Product or area> business requirements
## Related documents            — the three other documents, by link
## Summary                      — the problem and the outcome, in five sentences
## Background and problem       — what happens today, with facts
## Goals and success measures   — a table: goal, measure, how it is measured
## People and roles             — a table: role, who they are, what they need
## Scope                        — in scope, out of scope with reasons
## Business process             — a flow diagram, then the steps as a table
## Business rules               — a table, one rule per row
## Business requirements        — one heading per area, one row per requirement
## Quality requirements         — a table, each with a measure
## Assumptions and dependencies — a table, each with an owner
## Open questions               — links to rows in the decision table
```

One file per product or area. A project with several products keeps the rules they all share in one file, named for the whole programme, and each product's file links to it.

## What belongs here

| Belongs in business requirements | Belongs somewhere else |
| --- | --- |
| "A participant is checked in once for each event." | "The Check-in button is disabled after a scan." → product requirements |
| "Only organisers can publish winners." | "The role field accepts `organiser` or `volunteer`." → entity relationship document |
| "Results appear within five seconds of a vote." | "Results are cached at the edge for two seconds." → a feature plan's specification |
| "Guests are in scope; suppliers are not." | "We chose option B on 9 November." → decision table, linked from the rule |

The test for a requirement: could a stakeholder who has never seen the product say whether it is right? Then it belongs here.

## Identifiers

| It names | Form | Example |
| --- | --- | --- |
| A business rule | `BUSINESS-RULE-<number>` | `BUSINESS-RULE-04` |
| A business requirement | `<AREA>-<number>`: the area heading in capital letters and hyphens | `ADMIN-VOTING-01`, `PARTICIPANT-CHECK-IN-03` |
| A quality requirement | `QUALITY-<number>` | `QUALITY-02` |

- Use two digits or more, so rows sort in order.
- Numbers are given in order and never reused. A withdrawn row stays, with `Withdrawn` in its priority cell and the decision that withdrew it.
- The area in an identifier is the heading the row sits under. A reader can find the row from the identifier alone.
- An identifier is unique in the whole project. Where a project has more than one business requirements file, the numbers of the business rules and of the quality requirements go on from the last number of the other files.

## Business rules

```markdown
| Identifier | Rule | Why | Decision |
| --- | --- | --- | --- |
| BUSINESS-RULE-04 | A person can vote for one contestant only. | One vote for each person keeps the award fair. | [DECISION-18](../decisions.md) |
```

A rule is one sentence that is either obeyed or broken. Write the case that surprised someone as an example under the table, with real values.

## Business requirements

```markdown
### Admin voting

| Identifier | Requirement | Priority | Source |
| --- | --- | --- | --- |
| ADMIN-VOTING-01 | An organiser can open and close the voting window. | Must have | Organiser workshop, 2026-10-20 |
```

| Column | What to write |
| --- | --- |
| Requirement | One sentence. Who can do what, or what must be true. No screen, field or technology |
| Priority | `Must have`, `Should have`, `Could have`, or `Withdrawn`. Full words, never a letter |
| Source | Who asked for it, or the material it comes from: a mockup, a meeting, a regulation |

## Diagrams

- **Business process** — a Mermaid `flowchart`, left to right, one box per step, every arrow labelled when the path depends on a condition. The table under it has one row per box.
- **People and systems** — a second `flowchart` only when more than one system or team is involved.

## Keep out

Screens, field names, data types, technology choices, estimates and delivery dates, a version table or change log (Git is the history), and anything a stakeholder did not confirm.
