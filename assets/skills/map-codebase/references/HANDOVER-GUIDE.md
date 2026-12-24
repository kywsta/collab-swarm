# Recording Answers and Handing Over

Reference tables for Step 6 of [Map an Existing Codebase](../SKILL.md). Read this file once the owner has answered the codebase map and you are recording answers or handing rows over to downstream skills.

## Recording the owner's answers

The owner answers in their own words. Write the value their words mean into the `Answer` cell, and their words after it. Where their words fit no value, ask. With nobody to ask, the row stays `Seen`. Write who answered into the header.

| What was answered | What you write |
| --- | --- |
| A row | One of the five values, and the owner's words where they said more than the value |
| A question | The reading the owner chose, in their words. The five values are for rows, not for questions |
| The rows a question names | The value that follows from the owner's reading. A row the reading does not settle stays `Seen`, and you say which |
| Something nobody can say today | `Open`, with a link to a row that `to-decision-table` writes now: both readings in the question, who can answer it, and no working assumption that the owner did not give |
| Something the code lacks, and the owner wants | No row has it. It is named in the answer of its question, and goes to `new-feature` |

## Routing each answered row

To hand over is to name the skill and the rows it gets, in the map and in the report. Run only what the user asked for in this session, and `to-decision-table` for each `Open` row, because that value needs its link. This skill writes none of the documents below.

| What was answered | Where it goes |
| --- | --- |
| `Wanted` rows, and the rules among them | The document skills, in the order of the next table |
| A question the owner answered by choosing how the product behaves | `to-decision-table`, as a decision in force with the owner's name and the date. Who decided then outlives the map |
| `Wanted, changed` or `Not wanted`, where the repair is known | `small-change`, with a test that fails first. It judges for itself whether the change is small |
| `Wanted, changed` or `Not wanted`, where the change is larger, and anything the code lacks | `new-feature`, which writes it down and places it in the delivery plan |
| A behaviour whose cause is not known, and a remark of the owner that something goes wrong | `investigate-defect` |
| `Unused` | `small-change` where removing it fits one ticket, and `new-feature` where it does not. Removing code is a change like any other, and this skill removes nothing |
| A document of the repository that an answer shows to be old, such as a README | `small-change` |
| A security matter | `security-review`, for that area |
| How the code is built | [`to-rules`](../../to-rules/SKILL.md), when the repository has no rule set |

A row that goes to a repair, a feature or an investigation says so after its answer: "Next: `small-change`". The map then holds the handover, and a later session finds it there.

## What each document skill takes from the map

Each document takes something else from the map, and asks the owner for the rest:

| Document | What the map gives it | What only a person can add |
| --- | --- | --- |
| Business requirements, first | The rules the owner called `Wanted`, and the roles the code knows | Why the product exists, whom it is for, its goals, its scope, and which rules are the business's own |
| Product requirements | The `Wanted` rows of each area, with their states and the words of each refusal | What is out of scope, how each capability is judged, and the words the map does not hold |
| Entity relationship document | The entities and fields. This is the part the code shows best | What a field means, which fields are personal data, and how long a record is kept |
| Decision table | The choices the code already made, for `to-decision-table` to gather. It shows the list first, and keeps only a choice that is hard to reverse | The reason, who decided, and when. A reason nobody knows is written as "Reason not recorded" |
| API contract, where programs talk to each other | The operations, what they take and return, and their errors | Who the callers are, and what is promised to them |
| Design brief, where a person looks at the product | The surfaces and the states the code draws | Who uses it and where, and the principles |
| Domain vocabulary | The words the code uses, and each pair of words for one thing | Which word is right |

## Handover report

Report in [plain names](../../../workflow/topics/plain-names.md#plain-names):

| Part | What it says |
| --- | --- |
| **Answered** | How many rows have each answer, and how many are still `Seen` |
| **Handed over** | Each skill named above, with the rows it gets, and whether it was started |
| **Worth a second look** | Rows that only the yes to the whole map covers, and that look like a case nobody thought of |
| **Still one row** | The areas that are not mapped in full yet |
| **Next** | Usually `to-business-requirements`, because every other document traces to it |
