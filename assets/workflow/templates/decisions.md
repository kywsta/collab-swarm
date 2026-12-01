# {{project}} decision table

Every decision this project has made, and every question still open, in one place. One row is one decision. Read this file before planning or building: a coding agent never decides a product question in code, and never re-opens a decision that is in force.

## How to use this table

| You want to | Do this |
| --- | --- |
| Find what is decided about a topic | Search this file for the topic word, read the row, then follow its `Applies to` link for the detail |
| Ask a new question | Add a row to **Open questions** with the next free number |
| Keep working while a question is open | Fill in its `Working assumption` and `What a different answer changes` cells |
| Answer a question | Only the decider answers. Move the row to **Decisions in force** and keep its identifier |
| Record a decision that was never a question | Add it straight to **Decisions in force** with the next free number |
| Change an earlier decision | Add the new decision, then move the old row to **Replaced decisions** and name the new one |

- The identifier is `DECISION-<number>`. A number is given once, never reused, and a row is never deleted.
- A cell holds at most two sentences. The detail lives in the document the decision applies to, and the `Applies to` cell links to it.
- Rows in the delivery plan name a decision in their `Depends on` cell. A row that names an open question with no working assumption is not offered to anyone.

## Open questions

Newest first. A question with a working assumption does not block planning; a question with an empty `Working assumption` cell blocks every feature row that names it.

| Decision | Question | Asked by | Decider | Working assumption | What a different answer changes |
| --- | --- | --- | --- | --- | --- |
| DECISION-1 | Example: which plan tiers may redeem a voucher? | Developer 1 | Product owner | Every paid tier may redeem | One eligibility rule in voucher redemption |

Delete the example row once the first real question is listed.

## Decisions in force

Newest first. These are settled: plan and build on them.

| Decision | Topic | What was decided | Why | Decided by | Decided on | Applies to |
| --- | --- | --- | --- | --- | --- | --- |

## Replaced decisions

Kept so that an old citation still leads somewhere. Never build on a row in this table.

| Decision | Topic | What was decided | Replaced by | Replaced on |
| --- | --- | --- | --- | --- |
