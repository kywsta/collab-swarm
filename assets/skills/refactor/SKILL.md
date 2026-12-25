---
name: refactor
description: Find evidence-backed structural cleanup candidates and refactor under unchanged tests. Use when asked to clean up or refactor code.
---

# Refactor

A refactoring changes how the code is built and leaves what it does exactly as it was. This skill finds the places whose structure has a cost, proposes them as a list, and changes the ones the user agrees to.

Two things make a refactoring safe, and this skill holds to both. Tests that pass before and after, and that were not edited in between, show that behaviour is the same. Evidence that the structure has a cost shows that the change is worth its risk. Without the first it is a rewrite; without the second it is taste.

Read the [Refactoring section of the workflow contract](../../workflow/topics/small-and-maintenance.md#refactoring) before starting. Use the vocabulary of [`codebase-design`](../codebase-design/SKILL.md) for modules and interfaces.

Run the project checks as `npx collab-swarm check --ci` everywhere in this skill. That form checks the format and rewrites no file, so no line changes that a step did not touch.

## 1. Set the scope

Read `collab-swarm.yml` for the check commands, the repository's rule set with its `STACK.md`, the domain vocabulary, and the decision table. When the repository has no rule set or no vocabulary yet, go on without that evidence and say so in the proposal.

| The user | The scope |
| --- | --- |
| Named no area | The product code of the whole repository |
| Named an area | The files that hold it. Find them first, and say which they are |
| Named one candidate, and agreed to it | That candidate alone. Steps 2 and 3 are still done for it, and for nothing else |

Candidates are looked for in product code. Tests are read as its protection. Generated files, installed agent files and code copied in from another project are out of scope.

Then check that a refactoring can be judged here at all:

| Check | How | When it fails |
| --- | --- | --- |
| The checkout is clean | `git status` | Stop and ask. Never refactor on top of work that is not committed |
| The project checks pass | `npx collab-swarm check --ci` | Stop. Nothing can show that behaviour stayed the same when a check already fails. A failing test goes to `investigate-defect` |
| Nobody else is working in the area | `npx collab-swarm status`, and the open plans under the plans directory | Leave out the files a claimed feature or an open plan is changing, and say which |

Done when the scope is a list of directories or files, the checks pass, and what is left out is named.

## 2. Find the candidates, with evidence

A candidate is a place where the structure has a cost. Two kinds of evidence count:

- **A cost the records show**: commits, copies, a rule, a review finding, a backlog row. Give it with numbers.
- **Code that nothing needs**: code nothing calls, or a layer with one case. Its cost is that every reader must still understand it. Say that, and give the proof that nothing needs it. Do not invent numbers.

When the repository has a local [code graph](../../workflow/topics/code-graph.md), start with `graphify explain "<symbol>"` and `graphify path` (or focused `graphify query`) as a map to spot tightly coupled modules, callers, and candidate dead code before verifying every file directly; use `rg` or `grep --exclude-dir=graphify-out` for text searches.

| Evidence | How to find it | What it often means |
| --- | --- | --- |
| A file that changes in many commits, for unrelated reasons | `git log --name-only` over the scope, counting the commits that changed product code | Divergent Change: one module does several jobs |
| Files that change together again and again | Commits that touch the same set of files | Shotgun Surgery: one piece of knowledge lives in several places |
| The same logic in more than one place | Search for the shape of the code, not only its text | Duplicated Code |
| Code that nothing calls | Search for every caller: in code, tests, configuration, documents, and text that builds a name | Dead code |
| A seam with one case | The [workflow contract's meaning of a seam](../../workflow/topics/rule-sets-and-repositories.md#rule-sets) | Speculative Generality: a layer nobody needed |
| Code that goes against the rule set or the agent guide | The rules for those files | The code is behind, or the rule is wrong: say which you think, and [`to-rules`](../to-rules/SKILL.md) decides a rule |
| A name that differs from the domain vocabulary | The vocabulary file | Mysterious Name |
| A follow-up that a review already named | Advisory findings in `review.md` files and in the delivery history | A checker has judged it already |
| A row in the backlog that will change this code | The backlog | The cost comes soon |

The names in the last column are the ones [`code-review`](../code-review/SKILL.md) uses. Use them, with the plain meaning beside each, so a finding reads the same in both places. A candidate may carry two names.

For copies, find out now whether they behave the same: read each one, and run the product on a few inputs that would tell them apart. A difference between copies belongs in the proposal, not in a surprise later.

These are not candidates:

- Code you would have written another way, with no cost you can show.
- Working code that is in use, that nobody has changed for a long time, and that no backlog row will touch.
- Anything a formatter or a linter already decides.

Done when every candidate has a place, a name from the table, and evidence a reader can check: the commits, the places, the search, the rule, or the row.

## 3. Propose the list

Give the proposal in four parts:

| Part | What it holds |
| --- | --- |
| **Scope** | What was looked at, what was left out and why, and which evidence the repository does not have yet |
| **Candidates** | One table, the most worthwhile first: **Candidate**, **Where**, **Evidence**, **Change**, **Goes to** |
| **For each candidate** | Under a heading of its own: the evidence in full, **Protected by**, and **Risk** |
| **Seen, and left as it is** | Behaviour that looks wrong, questions nobody has decided, and places with no cost you can show |

| Column or line | What it says |
| --- | --- |
| **Candidate** | A short name for the change: "One module for rounding a price" |
| **Where** | The files and lines |
| **Evidence** | In one line: "3 copies; 3 of the last 7 commits changed all three" |
| **Change** | What would be done, as plain moves: extract, move, merge, rename, remove |
| **Goes to** | This skill, or another one, from the table below |
| **Protected by** | The tests that exercise it through a public boundary, with "not yet shown to notice a change", or "nothing yet" |
| **Risk** | What could change by accident, and who would notice |

Rank by cost and by how soon the code will be touched again, against the risk. With an empty backlog, judge "how soon" from how often the code changed before. Then sort each candidate:

| The candidate | Goes to |
| --- | --- |
| Keeps every public interface, and fits one ticket | This skill, from step 4 |
| Needs several tickets | A row in the backlog with [`to-backlog`](../to-backlog/SKILL.md), then `deliver-change` |
| Adds or removes a seam, moves code between layers, or goes against a decision in force | A decision first, with `to-decision-table`. It is a design change. After the decision it comes back to this list |
| Changes something other programs rely on: a public API, a stored format, a published package | A plan. It is a change in behaviour for whoever relies on it |
| Would correct something that looks wrong | `investigate-defect`. A refactoring corrects nothing |

A public interface is what code outside a module's own files may rely on: the product's commands and what they print, and the names other modules or other programs import. A name that nothing imports, in a package nothing else installs, is not one.

For a candidate that goes to another skill, offer that skill. Do not start it.

Recommend the first one to three of the candidates this skill can do, and say why. Then ask the user two things: which candidates to do, and whether each chosen row should be recorded as a [`change.md`](../../workflow/ARTIFACTS.md#small-change), as `small-change` asks. The row is the contract. Tell them the work is committed step by step on one branch named for the refactoring, and that nothing is pushed or merged.

Change nothing before the user agrees. The answer covers the candidates it names and no others.

An agreement given before the evidence covers the candidate as the user described it. When step 2 shows something else, such as copies that differ or a caller nobody knew of, show the row and ask again before step 4.

Done when the user has the proposal, and has said which candidates to do, or none.

## 4. Make the safety net

Create one branch for the work, such as `refactor/<name>`, without the claim prefix in `collab-swarm.yml`. Take the agreed candidates one at a time, each in commits of its own. Record the current Git SHA as the base of each: in its `change.md`, or in the message of its first commit.

When the user chose to record the contract, create `<plans>/<change-slug>/change.md` from the [change template](../../workflow/templates/change.md), one for each candidate. **What changes** is the structure, **Why** is the evidence, and the acceptance criteria are "Behaviour is unchanged" and the evidence measured again. Run `npx collab-swarm validate`.

Find the tests that exercise the code through a public boundary. Then check that they would notice a change:

1. Break the code on purpose: change a value, return early, or swap one behaviour for a neighbour's. Make one break in **every place the change will touch**: each copy, each branch, and each difference between copies that you know of.
2. Run the tests after each break. At least one must fail.
3. Reverse each break with the opposite edit, and run the tests again. They pass, and `git status` shows no change.

One break that is caught says nothing about the other places. Three copies need three breaks, and the difference between two copies needs a break that makes them the same.

Where a break is not caught, the code is not protected. Write tests that record what the code does today: through a public boundary, and with real inputs at the edges. This is the one place where a test's expected value is taken from running the code as it is, against the [`tdd`](../tdd/SKILL.md) skill's usual rule: such a test records, it does not judge. Add them without changing a line of an existing test, and commit them alone, before any change to the code, so the history shows they passed on the old structure.

Record what the code does, not what it should do. When today's behaviour looks wrong, keep it, mark the test with a comment that says "recorded as it is today; not decided", write it in the list for the report, and leave the correction to `investigate-defect`.

Code that nothing calls has no test that can fail. Its safety net is the search from step 2, repeated now, and the full checks after it is removed.

Done when every break made on purpose is caught by a test, every break is reversed, and any new test is committed on its own.

## 5. Change it in small steps

Each step is one move, and the checks pass after each one:

| Move | What it does |
| --- | --- |
| Rename | Gives one thing a name that says what it does, everywhere at once: the vocabulary's name where there is one |
| Extract | Takes a piece out into a function or a module with a name of its own |
| Inline | Puts a piece back where it is used, when its name adds nothing |
| Move | Puts code where the rule set's layers say it belongs |
| Merge | Makes several copies into one, after showing they do the same thing |
| Remove | Deletes code that nothing calls |

For each step: make the move, run `npx collab-swarm check --ci`, and commit in the repository's own style, with a message that names the move. Use `--focus <test path>` only while you work inside a step. A step that fails the checks is undone, not patched: take a smaller step.

Five rules keep the behaviour the same:

- **Do not edit a test in the commit that changes the code it protects.** A test that reaches past the interface, and so must change, is replaced first: write the new test at the interface, see it pass on the old code, commit, and only then remove the old one.
- **Copies are merged only after they are shown to be the same.** Run each copy on the same inputs, the edges included: through the product, or in a script you delete afterwards. Where two copies differ, both behaviours stay. The part they share becomes one function, each difference gets a name of its own, and the difference goes in the report.
- **Nothing else rides along.** No fix, no new option, no changed message, no upgraded dependency, no reformatting of lines the move did not touch.
- **Stay on the branch.** Do not check out another commit in this checkout while the work is open.
- **Stop when it grows.** When the work needs a new seam, a second ticket, or a change to a public interface, stop, keep the steps that are done, and go back to the user. A function passed as an argument inside one module is not a seam, in the workflow contract's meaning.

Done when the agreed change is made, every step is its own commit, and the checks passed after each.

## 6. Show that behaviour is the same

Collect the proof before anyone reviews:

| Proof | How |
| --- | --- |
| The full checks pass | `npx collab-swarm check --ci` |
| The tests were not bent to fit | `git diff <base> --numstat` on the test paths shows added lines only, apart from the replacements step 5 names |
| The product answers as before | Run the product on the same inputs at the base and at the new commit, and compare the exit code, the standard output and the error output. Use the inputs of the tests, the edges, and wrong input too |
| The public interface is the same | Every module that existed keeps its names, parameters and messages, and so does every command. List new names as additions |

For the third proof, put the base in a `git worktree` in a temporary directory outside the repository, where the test runner does not look, and remove it when the comparison is done. Text that only describes the source, such as a line number in a stack trace, is not behaviour: report it and say so.

Then have `code-review` run over the diff from the base, by an agent that did not make the change wherever the tool has sub-agents. Its contract is the row the user agreed to, with one acceptance criterion added: **behaviour is unchanged**. A finding that behaviour changed is blocking. Repair every blocking finding and collect the proof again.

Done when all four proofs hold and the review has no blocking finding.

## 7. Report

Report as this table. Where a cell would be too long, put a list or a second table below it:

| Line | What it says |
| --- | --- |
| **Changed** | Each candidate done, with its moves and its commits |
| **Now** | The evidence from step 2, measured again: "3 copies" is now "1" |
| **Same behaviour** | The four proofs, with what was compared and how many inputs |
| **Review** | Who reviewed, and each finding that is left |
| **Kept as it was** | Behaviour that looks wrong and was left, and differences between copies that were kept |
| **Not done** | Candidates the user did not choose, and those that went to another skill |
| **Still yours** | The branch, with nothing pushed and nothing merged |
| **Next** | The questions for the owner, and what should go to `investigate-defect` or `to-decision-table` |

When the contract was recorded, set `status: complete` in its `change.md` and run `npx collab-swarm validate`. When the work changed what a rule in the rule set describes, say so: `to-rules` updates the rule.

Done when the user knows what changed, how it was shown to behave the same, and what is left.
