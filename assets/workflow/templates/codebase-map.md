# Product codebase map

What the code does today, written as observations. Nothing here is a requirement until the owner has answered it.

| Item | Value |
| --- | --- |
| Status | Being answered |
| Mapped at | The commit, and the date it was read |
| Scope | The whole repository, or the areas mapped in full |
| Answers by | Who answers for the product, or "Not named yet" |

## How it was read

| What | Count or value |
| --- | --- |
| Ways in | The count, and how many of each kind |
| Rows | Things that can be done, and rules |
| Proof | How many rows are `Tested`, `Tried`, `Read` and `Named` |
| Documents found | The documents about the product, and which of them `sources:` names |
| What was run | Each command, and its result |
| What was tried | What was done on a local copy, and with which records |
| What was not run | Each command or part that was left alone, and why |
| Not reachable | Code that no way in reaches. Each is a question below |

## Areas

```mermaid
flowchart LR
    PERSON["A role"] -- "what they ask for" --> AREA["An area"]
    AREA -- "what it sends" --> OUTSIDE["An outside system"]
```

| Area | What it is for, as the code shows it | Ways in | Last changed | Depth |
| --- | --- | --- | --- | --- |
| An area, named for what someone gets from it | One sentence | A count | The month of its last commit | In full, or One row |

## What the product does today

### An area

| What can be done | Who | Ways in | Where it starts | Proof | Answer |
| --- | --- | --- | --- | --- | --- |
| **A short name.** One sentence that says what happens | The role the code checks for | Each way in | A file and a line | Tested, Tried, Read or Named | Seen |

| Rule the code enforces | Applies to | Where | Proof | Answer |
| --- | --- | --- | --- | --- |
| The rule, with its limit and the words a caller reads. The identifier of a question about it, in brackets | The names of the things it applies to | A file and a line | Tested, Tried, Read or Named | Seen |

## Roles

| Role | How the code knows it | What only this role can do | Answer |
| --- | --- | --- | --- |
| A role | Where it is set and where it is checked | One sentence | Seen |

## Data

| Entity | Where it is defined | What it holds, in one sentence | Answer |
| --- | --- | --- | --- |
| An entity | A file and a line | One sentence | Seen |

## Outside systems

| Outside system | What the code asks of it, or gets from it | Where | Answer |
| --- | --- | --- | --- |
| A system | One sentence | A file and a line | Seen |

## Choices the code already made

| Choice | What the code uses | Where | A reason, where one is written | Answer |
| --- | --- | --- | --- | --- |
| What was chosen between | What the code uses | A file | A quotation with its place, or "None written" | Seen |

## Questions the code raises

| Identifier | What the code does | What disagrees with it | The two readings | What the history says | Leans to | Answer |
| --- | --- | --- | --- | --- | --- | --- |
| CODE-QUESTION-1 | One sentence, with its place | The other place and what it says, or "Nothing" | Each reading, in one sentence | The later commit and its message, or "Nothing" | One reading with the reason, or "Neither" | Seen |

## What only a person knows

| Question | Why the code cannot answer it | Asked by |
| --- | --- | --- |
| Who answers for the product? | Code names no owner | `to-business-requirements` |
| Why does the product exist, and for whom? | Code holds no goal | `to-business-requirements` |
| What is the product not for? | Code shows only what was built | `to-business-requirements` |
| Which fields are personal data, and how long is a record kept? | A field has a name and a type, not a meaning | `to-entity-relationships` |

## Not mapped

| What | Why |
| --- | --- |
| A way in, a command, a security matter, or something noticed outside the scope | The reason it was left out, or the skill it goes to |
