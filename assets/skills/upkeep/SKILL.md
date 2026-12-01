---
name: upkeep
description: Look after what no feature asks for - run the upkeep report, repair what a program or an existing skill can repair, and turn the rest into feature rows or questions for the owner. Use on a schedule, before a milestone starts, after a long pause, or when the user says "look after the repository", "what has gone stale", "run upkeep" or "check the dependencies".
---

# Look After the Repository

A feature has a plan, a review and a verification. Nothing asks for the rest: rule sets fall behind the code, documents drift apart, findings wait for an answer, finished plans pile up, dependencies age. This skill asks one program what has gone stale, does what is mechanical, and hands everything else to the skill or the person it belongs to.

Upkeep never changes what the product does. A repair that would is a feature: it gets a row, not a commit. Read [guard, hooks and upkeep](../../workflow/WORKFLOW.md#guard-hooks-and-upkeep) before starting.

## 1. Run the report

```bash
npx collab-swarm upkeep
```

It lists everything it looked at, and marks what needs attention with the command or skill that deals with it.

When the report says no `upkeep:` commands are configured, propose the ones this repository's stack already has for outdated dependencies and for known security problems, and add them to `collab-swarm.yml` after the user agrees:

```yaml
upkeep:
  - name: dependencies
    run: npm outdated
    when: package.json
  - name: security
    run: npm audit --audit-level=high
    when: package.json
```

Use the tools the project already depends on. Do not install a new tool to look for problems; propose it, and say what it would add.

Done when the report has run, and the user has agreed to or declined the upkeep commands for this stack.

## 2. Sort what needs attention

Give every item one route before touching anything:

| The report says | Route | Who acts |
| --- | --- | --- |
| Agent files are stale | `npx collab-swarm sync` | You, now |
| The workflow contract has errors | Repair the plan the error names, with the skill that owns that file | You, after saying which plan |
| Documents have problems or warnings | `review-documents` | You, when the user agrees to a review |
| Findings are open in a document review | The questions in the record's work list | The owner. Report who decides each |
| A rule set is behind its code | `to-rules` | You, when the user agrees to the research |
| Finished plans can be compacted | `compact-history` | You, after the user agrees to the scope |
| Git hooks are not installed | `npx collab-swarm hooks install` | You, when the user agrees: it changes this checkout |
| The workflow's files would go into a published package | `small-change`: a `files` list in `package.json` that names what the package needs. Then `npm pack --dry-run` shows the result | You, after the user agrees to the list: it decides what the product's users receive |
| A dependency has a newer patch or minor version | `small-change`, one upgrade or one closely related group at a time | You, after the user agrees to the list |
| A dependency has a newer major version | A feature row with `to-backlog`: a major version can change behaviour | The owner decides when |
| A known security problem with a fix in a patch or minor version | `small-change`, before every other item | You, now, after telling the user |
| A known security problem with no fix, or one that needs a major version | A question with `to-decision-table`, and a feature row | The owner. Tell the user at once, in the first line of the report |

Done when every item that needs attention has one route and one name for who acts.

## 3. Do what is mechanical and agreed

Take the items that are yours, one at a time, security first. Each one ends with the project checks:

```bash
npx collab-swarm check
```

- One upgrade, or one closely related group, is one commit. Never put unrelated upgrades in one commit: when a check fails, nobody can tell which one broke it.
- An upgrade whose checks fail is not forced through. Put it back, and give it a feature row with what failed.
- Never upgrade a major version here, never remove a dependency, and never change a check so that it passes.

Done when every agreed item is done with passing checks, or put back with the reason.

## 4. Record what waits

What you did not do must not live only in this conversation.

- **A piece of work** becomes a feature row with `to-backlog`: what to upgrade or repair, and why now.
- **A choice** becomes an open question with `to-decision-table`: what must be decided, who decides, and what waiting costs.
- **A finding in a document** stays in its review record. Do not copy it anywhere.

Done when every item that waits is a row, a question, or already in a review record.

## 5. Report

```bash
npx collab-swarm upkeep
```

Run the report again, and give the user one table:

| Item | Was | Now | What was done, or who it waits for |
| --- | --- | --- | --- |

Say first, and plainly, any security problem that is still open. Then suggest the next action: the question the owner should answer first, or when to run upkeep again.

Done when the second report matches the table, and the user knows what is theirs to decide.
