# Recipes and pitfalls

Requests worth copying, then the mistakes everyone makes once. Change the names and paths to your own. The requests are written the way people type them; the skills read the intent.

## Start a project from notes

```text
Write the business requirements for the store console. Read everything in
docs/reference/ first, and ask me what is missing.
```

Readers go through the notes, the agent interviews you, and a fresh writer writes the document from the answers you agreed to. You can stop and come back: the handover note keeps your answers.

## Take over a product that has code and no documents

```text
Map this codebase. Then put each row to me.
```

Answer each row `Wanted`, `Wanted, changed`, `Not wanted`, `Unused` or `Open`. Only what you call wanted goes on to the document skills.

## Get a second opinion before the data model sets

```text
Draw the data model for bookings. Let competing drafts draw the entities.
```

Two or three drafters draw the entities alone, and a judge that drew none compares them. You choose. It costs about one draft for each drafter and one more for the judge.

## Find contradictions before anyone builds

```text
Review the product requirements and the data model. Show me the findings
before you change anything.
```

Every finding quotes the documents. You approve a change list, send a question to the decision table, or dismiss a finding with your reason.

## Unblock a feature that waits on a question

```text
Product hasn't answered whether guests may see prices. Record the working
assumption: listings are open, payment needs an account.
```

A row that waits on an open question is offered to nobody. A working assumption frees it, and the plan marks the criteria that rest on it.

## Pick up the next piece of work

```text
What's next for Developer 2?
```

The agent reads the board, proposes the best unclaimed rows for that lane, and claims the one you pick by pushing its branch.

## Plan first, build later

```text
Make a plan to implement guest prices. Don't build anything yet.
```

Read the plan. Then: *"Implement the plan."*

## Deliver a feature while you are away

```text
Deliver guest prices. The plan is approved. Stop before anything is pushed.
```

Each step goes to a fresh agent. Review and verification are done by agents that built none of it, and the files show what each one found. When you come back, read `review.md` and `verification.md` before you approve the pull request.

## Fix a defect through a failing test

```text
Some totals are 1 cent too low. Find the cause before anything is fixed.
Show me the failing test.
```

The repair then goes to a small change, in the same commit as the test.

## Change one thing without a plan

```text
Show a zero price as Free. Record the contract.
```

A recorded contract is one file a later session can resume.

## Ask before you change

```text
What calls the price formatter, and what would a change to it reach?
```

The answer cites every line it read, and changes nothing.

## Apply a change in the requirements

```text
We decided refunds need a manager's approval above 100,000. Record it,
update the documents, and show me which rows it reaches.
```

The decision comes first, the documents follow from the top down, and `impact` lists the rows.

## Read last month's feedback

```text
Here is November's support export and the error report. What are users
telling us?
```

Findings are counted in people, held against your documents, and wait for your answer: act, watch or leave.

## Look after the repository on Monday

```text
Run upkeep. Repair what is mechanical and list the rest for me.
```

## The pitfalls

- **Listing skills in your request.** "Use to-requirements, then to-spec, then to-tickets" reorders steps the skill already sequences. Say the goal and where to stop. Name a skill only to choose it over another.
- **Inventing a row for a capability no document describes.** Ask for the capability instead. `new-feature` writes it into the documents first, so the row has something to be planned from.
- **Planning from documents nobody reviewed.** A contradiction found in a document costs one message. Found in a plan, it costs a review round; found in merged code, a feature.
- **Giving your guess at the cause first.** It narrows the search to where you pointed. Let the agent reproduce the problem, then share what you know.
- **Writing an approval for the agent, or letting it write one.** `Accepted by <name>` in `verification.md` and `Approved by` in a document are yours to write, after you checked.
- **Going round a hook.** `--no-verify` gets one commit through and hides a broken plan. Repair the cause, or say the guard is wrong.
- **Editing the generated agent files.** `sync` reports your edit as drift and `sync --force` overwrites it. Change `collab-swarm.yml`, a rule set, or your own text outside the managed block in `AGENTS.md` and `CLAUDE.md`.
- **Starting agents by mistake.** With `run.command` set, `run <slug>` starts real agents that cost money. To look, use `run --next` or `run --json`.
- **Reviewing every document at once.** Each checker reads the whole scope. Run the audit first, and review what changed.
- **Short identifiers.** `D6`, `G2` and `M1` still work, but every reader must decode them. Write `DECISION-6`, `GATE-2` and `MILESTONE-1`.
- **Squash merges in a hub that drop the branch name.** The board can no longer see that the code merged, and the row stays awaiting merge.
- **A help flag on an old version.** Up to version 0.9.0, `collab-swarm <command> --help` runs the command: `init --help` installs the workflow. Upgrade, or run `npx collab-swarm help`.

## When you are stuck

| You want to know | Ask or run |
| --- | --- |
| What a skill will do | `npx collab-swarm steps <skill>` |
| Why the agent did something | `npx collab-swarm steps --rules` |
| What is installed, stale or missing | `npx collab-swarm doctor` |
| Whether a plan is valid | `npx collab-swarm validate` |
| Every command | `npx collab-swarm help`, or the [README](../../README.md#commands) |
| How the workflow is meant to work | [`WORKFLOW.md`](../../assets/workflow/WORKFLOW.md) and [`DOCUMENTS.md`](../../assets/workflow/DOCUMENTS.md) |

Back to [the guide's index](./README.md).
