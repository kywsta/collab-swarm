# Small Changes, Defects, Refactoring, and History Compaction

Part of the [workflow contract](../WORKFLOW.md). Covers changes that do not start from a feature plan, and compacting finished plans.

## Small changes

`small-change` delivers a change too small to plan, without pretending it needs no contract. Review judges a diff against what it was meant to do, so even a one-line fix states it: what changes, why, one to three named acceptance criteria, what is out of scope, and where it is tested.

A change is small when it fits one ticket, adds no behaviour that no source describes, needs no new secret, permission, destructive migration or operation another team owes, and does not continue an open plan. When any of these fails, it goes to `deliver-change` or `new-feature` instead — and a small change that outgrows its contract mid-way stops and is handed over.

**Recorded or not is the user's call, every time.** The agent presents the contract and asks whether to record it. A recorded change is one file, `<plans>/<change-slug>/change.md`, carrying the contract, its status and the review base; `validate` checks it, `code-review` reads it, and a later session can resume it. An unrecorded change keeps its contract in the conversation and puts its what and why in the commit message or pull request body.

Either way a small change is off the delivery board: it is not a row, claims nothing, and is never offered by `whats-next`. It is built with `tdd` and the pack's router, verified with the project checks, and reviewed by `code-review` on both axes, with the contract as the Feature axis.

## Defects

`small-change` repairs a problem whose cause is known. `investigate-defect` finds the cause first, because a repair written before the cause is known hides the problem in one place and leaves it in the others.

| Step | What it produces |
| --- | --- |
| 1. Write down the report | What was expected, with the source that says so, and what happened in its place |
| 2. Reproduce it | A numbered list of steps that shows the problem, seen in this session |
| 3. Narrow it down | One place in the code, and a list of the guesses that were ruled out |
| 4. Name the cause | The earliest place where the code breaks its contract, and every other place with the same mistake |
| 5. Prove it | One test that fails for that reason, left in the working tree |
| 6. Hand over | The diagnosis, and where the repair goes |

Three rules hold in every investigation:

- **Nothing is fixed that was not seen.** A problem that cannot be reproduced is reported with what was tried and what is missing.
- **The investigation changes no product code.** A change made to find the cause is a probe, and it is removed. The failing test is not committed alone: it goes in the same commit as the repair.
- **What looks like a defect may be a decision.** When a source describes the behaviour the reporter calls wrong, or no source describes it at all, the question goes to the [decision table](../DOCUMENTS.md) or to `new-feature`, not to a repair.

The repair goes to `small-change` when it fits one ticket, and to `deliver-change` or a backlog row when it does not. Data the defect has already written wrongly, and a problem that lets someone see or change what they must not, go to the user first. After the repair, the steps that showed the problem are run again against the real product.

## Refactoring

`refactor` improves the structure of code that is already delivered and leaves its behaviour exactly as it was. Inside a feature, structure is judged at review; this is for the code no diff is looking at.

| Step | What it produces |
| --- | --- |
| 1. Set the scope | An area with a clean checkout, passing checks, and nobody else working in it |
| 2. Find the candidates | Places where the structure has cost something, each with evidence a reader can check |
| 3. Propose the list | One ranked table; the user chooses what is done |
| 4. Make the safety net | Tests shown to catch a break made on purpose in every place the change will touch; new ones committed alone |
| 5. Change it in small steps | One move for each commit, with the checks passing after each |
| 6. Show that behaviour is the same | Four proofs, then `code-review` with "behaviour is unchanged" as a criterion |
| 7. Report | What changed, the evidence measured again, and what was left |

Four rules hold in every refactoring:

- **No evidence, no candidate.** A place is proposed because the records show a cost — commits, copies, a rule, a review finding, a backlog row — or because nothing needs it: code nothing calls, a layer with one case. Code the agent would only have written another way is left alone.
- **Nothing changes before the user agrees to the list.** The answer covers the candidates it names.
- **A test is not edited in the commit that changes the code it protects.** Tests that pass before and after, unchanged, are the proof that behaviour is the same.
- **A refactoring corrects nothing.** Behaviour that looks wrong is kept and reported, and goes to `investigate-defect`. Copies that differ are not made the same.

A candidate that adds or removes a [seam](rule-sets-and-repositories.md#rule-sets), moves code between layers, or changes something other programs rely on is a design change: it goes to the [decision table](../DOCUMENTS.md) or to a plan. The work is committed on a branch of its own, and nothing is pushed or merged without the user.

## Reviewing delivered implementations

`code-review` checks one active Git diff and `verify-feature` checks one active plan's criteria. Once features are completed or merged, `review-implementation` audits a feature or application area end-to-end against the project's requirements, documentation, UI mockups, and the running product to expose broken behaviour, drift, or hollow slop.

| Rule | What it means |
| --- | --- |
| **Read-only audit** | Changes no product code, seed data, mockup, or document during the review |
| **Live and visual by default** | Verifies live APIs, data, and asset URLs locally, and runs visual assessment automatically whenever the scope touches user-visible UI or mockups |
| **Evidence on both sides** | Every finding cites the expected requirement, doc, decision, or mockup alongside the actual code and live or visual proof, grouped by root cause |
| **Neutral on source conflicts** | Contradictions between mockups and domain documentation are flagged for alignment rather than blamed solely on code |
| **Routed solutions first** | Ends with ordered remediation work packages routed to `deliver-change`, `small-change`, `investigate-defect`, `align-mockups`, `to-decision-table`, or `security-review`, waiting for user approval |

## Compacting history

Plans are written to be read while a feature is being built. Once it ships, its tickets are spent, its sequencing is spent, and its requirements describe the behaviour as it was on the day it merged. A year of them buries the plans still in flight, and an agent that searches `<plans>/` finds requirements the code has since outgrown — the worst of them belonging to features that were later replaced.

`compact-history` turns that pile into one short file, `<plans>/HISTORY.md`: a row per compacted plan or recorded small change, with what it delivered and the commit that still holds every file of it. Then the directories are deleted. Nothing is lost — Git holds them — but nothing finished stays where live work is looked for.

What compacting may touch, and what it never does:

- **Only what Git can give back.** A directory is compacted only when it is complete and the default branch holds it exactly as it is; the history names that commit, and `npx collab-swarm history` reports a row whose commit does not hold its plan.
- **Done survives.** The board reads `delivered` and `superseded` rows as done, so a backlog row that depends on a compacted feature stays unblocked.
- **Owed work is lifted, not buried.** A complete plan still holding a deferred ticket keeps its directory until that ticket is moved into the backlog as a row of its own, with the gate it waits for.
- **What lasts is promoted first.** A specification decision that still constrains the code becomes a row in the decision table, and a product fact no source holds goes to the product source the project owns. The history notes where each went; it does not become their home.
- **The backlog keeps what the board needs.** A milestone whose every row is delivered collapses into its history section; a gate no longer open and an answered question are retired only when nothing unfinished names them. Live rows, gates and questions are never touched.
- **The user chooses.** What was superseded, what was dropped, and whether a document outside the plans is still wanted are the user's calls, asked once in one batch, and nothing is deleted before the answer.

Compact on its own branch, named outside the claim prefix, and merge it like any other change. Run `npx collab-swarm history` to see whether there is anything to compact; there is no schedule, and a project of a dozen plans needs none.
