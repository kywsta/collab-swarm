# Work with your agent

collab-swarm installs skills: instructions your agent reads when the work calls for them. You do not run skills like commands. You say what you want, and the agent opens the skill whose description fits. In this page you learn what to say, which skill answers, and how to see what a skill will do before it does it.

## What happens to your request

```mermaid
flowchart TD
    REQUEST["Your request, in your own words"] --> AGENT["Your agent reads the skill descriptions"]
    AGENT --> MATCH{"Which job is it?"}
    MATCH -- "a question" --> QUESTION["quick-question: answers, changes nothing"]
    MATCH -- "a document" --> DOCUMENT["A document skill: interviews you, then writes"]
    MATCH -- "a feature" --> FEATURE["deliver-change or run-delivery: plan, build, review, verify"]
    MATCH -- "a small fix" --> SMALL["small-change: a short contract, test-first"]
    MATCH -- "something is wrong" --> DEFECT["investigate-defect: the cause before any fix"]
    QUESTION --> FILES["The answer, or files in your repository"]
    DOCUMENT --> FILES
    FEATURE --> FILES
    SMALL --> FILES
    DEFECT --> FILES
```

The diagram shows the common routes. The table below lists them all.

## Which skill answers which request

| You say | The skill that answers | Page |
| --- | --- | --- |
| *"How does sign-in work?"* / *"How long does the token last?"* | `quick-question` | [7](./07-smaller-work.md#ask-a-question) |
| *"Write the business requirements for the participant app"* | `to-business-requirements` | [3](./03-write-the-documents.md) |
| *"Write the product requirements"* | `to-product-requirements` | [3](./03-write-the-documents.md) |
| *"Draw the data model"* | `to-entity-relationships` | [3](./03-write-the-documents.md) |
| *"Write the API contract for the voting service"* | `to-api-contract` | [3](./03-write-the-documents.md) |
| *"Write the design brief for the participant app"* | `to-design-brief` | [3](./03-write-the-documents.md) |
| *"Record this decision"* / *"What is decided about check-in?"* | `to-decision-table` | [3](./03-write-the-documents.md#the-decision-table) |
| *"Map this codebase"* | `map-codebase` | [3](./03-write-the-documents.md#a-product-that-already-has-code) |
| *"Review the documents"* | `review-documents` | [4](./04-review-the-documents.md) |
| *"Check if the mockups match the docs"* / *"Align the mockups"* | `align-mockups` | [4](./04-review-the-documents.md#align-ui-mockups) |
| *"We need customers to be able to gift a voucher"* | `new-feature` | [5](./05-plan-the-backlog.md#a-feature-nobody-has-written-down) |
| *"Turn these product requirements into a delivery plan"* | `to-backlog` | [5](./05-plan-the-backlog.md) |
| *"What's next?"* | `whats-next` | [5](./05-plan-the-backlog.md#read-the-board-and-claim-a-row) |
| *"Make a plan to implement password recovery"* / *"Implement the plan"* | `deliver-change` | [6](./06-deliver-a-feature.md) |
| *"Deliver password recovery"* | `run-delivery` | [6](./06-deliver-a-feature.md#let-the-delivery-loop-drive) |
| *"Show a zero price as Free"* | `small-change` | [7](./07-smaller-work.md#make-a-small-change) |
| *"The total is 1 cent too low on some orders"* | `investigate-defect` | [7](./07-smaller-work.md#find-the-cause-of-a-defect) |
| *"What should we refactor?"* | `refactor` | [7](./07-smaller-work.md#refactor-delivered-code) |
| *"Review the courses implementation against docs and mockups"* | `review-implementation` | [7](./07-smaller-work.md#review-an-implemented-feature-or-area) |
| *"Is the refund flow safe?"* | `security-review` | [7](./07-smaller-work.md#check-that-it-is-safe) |
| *"Open a pull request for password recovery"* | `open-pull-request` | [8](./08-ship-and-learn.md#open-the-pull-request) |
| *"Answer the review on the pull request"* | `answer-review` | [8](./08-ship-and-learn.md#answer-the-reviewers) |
| *"Release the next version"* | `release` | [8](./08-ship-and-learn.md#release-a-version) |
| *"Here is November's feedback"* | `learn-from-production` | [8](./08-ship-and-learn.md#learn-from-real-use) |
| *"Research the rule set for api"* | `to-rules` | [9](./09-rule-sets-and-packs.md) |
| *"Look after the repository"* | `upkeep` | [11](./11-keep-it-healthy.md#upkeep) |
| *"Compact the project history"* | `compact-history` | [11](./11-keep-it-healthy.md#compact-the-history) |

You can also name a skill when you want that one and no other. In Claude Code, each skill is a slash command too: `/whats-next`.

## What goes in a request

A useful request carries up to five things. Each fits in a sentence.

| Part | Example |
| --- | --- |
| **The goal** | "Customers lose their basket when they sign in." |
| **How you will know it is done** | "Done means the basket survives sign-in on the web and in the app." |
| **What you already know** | "It started after Tuesday's release. Order 4812 shows it." |
| **The real limits** | "Find the cause first, don't change any code yet." |
| **Where to stop** | "Show me the plan before you build." |

Here is one request with all five:

```text
Customers lose their basket when they sign in, since Tuesday's release.
Order 4812 shows it. Find the cause first and don't change any code yet.
Done means the basket survives sign-in on the web and in the app.
```

Two things are worth leaving out:

- **How to do it.** Say what to achieve. The skill already holds the steps, and the rule set holds the conventions.
- **Your guess at the cause, at first.** A guess narrows the search to where you pointed. Let the agent reproduce the problem before you share your idea.

## Short follow-ups are enough

When the conversation already carries the context, the request shrinks:

```text
Implement the plan.
```

```text
Resume the password-recovery plan.
```

```text
Approved. Continue.
```

Short works because the plan's files hold the state. `plan.yml` says which stage a feature is in, and each ticket says whether it is done. A new session reads the files and continues from there.

## The agent speaks in plain names

The documents use identifiers such as `DECISION-6` and `GATE-2`, because a reader can look them up. In conversation the agent says what the row is about, and lets the identifier follow once in brackets:

> Product has not yet said whether a guest may see prices before signing in (DECISION-14). The plan builds on the working assumption: listings are open, payment needs an account.

If a reply is a list of codes you have to decode, say so. Every agent in the project writes by the same [readability rules](../../README.md#readability-rules-for-every-agent): full words, tables and diagrams, and plain English.

## When the agent stops and asks

The agent makes reversible choices on its own. It stops and asks you when the work needs:

- behaviour that no document describes;
- a choice between two documents that disagree;
- a destructive migration, a new secret or a new permission;
- a security or privacy decision;
- more scope than you asked for.

A stop is the workflow doing its job. Answer the question, and the answer goes into the decision table, so nobody has to ask it again.

## See what a skill will do

The skills are the agent's instructions, so a program can read them back to you:

```bash
npx collab-swarm steps deliver-change   # the steps of one skill
npx collab-swarm steps                  # every skill, in the order the workflow reaches them
npx collab-swarm steps --rules          # each rule, and every step it governs
```

Each step shows the files it reads and writes, the skills it calls, the rules in force, and what finishes it. `steps --rules` is the shortest way to answer "why did it do that?".

This tells you what an agent is told to do, not what one did. The workflow keeps no event log: the plan's files and Git are the record.

## One session for each feature

Keep one agent session for each feature. When a session claims a row, it renames itself after the feature where the tool allows it, so a list of six sessions still tells you which is which. To change the subject, start a new session: the files carry everything the next one needs.

Next: [Write the project documents](./03-write-the-documents.md).
