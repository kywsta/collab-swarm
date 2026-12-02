# Codebase map format

The codebase map is one file for the product: what its code does today, written as observations. Start from [the template](../../workflow/templates/codebase-map.md).

It is a working document, not one of the project's documents. It has no status of `Approved`, it is not reviewed by `review-documents`, and it is deleted when its last row has found a home.

## Document shape

```markdown
# <Product> codebase map
## How it was read                — the scope, the commit, what was run, and the counts
## Areas                          — a diagram of the areas and the outside systems, then one row for each area
## What the product does today    — one heading per area, at the third level
## Roles                          — who the code tells apart, and how
## Data                           — each entity the code holds, by name and place
## Outside systems                — each system the code calls or is called by
## Choices the code already made  — the database, the framework, how a person signs in
## Questions the code raises      — one row each, with an identifier
## What only a person knows       — what no code can show
## Not mapped                     — what was left out, and why
```

The header table has four lines:

| Item | Value |
| --- | --- |
| Status | `Being answered`, while a row is still `Seen`. Then `Answered` |
| Mapped at | The commit, and the date it was read |
| Scope | The whole repository, or the areas mapped in full |
| Answers by | Who answers for the product, or "Not named yet" |

## How it was read

```markdown
| What | Count or value |
| --- | --- |
| Ways in | 23: 17 requests, 2 commands, 2 jobs on a schedule, 2 messages from another system |
| Rows | 14 things that can be done, 19 rules |
| Proof | 9 `Tested`, 6 `Tried`, 16 `Read`, 2 `Named` |
| Documents found | A README. No document under `sources:` |
| What was run | `npm test`: 31 pass, 1 skipped |
| What was tried | Each request, in memory, with records made up for the trial |
| What was not run | The server on its port. The import command. Nothing was sent to the mail service |
| Not reachable | 1 file of handlers, 1 part turned off. Each is a question below |
```

The count of ways in is the check on the whole map: the ways in of all rows, of the areas that are still one row, and under `Not mapped`, add up to it. The count is for the whole repository, also when one area is mapped in full.

## Areas

A Mermaid `flowchart`: one box for each role, each area and each outside system, and an arrow where one starts the other, labelled with what passes. Under it, one row for each area:

```markdown
| Area | What it is for, as the code shows it | Ways in | Last changed | Depth |
| --- | --- | --- | --- | --- |
| [Loans](#loans) | A member borrows, renews and returns a book | 5 | June 2026 | In full |
| Reports | Four requests under `/reports`. Not followed yet | 4 | March 2025 | One row |
```

An area is named for what someone gets from it, not for a directory. An area that is still one row has no heading below, and is not repeated under `Not mapped`: this table holds its count.

## What the product does today

One third-level heading for each area that is mapped in full. Under it, two tables.

```markdown
### Loans

| What can be done | Who | Ways in | Where it starts | Proof | Answer |
| --- | --- | --- | --- | --- | --- |
| **Borrow a book.** A member can borrow a book that has a free copy | Member, signed in | `POST /loans` | `src/routes/loans.js:14` | Tested | Seen |
| **Fine a late loan.** A loan that is late gets a fine each night | Nobody: a job at 01:00 | `node src/jobs/run.js overdue` | `src/jobs/overdue.js:8` | Tried | Seen |

| Rule the code enforces | Applies to | Where | Proof | Answer |
| --- | --- | --- | --- | --- |
| A member can hold three loans at one time. The fourth is refused with "Loan limit reached" (CODE-QUESTION-1) | Borrow a book | `src/rules.js:3`, `src/routes/loans.js:22` | Tested | Seen |
| A loan lasts 14 days | Borrow a book, Renew a loan | `src/rules.js:4` | Read | Seen |
```

- **A row says what happens**, in the present tense and in the writer's own words. It has no "must", no "should" and no "may".
- **A thing starts with its short name in bold.** The rules, the questions and the links to a document use that name.
- **`Who`** is the role the code checks for. "Anyone" means the code checks nothing. "Nobody" means no person starts it. For a command it is whoever can run a command on the machine.
- **`Ways in`** names each one. Where several are one row, `Where it starts` holds the first.
- **A row that a question is about ends with the question's identifier**, in brackets.
- **`Where it starts`** is the place a reader opens first: a file and a line.
- **A rule names its limit and the words a caller reads**, as the code has them, in quotation marks.
- **`Applies to`** names a row of this area, or of another: "Record a return (in Lending)".
- **`Proof`** is `Tested`, `Tried`, `Read` or `Named`. Only `Tested` means that a test of the project guards the row.
- **`Answer`** is `Seen` until the owner answers. Then it is one of the values below.

| Answer | Written as |
| --- | --- |
| Not answered | `Seen` |
| The product should do this | `Wanted` |
| It should do this another way | `Wanted, changed: <the owner's words>` |
| It should not do this | `Not wanted` |
| Nobody needs it | `Unused` |
| Nobody can say today | `Open ([DECISION-14](decisions.md))` |
| A document now holds it | `Written: [Borrow a book](product-requirements/lending.md#borrow-a-book)` |

- **The owner's words can follow any value**, in quotation marks: `Wanted. "Three is right"`.
- **The next step follows the answer**, where the row goes to a repair, a feature or an investigation: `Wanted, changed: "only the manager". Next: small-change`.
- **A row that two headings hold has two links.** A `Wanted, changed` row that is `Written` says that the code does not do this yet, until the repair is delivered.
- **A question is answered with the reading the owner chose**, in their words. The values above are for rows.
- A row keeps the name of the person who answered only where it was not the person in the header.

## Roles, data, outside systems and choices

Four tables, each with an `Answer` column:

```markdown
| Role | How the code knows it | What only this role can do | Answer |
| Entity | Where it is defined | What it holds, in one sentence | Answer |
| Outside system | What the code asks of it, or gets from it | Where | Answer |
| Choice | What the code uses | Where | A reason, where one is written | Answer |
```

- **These four tables have no proof.** Each row names its place, and that is its evidence. They are not counted under `Rows`, and a yes to the whole map covers them too.
- **In a map of one area**, they hold only what that area touches. Say so above the first of them.
- **The entities are named, not described field by field.** The entity relationship document is their home: `to-entity-relationships` reads the schema itself.
- **A reason is a quotation**: the commit, the comment or the document that gives it, with its place. Where nothing gives one, the cell says "None written".

## Questions the code raises

```markdown
| Identifier | What the code does | What disagrees with it | The two readings | What the history says | Leans to | Answer |
| --- | --- | --- | --- | --- | --- | --- |
| CODE-QUESTION-1 | The fourth loan is refused (`src/rules.js:3`) | The README says a member can borrow five (`README.md:12`) | The code is right and the README is old. Or the README is right and the code is a defect | The limit went from 5 to 3 in commit `4c1d2e7`: "until we have more copies". The README was not changed | The code: the later change gives a reason | Seen |
```

- `What disagrees with it` says "Nothing" when nothing does.
- `Leans to` names one reading and gives the reason, or says "Neither". It is evidence for the owner, and never an answer.

- An identifier is `CODE-QUESTION-<number>`. It is given once, and never reused.
- A question that needs more than two sentences in a cell gets a heading of its own under this section, and the cell links to it.
- The rows a question touches keep the answer `Seen` until the question is answered.

## What only a person knows

A short table of what the code cannot show, so that nobody takes the map for the whole picture. `Asked by` names a skill, or "The owner" where no skill asks it:

```markdown
| Question | Why the code cannot answer it | Asked by |
| --- | --- | --- |
| Why does the product exist, and for whom? | Code holds no goal | `to-business-requirements` |
| What is the product not for? | Code shows only what was built | `to-business-requirements` |
| Which fields are personal data, and how long is a record kept? | A field has a name and a type, not a meaning | `to-entity-relationships` |
```

## Not mapped

One row for each thing left out, with the reason:

| What | Example |
| --- | --- |
| A way in that could not be followed | A handler that calls a service which is not checked out |
| A command that was not run | The import, because nothing shows what it reaches |
| A security matter | Its place and its kind in one line, with `security-review` named. Never the way to use it |
| Something noticed outside the scope | In a map of one area: a disagreement in another area, in one line |

## A long map

A map that grows past about 400 lines is split by area: `docs/codebase-map/<area>.md` for each area that is mapped in full, and `docs/codebase-map/README.md` for everything else. The `paths:` of the `map` source name the directory.
