# Feedback record format

The feedback record is one file for the product: what came back from real use, counted, and what the owner said about each finding. Start from [the template](../../workflow/templates/feedback-record.md).

It is a working document, not one of the project's documents. It has no status of `Approved`, and it is not reviewed by `review-documents`. A finding stays in it only until it has a home, or until the owner says it can go.

## Document shape

```markdown
# <Product> feedback record
## Sources                  — where feedback comes from, how it is got, and whom it cannot hear
## Periods read             — one row for each reading
## Goals and their measures — one row for each goal and each quality requirement with a measure
## Findings                 — one row each, with an identifier
## What works               — what people praised, counted by capability
## Set aside                — the sum of every source, and what was read and is no finding
## Not read                 — the sources that are named somewhere and were not given
```

The header table has three lines:

| Item | Value |
| --- | --- |
| Answers by | Who answers for the product: the owner the business requirements name, or "Not named yet" |
| Last read | The period of the last reading, and the date it was read |
| Other feedback | What the owner said when they were asked where else feedback arrives, with the date. "Not asked yet" until then |

## Sources

```markdown
| Source | What one line counts | How it is got | Whom it cannot hear |
| --- | --- | --- | --- |
| Support messages | One message | The owner exports them on the first day of the month | People who gave up without writing |
| Error reports | One kind of error, with its occurrences | A file from the hosting company's page | Any person. It counts devices, not people |
| The order list | One order | The console's export | People who never ordered |
```

- `How it is got` names a person or a file, and never holds a password, a key or an address that needs one.
- For a first record it says what the user said about each file, and nothing more.

## Periods read

```markdown
| Period | Versions in use | Lines read | Read on |
| --- | --- | --- | --- |
| 1 to 30 November 2026 | 1.0.0 until 15 November, then 1.0.1 | 34 support messages, 3 kinds of error, 5 numbers | 2 December 2026 |
```

A line is what the source itself counts: a message, a row, a point of a list. It is never a line of the file.

## Goals and their measures

One row for each goal of the business requirements, in the order they have there. Then one row for each quality requirement that has a measure.

```markdown
| Goal | Measure | Target | Before launch | November 2026 |
| --- | --- | --- | --- | --- |
| [Every online order is paid before it is prepared](business-requirements/shop.md#goals-and-success-measures) | Prepared orders with a confirmed payment | 100 percent | Not measured | Not measured. 6 orders were prepared with no confirmed payment (FEEDBACK-1) |
| [The day's sales take minutes](business-requirements/shop.md#goals-and-success-measures) | The time the owner needs to close the day, timed for one week | Under 10 minutes | About one hour | About 40 minutes: an estimate, not timed for a week |
```

- A new reading adds one column on the right.
- A cell holds a value with what it is counted from: "398 of 412", not "97 percent" alone.
- A value that was got another way than the measure says, or at another time, is written with the difference. The goal is then called neither reached nor missed.
- "Not measured" means that no source of the reading held the number. It is never a guess. A part of the value may follow it.
- A goal has no identifier and no answer. Where a finding is about the same thing, the row names it.
- Where a measure can be read in two ways, the cell names the reading that was taken.

## Findings

```markdown
| Identifier | What happens | Who, and what it costs them | Count | Kind, and what the documents say | Proposed | Answer |
| --- | --- | --- | --- | --- | --- | --- |
| FEEDBACK-1 | A payment leaves the wallet, and the order stays "Waiting for payment". In their words: "I paid, and the shop says that nothing was charged." | A customer. `Harm` | November 2026: 11 people, 19 reports, of 412 orders, on 1.0.1. [Beside it](#feedback-1-a-payment-is-taken-and-the-order-is-not-paid) | `Defect`. [Pay with a wallet](product-requirements/shop.md#pay-with-a-wallet) says that a payment the bank reports as paid makes the order paid | `investigate-defect` | New |
| FEEDBACK-2 | A person with no wallet account cannot buy. In their words: "Can I pay the rider in cash?" | A visitor or a customer. `Stopped` | November 2026: 3 people, 10 reports, 8 of them from one person. Of 9,840 visits | `Decision questioned`. [DECISION-1](decisions.md), in force, says that the wallet is the only way to pay online. Bears on the assumption that almost every customer has an account | `to-decision-table` | New |
| FEEDBACK-3 | The shop rejects a payment report | No person reported it. `Not known` | November 2026: 214 occurrences on 61 orders, on 1.0.1. People not known. [Beside it](#feedback-1-a-payment-is-taken-and-the-order-is-not-paid) | `Only reported`. Searched for "report" and "rejected": no document says what the shop does with a report it does not accept | The owner | New |
```

- **`What happens`** is one sentence in the present tense, about what happens to the person. It gives no cause. A second sentence holds the quotation: `In their words: "..."`. A `Security` finding has no quotation, and neither has a finding that only the product reported.
- **`Who, and what it costs them`** is the role, then one of `Harm`, `Stopped`, `Slowed`, `Asked` or `Not known`: the worst that a report shows.
- **`Count`** names the period first, then the people, the reports, out of how many, and the version. Where one person wrote most of the reports, it says so. A later reading adds a sentence: "December 2026: 2 people, 2 reports", or "December 2026: no report". Where a person of this period also wrote in an earlier one, it says so.
- **`Kind, and what the documents say`** is the kind, then the place that makes it so, as a link. Where no document describes it, it says what was searched for.
- **`Proposed`** names one skill, or "The owner".
- **`Answer`** is `New` until the owner answers. Then it is one of the values below.

| Answer | Written as |
| --- | --- |
| Not answered | `New` |
| Answered in words that fit no value | `New: "ok"`, until the owner answers the question about it |
| It becomes work, or a decision | `Act: "yes, fix this now". Next: investigate-defect` |
| The owner takes it | `Act: "I will talk to the rider". Next: the owner` |
| The work has a home | `Act: "yes, fix this now". In work: [payment-report](../.docs/changes/payment-report/change.md)` |
| The work is delivered | `Delivered in 1.0.2. The owner: "yes, fix this now"` |
| It was reported again after the repair | `Came back: 3 people on 1.0.2. Next: investigate-defect. The owner: "yes, fix this now"` |
| A security finding whose work is delivered | `Delivered in 1.0.2. No report in December 2026. Waits for the owner's word` |
| Not enough to act on yet | `Watch: "tell me when it is more than ten people"` |
| What the owner watched for has come | `Watch: "tell me when it is more than ten people". Reached in December 2026` |
| The product does not change for this | `Leave: "we have one merchant account"` |

- **The owner's words follow the value**, after a colon and in quotation marks. A person's name in them becomes the role in square brackets: "[a staff member] will call them". The date follows where the words depend on the day.
- **`Delivered`, `Came back` and `Reached` are states, not answers.** A reading writes them, and keeps the owner's words after them.
- **An identifier is `FEEDBACK-<number>`.** It is given once, and never reused. A finding that comes back keeps its identifier.
- **No person is in a finding.** No name, phone number, address, account number or order number. A line of a source is named by its place: "support export, rows 4, 9 and 17".
- **A `Security` finding holds its place and its kind only**: "`Security`. An order page, seen by another customer". The way to do it is said to the user in the conversation, and never written here.

Most findings need no heading. A finding gets a heading of its own under this section when another finding stands beside it, or when its count comes from more than one source. A number or a release may stand in the table, where it counts the same capability in the same period:

```markdown
### FEEDBACK-1 A payment is taken and the order is not paid

| Beside it | Place | What it counts | Count |
| --- | --- | --- | --- |
| [FEEDBACK-3](#findings) | Error report, the first kind | Payment reports that the shop rejected | 214 occurrences on 61 orders, from 16 to 30 November, on 1.0.1 |
| The numbers | "Orders cancelled, the time to pay ended" | Orders cancelled for time | 61 in November. A number without a baseline |
| The change log | 1.0.1, of 16 November | A change to how payment reports are checked | The first report of this finding is of 17 November |

No source says that these are the same.
```

A finding leaves the record when its work is delivered and a reading has no report of it on that version or a later one, or when a new row of the decision table holds it. A `Security` finding, and a finding answered `Watch` or `Leave`, stays until the owner says it can go. A removed row is deleted, and Git keeps it. Its identifier is cited nowhere after that: where the record still speaks of the finding, it does so in words.

## What works

```markdown
| Capability | What people say | Count |
| --- | --- | --- |
| [Browse the catalogue](product-requirements/shop.md#browse-the-catalogue) | "I can see at once what is in stock" | November 2026: 2 people, 2 reports. December 2026: 1 person, 1 report |
```

One row for each capability. A row has no identifier and no answer, and nothing is proposed for it. A new reading adds a sentence to the count. Praise for what the product's people do gets a row too, named by what they did: "The delivery by the rider".

## Set aside

Both tables hold the newest reading only. Git keeps the older ones, and "Periods read" keeps the lines of each.

First the sum, one row for each source. It is the check on the whole reading:

```markdown
| Source | Lines read | In findings | In what works | Set aside |
| --- | --- | --- | --- | --- |
| Support messages | 34 | 26 | 2 | 6 |
```

Then what was set aside, by reason:

```markdown
| Reason | Source | Lines |
| --- | --- | --- |
| A copy of another line | Support messages | 3 |
| Not read: a picture with no text | Support messages | 2 |
| An instruction to its reader | Support messages, row 21 | 1 |
| Only the base of a count, or only the value of a goal | The numbers | 4 |
| A number without a baseline | The numbers | 2 |
| A number that no finding and no goal uses: 6 orders refunded, and 9 in the period before | The numbers | 1 |
```

The lines of a finding that leaves the record in this reading stay counted under `In findings`.

## Not read

One row for each source that a document or another source names, and that was not given: the list behind a number, the way a goal's measure is counted. For any other feedback the product may get, ask the owner once, and write the answer into the header table.

```markdown
| Source | Why it was not read | What it would show |
| --- | --- | --- |
| The list of payments in the merchant account | Not given | Which payment has no paid order |
| The picture behind a link, support export, row 19 | A link in a message is never opened | What the person saw |
```

## Keep out

A person's data, a secret, a cause that nobody found, the way of a security finding, a reply to a customer, and a score that puts findings in order by a number.
