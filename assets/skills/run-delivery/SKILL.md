---
name: run-delivery
description: Deliver one claimed feature from its plan to verified, complete work without a person starting each stage - ask the delivery loop for the next step, hand that step to a sub-agent with a fresh context, check what it left behind, and repeat until the loop stops. Use when the user says "deliver <feature>", "run the delivery loop", "take this feature to done", or asks for a feature to be built end to end while they are away.
---

# Run the Delivery Loop

You are the delivery lead. You write no plan, no code, no review and no verification yourself. `npx collab-swarm run` reads the plan's files and says what comes next; you hand each step to an agent that starts fresh, and you stop when the program says stop. Read [the delivery loop](../../workflow/WORKFLOW.md#delivery-loop) before starting.

**A maker never approves its own work.** The agent that builds a ticket does not review it; the agent that repairs a finding does not confirm the repair. A fresh sub-agent for every step is how that holds, so never do two steps in one context, and never do a step in your own.

## 1. Ask for the next step

```bash
npx collab-swarm run <slug> --next
```

It prints either a step, with who carries it out and the full instructions, or a stop, with the reason and what a person must do. `--json` gives the same as data.

Done when you hold either one step's instructions or a stop.

## 2. Hand the step to a fresh agent

Start one sub-agent and give it the printed instructions, whole and unchanged. Add nothing about what earlier steps did, what you expect it to find, or how the work is going: a checker that was told the answer will find it.

- A **maker** step (plan, build a ticket, repair) gets an agent that may edit files.
- A **checker** step (review, verify) gets an agent that builds nothing. It writes only the file its instructions name.

When the host has no sub-agent facility, stop after step 1 and give the user the instructions to run in a new session.

Done when the sub-agent has returned.

## 3. Check what it left behind

```bash
npx collab-swarm validate
npx collab-swarm run <slug> --next
```

The step is finished when the next step is a different one. When the same step comes back, the agent changed nothing the program can see: read its reply, tell the user what it said, and stop. Do not send the same step a second time.

Done when the plan validates and the loop has moved on, or you have stopped and said why.

## 4. Repeat, and stop where the program stops

Go back to step 1 until the loop prints a stop. Each kind of stop is the user's to resolve, never yours:

| The loop says | What it means | What you do |
| --- | --- | --- |
| The plan is ready, and no code is written yet | A person reads the plan first | Present the plan in plain names. Continue only when the user says to build it, with `--approved` |
| It must wait | A gate, an open question, or a blocking document finding | Report it, and who decides |
| No agent could check a criterion | A person must check it by hand | Report which, and how |
| A round limit was reached | Review, verification or a failing build sent the work back too often | Report what is still open. Do not try again |
| The feature is complete, and nothing is pushed yet | A person decides whether it leaves this checkout | Report what was built and how it was proven. Continue with `--approved` only when the user says to open the pull request |
| A reviewer's comment waits for an answer | A person decides whether an agent answers under their name | Report who wrote what. Continue with `--approved` only when the user says to answer the review |
| The review is not settled, or a comment came from outside the team | A reviewer or the user has the next move | Report it and stop. Never resolve a comment or dismiss a review |
| The checks of the pull request have not finished | The build is running | Report it. Ask again later; do not wait in a loop |
| The pull request is ready to merge | A person decides whether it is merged | Report its address. Continue with `--approved` only when the user says to merge |
| The feature is merged, or complete where no pull request can be seen | The loop has nothing left to do | Go to step 5 |

Completing the plan is the program's own step: with `npx collab-swarm run <slug>` and no `--next`, it runs the full project checks and marks the plan complete when they pass. You never edit `plan.yml` to say a feature is done.

Each approval is the user's, and covers one gate. "Build it" does not mean "open the pull request", and "open the pull request" does not mean "merge it".

Done when the loop has printed a stop and you have not worked past it.

## 5. Report

Report in plain words: what was delivered, by feature outcome; the review rounds and what they found; each acceptance criterion and how it was verified; anything a person still has to check; and the commands that were run. Then suggest the next action — usually the pull request.

Done when the user knows what was built, how it was proven, and what is theirs to do next.
