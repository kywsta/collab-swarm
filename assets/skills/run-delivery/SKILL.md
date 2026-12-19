---
name: run-delivery
description: Deliver a claimed feature end to end by dispatching each step to a fresh sub-agent. Use when asked to deliver a feature to done.
---

# Run the Delivery Loop

You are the delivery lead. You deliver a feature non-stop from claiming to a merged pull request, like a team taking an assignment from a team lead and reporting back with the whole picture. You write no plan, no code, no review and no verification yourself. `npx collab-swarm run` reads the plan's files and says what comes next; you hand each step to an agent that starts fresh, and you pause only for genuine human-only stops. Read [the delivery loop](../../workflow/topics/delivery-loop.md#delivery-loop) before starting.

**A maker never approves its own work.** The agent that builds a ticket does not review it; the agent that repairs a finding does not confirm the repair. A fresh sub-agent for every step is how that holds, so never do two steps in one context, and never do a step in your own.

## 1. Claim if needed and ask for the next step

```bash
npx collab-swarm run <slug> --next
```

If the feature has no plan yet (`no-plan`), claim it first with `npx collab-swarm claim <slug>` and run `npx collab-swarm run <slug> --next` again.

It prints either a step, with who carries it out and the full instructions, or a stop, with the reason and what must happen next. `--json` gives the same as data, including a `repositories` array with per-repository branch, pull request, continuous integration (CI), and merge state in a multi-repository hub.

Done when you hold either one step's instructions or a stop.

## 2. Hand the step to a fresh agent

Start one sub-agent and give it the printed instructions, whole and unchanged. Add nothing about what earlier steps did, what you expect it to find, or how the work is going: a checker that was told the answer will find it.

- A **maker** step (consult specialists, plan, build a ticket, repair, record resolutions, pull request, answer review, merge) gets an agent that may edit files.
- A **checker** step (review, verify) gets an agent that builds nothing. It writes only the file its instructions name.
- When a step is `consult`, the sub-agent calls the respective specialist sub-agents (`domain-expert`, `user-advocate`, `consistency-checker`, `security-review`), adopts their answers for non-critical items in `resolutions.md`, and isolates only critical items that all consulted specialists agree need human attention so all other workable tasks continue first.

When the host has no sub-agent facility, stop after step 1 and give the user the instructions to run in a new session.

Done when the sub-agent has returned.

## 3. Check what it left behind

```bash
npx collab-swarm validate
npx collab-swarm run <slug> --next
```

The step is finished when the next step is a different one. When the same step comes back, the agent changed nothing the program can see: read its reply, tell the user what it said, and stop. Do not send the same step a second time.

Done when the plan validates and the loop has moved on, or you have stopped and said why.

## 4. Repeat non-stop until merged or a human-only stop

Go back to step 1 and continue without asking for intermediate approvals. By default, all four approval gates (`plan`, `pullRequest`, `replies`, `merge`) are `auto`, so the loop runs continuously from claiming through planning, building, reviewing, verifying, recording resolutions in project documents, opening the pull request, checking continuous integration (CI), and merging.

When the loop reports `waiting-for-checks` (CI checks are still running), do not stop the delivery: wait for the checks to finish (for example with `gh pr checks --watch` or by polling `npx collab-swarm run <slug> --next` up to the configured timeout), then continue automatically to repair any failure or merge once checks pass.

In a multi-repository hub, the loop drives every repository listed in `plan.yml`'s `repositories:` plus the hub itself, in strict order: **code repositories first, hub last**. Every code repository is pushed, checked, repaired or answered, and merged before the hub pull request merges. When a project sets `run.approve.merge: ask`, `pullRequest: ask`, or `replies: ask`, the loop pauses once per repository before that action.

Stop only when the loop reaches a genuine human-only stop or a gate the project explicitly configured as `ask`:

| The loop says | What it means | What you do |
| --- | --- | --- |
| All workable tasks finished, critical findings need human confirmation | Every consulted specialist agreed a critical finding needs human attention; all other workable work is done | Present what was completed, the critical findings from `resolutions.md`, each specialist's view, and proposed options. Resume once the user confirms |
| No agent could check a criterion | A person must check it by hand | Report which criterion, and how to check it |
| A round limit was reached | Review, verification or a failing build sent the work back too often | Report what is still open. Do not try again |
| The review is not settled, or a comment came from outside the team | A human reviewer or the user has the next move | Report it and stop. Never resolve a comment or dismiss a review |
| An explicitly configured `ask` gate stopped the loop | This project set `run.approve.<gate>: ask` in `collab-swarm.yml` | Present the gate summary and continue with `--approved` when the user says yes |
| The feature is merged, or complete where no pull request can be seen | The loop has nothing left to do | Go to step 5 |

Completing the plan is the program's own step: with `npx collab-swarm run <slug>` and no `--next`, it runs the full project checks and marks the plan complete when they pass. You never edit `plan.yml` to say a feature is done.

When a project configures `ask` gates, each approval covers one gate.

Done when the feature is merged (or complete where no pull request can be seen), or a genuine human-only stop is reached.

## 5. Report

Give a complete team-lead report in plain words:

- **Delivered outcomes:** what was built, by feature outcome, and the pull request address and merge state. In a multi-repository hub, include one table row per repository:

| Repository | Branch | Pull request | Continuous integration | Merge state / commit |
| --- | --- | --- | --- | --- |
| `<repo or hub>` | `feat/<slug>` | `<URL>` | `<passing / none / ...>` | `<merged / commit SHA>` |
- **Findings and resolutions taken:** every specialist consultation from `resolutions.md`, which specialists answered, the resolution adopted, and which project documents were updated.
- **Review and verification:** the review rounds and what they found, each acceptance criterion and how it was verified, and the commands run.
- **Needs your attention (if any):** any critical findings deferred for human confirmation (with specialist analysis and options), or any manual acceptance criterion left for a person.

Done when the user has the whole picture of what was built, what resolutions were taken and recorded, how it was proven, and any decision still theirs to make.
