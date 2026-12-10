# Deliver a feature

One claimed row becomes one plan, and one plan becomes reviewed, verified and merged code. In this page you learn what a plan holds, how to deliver it step by step with your agent, and how to let the delivery loop drive while you approve at four gates.

## One feature is one plan

A plan is a folder, committed with the code:

```text
.docs/changes/password-recovery/
├── plan.yml              # the stage and status: where to resume
├── requirements.md       # product facts, each cited to its source
├── specification.md      # engineering decisions and the test plan
├── tickets/
│   ├── request-reset-email.md
│   └── handle-reset-result.md
├── review.md             # the review's findings, each with a status
└── verification.md       # a result for every acceptance criterion
```

| File | Written by | What it holds |
| --- | --- | --- |
| `requirements.md` | `to-requirements` | What the feature must do, with named acceptance criteria, cited to your documents |
| `specification.md` | `to-spec` | How this codebase will do it: data, failures, interfaces, security, and where behaviour is tested |
| `tickets/*.md` | `to-tickets` | Small vertical pieces, in dependency order, each with a concrete done condition |
| `review.md` | A checker that built none of it | Each finding, and whether it is open, repaired or confirmed |
| `verification.md` | A checker that built none of it | What happened when each acceptance criterion was tried on the running product |

The flow is always the same:

```text
requirements → specification → tickets → implementation → review → complete
```

## Deliver it with your agent

Ask for the plan first:

```text
Make a plan to implement password recovery.
```

`deliver-change` writes the requirements, the specification and the tickets in one pass, then presents the plan in plain words and **stops**. Read it. A wrong guess in a plan costs one message; the same guess in code costs a review round.

When the plan is right:

```text
Implement the plan.
```

The agent builds the tickets in order, test-first, and runs your checks with each ticket's own test path. When `mockups:` is configured and a ticket impacts the UI, the agent also checks the relevant mockups against the domain documentation: if it finds a contradiction, it pauses and runs `align-mockups` to ask which side is right rather than guessing (updating HTML/CSS/JS mockups only after your approval, and never editing Figma files). When every ticket is done, it reviews the whole diff on two questions: does it follow the repository's standards, and does it deliver the requirements and the specification? Where the diff touches sign-in, permissions, money, personal data or secrets, `security-review` checks it too.

Blocking findings are repaired, the full checks run, and the plan is marked complete. To continue another day:

```text
Resume the password-recovery plan.
```

## Let the delivery loop drive

An agent that plans, builds, reviews and verifies in one sitting judges its own work, and says "done" when its context is full. The delivery loop splits the feature into steps and gives each step to an agent that starts fresh. A program decides the next step from the plan's files alone.

```text
Deliver password recovery.
```

`run-delivery` asks the loop for each step and hands it to a sub-agent in the same session. You can also drive the loop from the terminal:

```bash
npx collab-swarm run password-recovery           # run the next step, or say why it stopped
npx collab-swarm run password-recovery --next    # only show the next step and its instructions
npx collab-swarm run password-recovery --approved   # say yes at the gate it stopped at
```

```mermaid
flowchart LR
    PLAN["Plan"] --> GATE{"You read it"}
    GATE -- "approved" --> BUILD["Build one ticket"]
    BUILD -- "more tickets" --> BUILD
    BUILD --> REVIEW["Review"]
    REVIEW -- "blocking finding" --> REPAIR["Repair"]
    REPAIR --> REVIEW
    REVIEW -- "clean" --> VERIFY["Verify on the running product"]
    VERIFY -- "a criterion fails" --> REPAIR
    VERIFY -- "all pass" --> CHECKS["The program runs the checks"]
    CHECKS --> DONE["Plan complete"]
```

| Step | Carried out by | Finished when |
| --- | --- | --- |
| Plan | A maker | `plan.yml` says the plan is ready |
| Build one ticket | A maker | The ticket's file says `done` |
| Review | A checker that built none of it | `review.md` lists the findings, each with a status |
| Repair | A maker | Each finding it repaired says `Repaired` |
| Verify | A checker that built none of it | `verification.md` has a result for every acceptance criterion |
| Checks, and complete | The program | The full checks pass; only then is the plan marked complete |

After the plan is complete, the loop goes on to the pull request: see [Ship and learn](./08-ship-and-learn.md).

## A file says it is done, not an agent

- The agent that repairs a finding sets it to `Repaired`. Only the next review sets it to `Confirmed`.
- Only the verifier writes `Pass`. No agent marks the plan complete; the program does, after the checks pass.
- **Verification runs the product.** For each acceptance criterion the verifier does what the criterion says and records what it saw. Reading the code is not a check.
- A criterion no agent can check stays `Not checked` until you try it yourself and write `Accepted by <your name>`.

`validate` holds a complete plan to these files. A plan that says `complete` while a blocking finding is not confirmed, or a criterion is neither passed nor accepted, does not validate.

## Four gates, one yes at a time

The loop stops before each of these, and waits for you:

| Gate | What your yes allows |
| --- | --- |
| The plan is ready | Code is written |
| The feature is complete | The branch is pushed and the pull request is opened |
| A reviewer's comment waits | An agent answers it under your name |
| The pull request is ready to merge | It is merged |

One `--approved` lets the loop through the gate it stopped at, and it stops again at the next. A project may set a gate to `auto` in `collab-swarm.yml`; none is by default.

## When the loop stops for other reasons

| It stops because | What you do |
| --- | --- |
| A gate is open, or a question has no answer and no working assumption | Answer the question, or record a working assumption |
| A document the feature is planned from has a finding that blocks approval | End the finding: see [Review the documents](./04-review-the-documents.md#how-a-finding-ends) |
| Review or verification sent the work back three times | Read `review.md` or `verification.md`. The problem is usually in the plan, not the code |
| A step changed nothing, or left a plan that does not validate | Read what the step left, and resume by hand |
| The pull request's checks are still running | Run it again when they finish |

The command exits 0 when the feature is merged, or complete where no pull request can be seen; 2 when it waits for a person or for the checks, and 1 when something went wrong. A script can read that.

## Run it without a session open

Set the command that starts one agent, and `run` starts a fresh one for every step:

```yaml
run:
  command: claude -p {prompt}   # {prompt} is replaced by the step's instructions
  approve:
    plan: ask                   # "auto" builds a ready plan without waiting for you
    pullRequest: ask            # "auto" pushes and opens the pull request
    replies: ask                # "auto" lets an agent answer review comments under your name
    merge: ask                  # "auto" merges once the checks pass
  mergeMethod: merge-commit     # or squash, or rebase
  maxRounds: 3                  # how often the work may be sent back
```

Without a `command`, `run` prints the step and its instructions and stops, so you or `run-delivery` can hand it to an agent.

**Careful:** with a `command` set, `run` starts real agents, and they cost money. To look at the next step without starting one, use `run --next` or `run --json`.

Next: [Smaller work](./07-smaller-work.md).
