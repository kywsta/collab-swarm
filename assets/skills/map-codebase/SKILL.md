---
name: map-codebase
description: Write down what a product that already has code does today — every way in, what each lets a person or a program do, the rules the code enforces, the data it holds, and each place where the code, its tests and its own documents disagree — as a map of observations, then put each line to the owner. Use when a repository has code and no documents, when an area that no document describes is about to be changed, when a team takes over a product, or when someone asks "what does this code do?" about more than one feature. It writes no requirement and changes no code. The document skills write what the owner confirmed.
---

# Map an Existing Codebase

Every plan in this workflow is written from documents. A product that was built before its documents has code and none of them, so a plan there is written from what an agent guesses the code is for.

This skill writes down **what the code does today**, and puts each line to the owner. Three things hold from the first step to the last:

| Rule | What it means |
| --- | --- |
| **The code shows what is, not what was meant** | Every line of the map is an observation with its place in the code. A mistake that was never noticed looks exactly like a rule |
| **The code never shows why** | A reason is written only where something states it: a commit message, a comment, a document. It is quoted, with its place |
| **Only the owner turns an observation into a requirement** | Nothing goes from the code into the business requirements, the product requirements or the decision table until a person has said that it is wanted |

It reads. It changes no code and repairs nothing. It writes one document, the map, and names it under `sources:` so that every agent reads it. Read the [map format](CODEBASE-MAP-FORMAT.md) and [how the documents connect](../../workflow/DOCUMENTS.md#a-product-built-before-its-documents) before starting.

**Who does which step.** Steps 1, 2, 4, 5 and 6 are yours. The count of step 2 is the frame of the whole map, so you make it yourself, with a search or a command that changes nothing where you can. Following the ways in, in step 3, goes to [readers](../handing-over/SKILL.md#send-readers) when it is more than you will cite: one reader for each area, given the ways in of that area, their places, and the table of step 3 as its questions. A reader reads, and runs nothing of the product, so a row from its report has the proof `Read` or `Named`. `Tested` and `Tried` are yours: you run the tests and the local copy. Open the place of every row that becomes a question in step 4, and of every rule with a number, and read the lines around it. A row that you did not open keeps the reader's proof, and `What was read` says how many rows came from readers and were not opened. The map is its own handover between sessions: it says which areas are still one row, and the next pass reads it first.

## 1. Fix the scope and read the ground

| Asked for | The scope |
| --- | --- |
| "Map this codebase", in a project with no documents | The whole repository: every area, with one row for each thing a person or a program can do |
| "Map the orders", or an area that is about to be changed | That area in full. Every other area is one row: its name, and how many ways in it has |
| A project that has some documents | The areas no document describes. A capability the product requirements already have is not mapped again. Where the code does something other than the document says, that is a [question](#4-collect-what-does-not-fit) |
| A project with several code repositories | The product, not one repository. Follow a way in from the app into the service it calls, and name the repository in each place |

A project has no documents when `sources:` names no business requirements, no product requirements and no entity relationship document. A README is not one of them, and neither is a decision table or a delivery plan that holds only its example rows. They are evidence.

When one area is mapped in full, four things hold:

- **The count of ways in is for the whole repository**, so that the size of what is not mapped can be seen.
- **A way in belongs to one area, and is counted there.** Where a way in of another area changes a record of the area mapped in full, what it does is a row here. The row names the way in and the area that counts it.
- **Roles, data, outside systems and choices** hold only what the area touches, and the map says so.
- **What you notice outside the scope** is one line under `Not mapped`. It is not followed.

A repository too large to read in one pass is mapped in two depths: every area as one row first, then one area in full for each pass. Say which areas are still one row.

Then read what the repository already says about itself, in this order. Each is evidence of what someone meant at some time. None of them is the answer.

1. `collab-swarm.yml`, for `sources:` and `repositories:`, and each document that exists.
2. The README and every other document about the product. The agent files and the skills that collab-swarm installed are instructions, not evidence.
3. The rule set's `STACK.md`, under `.collab-swarm/rules/`, when there is one. It says how the code is built; this skill does not repeat it.
4. The package manifest, the settings and the names of the environment variables: which programs can be started, which outside systems are named, and which parts are turned off.
5. The tests: what someone wanted to hold, and what is skipped.
6. The Git history: when each area last changed, and the commit messages that give a reason.

Write down the commit you read, and the last commit that changed the product when that is another one. A map is true for one commit.

Done when the scope is named, the commit is written down, and you know which documents exist and which do not.

## 2. Find every way in

A way in is a place where something outside the code starts it. What the product does is what its ways in let someone do, so the map is built from them.

| Kind of way in | Where it is registered |
| --- | --- |
| A request from a person or a program | The table of routes, the handlers a server registers, a schema of queries |
| A screen | The app's router, its navigation, its list of pages |
| A command | The scripts of the package manifest, the entry points a person runs by hand |
| A job on a schedule | The scheduler's settings, a file of timed jobs, the schedules of the build pipeline |
| A message from another system | A handler that another system calls, a reader of a queue, a subscriber to an event |
| A rule inside the database | A trigger, a constraint, a migration that changes records |

These rules hold for this list:

- **Find a way in where it is registered, not by the name of a file.** A handler that nothing registers is not a way in.
- **Count them.** The count goes into the map. Every way in ends in exactly one row of the map, in an area that is still one row, or under `Not mapped` with the reason. A map with no count cannot be told from a map that missed half the product.
- **Count each way in once.** A job that a schedule and a person can both start is one. A message from another system is one, and it is a message also when it stands in the table of routes.
- **A command that serves only the developers is not a way in**: the tests, the build, a formatter. The command that starts the product is one.
- **A schedule in the repository shows what is meant to run.** Whether it is installed on the machine is a question for a person.
- **List what no way in reaches.** A file of handlers that nothing registers, and a part that a setting turns off, go on a second list. They look like capabilities and are not. Each becomes a question in step 4.

Done when every way in is on a list with its place, the count is fixed, and the code that no way in reaches is on a second list.

## 3. Follow each way in

Read each way in from where it starts to what it changes. Write down what you find, not what you expect.

| What to find | Where the code says it | Part of the map |
| --- | --- | --- |
| Who can start it | The checks in front of the action: signed in, a role, a record that belongs to the caller | Roles |
| What they get | The effect: a record made or changed, a message sent, an answer given | What the product does today |
| What it refuses, and how | Each check that stops the action, with the words the caller reads | Rules the code enforces |
| The numbers | Each limit, price, period and count, with the name the code gives it | Rules the code enforces |
| The states | Each status a record can have, and what moves it from one to the next | Rules the code enforces |
| The data | The schema, the migrations, the models: each entity with the fields it holds | Data |
| The other systems | Each system the code calls or is called by, and what for | Outside systems |
| What is already chosen | The database, the framework, a payment provider, how a person signs in | Choices the code already made |

Group the ways in by what someone gets:

- **One row is one thing a person or a program can do**, named from their side in plain words: "Borrow a book". Not the route, and not the name of a class. The name stands in bold at the start of the row, and the rules and the links use it.
- **The command that starts the product has a row too**, in an area for running it: how it is started, and where it keeps its records.
- **Several ways in can be one row**, when they do the same thing for the same person.
- **A rule is a row of its own**, in the table of rules. The owner answers a rule apart from the capability it belongs to. A limit, a period, a price and a rule about who can do something each get a row.
- **The checks of form of one action are one rule**: "A book needs a title and an ISBN". A map with a row for every check is too long to answer.
- **Every line says what happens**, in your own words: "can", "is refused", "is set to". The words "must", "should" and "may" belong to a requirement, and a map has none of them. The code's own words, such as a message a caller reads, are kept as they are, in quotation marks.

Give each row a proof:

| Proof | What it is |
| --- | --- |
| `Tested` | A test of the project that passes shows it. The test stays, and runs again. A test that calls the code behind a way in counts for what that code does |
| `Tried` | You did it on a local copy in this session and saw the result. No test of the project guards it |
| `Read` | You read the whole path, from the way in to the effect, and the row names the file and the line. Also a row that says nothing does something, after you searched for it |
| `Named` | You conclude it from a name, a comment or a document, and did not read the path. Say what is missing |

A local copy is the product on this machine with records you made up: started as a program, or called in memory the way its own tests call it. A row whose parts have different proofs takes the weakest of them, or is split in two.

Four limits hold while you read and run:

- **Read the settings before you run anything.** Run the project's own tests, and start the product only as a local copy that reaches no other system. Where you cannot tell what a command reaches, do not run it, and say so.
- **Change no code.** Try something with code passed on the command line where you can. A file you make for a trial is made where Git ignores it, and deleted before you finish.
- **Never print a secret.** Say where it is and what kind it is. Tell the user as soon as you find one, when someone is there. In every case it is the first line of the message in step 5, and a matter for `security-review`. A default password written in the code is a secret too. Look at a settings file by the names of its keys first, and do not show a value again once it looks like a secret.
- **Copy no person's data.** Sample data and a copy of a database can hold real people. Name the field, never a value.

Done when every way in in the scope belongs to one row, and every row of things and of rules says who, what, where in the code, and with which proof.

## 4. Collect what does not fit

These lines are worth more than the rest of the map. Each is a place where the code may not be what the owner wants, and only the owner can say.

| Kind | Example | The two readings are usually |
| --- | --- | --- |
| Code that no way in reaches | A file of handlers that nothing registers. A part that a setting turns off | Still wanted, and waiting. Or given up, and the code can go |
| Two ways in, two rules | The form refuses a second book with the same number. The import does not | One of them lacks a check. Or the difference is wanted |
| A document and the code disagree | The README says five loans. The code refuses the fourth | The code is right and the document is old. Or the document is right and the code is a defect |
| A test and the code disagree | A test that is skipped, a test that fails, a test whose name says more than it checks | The test holds a rule that was given up. Or the rule was never built |
| Promised, and not there | The README names reminders. No code sends one | Never built, and still wanted. Or not wanted any more |
| Started, and not finished | A note that says "to do". A field nothing reads. A role nothing gives | Planned, and waiting. Or left over |
| A rule in one place only | A check in the screen that the server does not make | The other place lacks it. Or one place is enough |
| A number with no reason | A limit, a price or a period that nothing explains | It is the owner's own rule. Or it was a first guess that nobody confirmed |
| A case nobody seems to have thought of | A title with a comma breaks the import. A number of copies below zero is accepted | It cannot happen in real use. Or it is a defect |

Numbers with no reason can be one question together. Each number keeps its own rule row, and is answered there.

Two rules tie the questions to the rows:

- **A row that a question is about names it**: the identifier stands at the end of the row. That is how the owner, and step 6, know which rows a yes to the whole map does not cover.
- **When you cannot tell a rule from a mistake, make it a question.** A yes to the whole map confirms every row that names no question.

Write each as a question, in this shape:

| Part | What it holds |
| --- | --- |
| What the code does | One sentence, with its place |
| What disagrees with it | The other place, and what it says. "Nothing", when nothing disagrees |
| The two readings | Each in one sentence, as in the table above |
| What the history says | The later commit and its message, when the history shows which came later. That is evidence. It is still not the answer |
| Where the evidence leans | To one reading, with the reason in one sentence. Or to neither |

You do not choose a reading. Where the evidence leans one way, say so and say why. Where it does not, say that too.

A fault that lets someone see, change or take what they must not, or stop the product for everyone, is not examined here. Give it one line under `Not mapped`, and name `security-review`. Where anyone can read the repository, that line holds the place and the kind only, and the rest goes to the user in the session. Where such a fault is also one of the kinds above, it stays a question, and the question names `security-review` too.

Done when each thing that does not fit is a question with its places and both readings, and you have chosen no reading yourself.

## 5. Write the map and put it to the owner

Write the map as the [format](CODEBASE-MAP-FORMAT.md) says, starting from [the template](../../workflow/templates/codebase-map.md). The default path is `docs/codebase-map.md`. Writing an observation needs no yes, because it changes the meaning of no document. Every row starts with the answer `Seen`.

For a first map, add it under `sources:` in `collab-swarm.yml` as `map`, with a `label:`, its `paths:` and this `use:` line, and run `npx collab-swarm sync`:

```yaml
  map:
    label: Codebase map
    paths:
      - docs/codebase-map.md
    use: What the code does today where no document says it yet. An observation, not a requirement. A row answered `Seen` is not confirmed by anyone
```

Check the map before you show it:

| Check | Holds when |
| --- | --- |
| Every way in is counted once | The ways in of all rows, of the areas that are still one row, and under `Not mapped`, add up to the count from step 2 |
| No row is a requirement | No line of your own words says "must", "should" or "may". A quotation is kept as it is |
| No row explains without a source | No row says why the code is as it is, except as a quotation with its place. Where the evidence leans is not such a reason |
| Nothing private is in it | No secret, and no value from a person's record |

Then show the owner one message:

| Part | What it holds |
| --- | --- |
| **First** | An exposed secret, by its place and its kind, and one line for each security matter. Left out when there is none |
| **What was read** | The scope, the commit, and the counts: ways in, rows, and how many rows have each proof. What was not read or run, and why |
| **What the product does today** | The areas as a diagram, and under it one line for each area with how many things and how many rules it has. The rows themselves are in the map |
| **Questions the code raises** | Each as one row: its identifier, what the code does, what disagrees, the two readings, and where the evidence leans. The detail stays in the map |
| **What only a person knows** | What no code can show: who answers for the product, why it exists, whom it is for, what it is not for. It is named here and asked by `to-business-requirements` |
| **How to answer** | The five answers below, and the three rules for them |

Where nobody is named as the owner, the map's header says "Not named yet", and who answers for the product is the first line of what only a person knows.

The owner gives each row one answer:

| Answer | What the owner says | What follows in step 6 |
| --- | --- | --- |
| `Wanted` | The product should do this, as the code does | The document skills write it |
| `Wanted, changed` | The product should do this, but not this way | The documents say what is wanted. The difference becomes a repair or a feature row |
| `Not wanted` | The code does it, and should not | A repair, or a feature row that removes it |
| `Unused` | Nobody needs it | A row that removes the code. This skill removes nothing |
| `Open` | Nobody can say today | A question in the decision table, linked from the row |

Three rules hold for the answers:

- **An answer is the owner's.** You never fill one in, also not for a row that looks obvious.
- **A yes to the whole map** covers the rows that name no question, in every table of the map. Each question needs an answer of its own.
- **No answer is not a yes.** A row nobody answered stays `Seen`, and nothing is written from it.

A request that only asks for the map, such as "map this codebase", ends with this message. Stop there.

Done when the map is written and passes the four checks, `sync` has run, and the owner has the message.

## 6. Record the answers and hand over

The owner answers in their own words. Write the value their words mean into the `Answer` cell, and their words after it. Where their words fit no value, ask. With nobody to ask, the row stays `Seen`. Write who answered into the header.

| What was answered | What you write |
| --- | --- |
| A row | One of the five values, and the owner's words where they said more than the value |
| A question | The reading the owner chose, in their words. The five values are for rows, not for questions |
| The rows a question names | The value that follows from the owner's reading. A row the reading does not settle stays `Seen`, and you say which |
| Something nobody can say today | `Open`, with a link to a row that `to-decision-table` writes now: both readings in the question, who can answer it, and no working assumption that the owner did not give |
| Something the code lacks, and the owner wants | No row has it. It is named in the answer of its question, and goes to `new-feature` |

Then hand over. To hand over is to name the skill and the rows it gets, in the map and in the report. Run only what the user asked for in this session, and `to-decision-table` for each `Open` row, because that value needs its link. This skill writes none of the documents below.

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
| How the code is built | `to-rules`, when the repository has no rule set |

A row that goes to a repair, a feature or an investigation says so after its answer: "Next: `small-change`". The map then holds the handover, and a later session finds it there.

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

When a document skill has written a row, come back to the map: set the row's answer to `Written`, with a link to each heading that now holds it. A `Wanted, changed` row says after its link that the code does not do this yet, until the repair is delivered. The map gets shorter as the documents grow.

- **A yes to the whole map is a thin yes.** A document skill still shows what it will write, and gets its own yes. It starts [its handover note](../handing-over/SKILL.md#the-handover-note) with the rows it takes, as what the material states, each with its row of the map as the place and the owner's answer beside it. A row enters `Settled` only after that skill's own yes.
- **A row that is `Written` is no longer evidence.** The document is. Where they differ, the document holds.
- **The map is true for its commit.** Before a plan relies on a row, look at what changed in the row's files since then, and map that area again where it moved.
- **A finished map is removed.** When every row is `Written`, or ended as a repair, a feature row or a question, delete the file and take `map` out of `sources:` in the same commit. Every fact then has its home, and Git keeps the map.

Then verify, and report in [plain names](../../workflow/WORKFLOW.md#plain-names):

```bash
npx collab-swarm audit       # the links from the map into the documents
npx collab-swarm validate
```

| Part | What it says |
| --- | --- |
| **Answered** | How many rows have each answer, and how many are still `Seen` |
| **Handed over** | Each skill named above, with the rows it gets, and whether it was started |
| **Worth a second look** | Rows that only the yes to the whole map covers, and that look like a case nobody thought of |
| **Still one row** | The areas that are not mapped in full yet |
| **Next** | Usually `to-business-requirements`, because every other document traces to it |

Done when every answer the owner gave is in the map, each answered row has one place to go, and the user knows the next action.
