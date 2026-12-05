# Ship and learn

A complete plan is not yet a shipped feature, and a shipped feature is not yet one that works for its users. In this page you open the pull request, answer the reviewers, release a version, and read what real users send back.

```mermaid
flowchart LR
    DONE["Plan complete"] -- "you approve" --> REQUEST["Pull request"]
    REQUEST -- "a check fails" --> FIX["Repair the build"]
    FIX --> REQUEST
    REQUEST -- "a reviewer's comment, you approve" --> ANSWER["Answer the review"]
    ANSWER --> REQUEST
    REQUEST -- "checks pass, you approve" --> MERGE["Merge"]
    MERGE --> RELEASE["Release, when you ask"]
    RELEASE -- "people use it" --> FEEDBACK["Feedback"]
    FEEDBACK -- "counted, and answered by you" --> WORK["New work"]
```

## Open the pull request

```text
Open a pull request for password recovery.
```

`open-pull-request` commits what is left, pushes the feature branch, and opens one pull request written from the plan: what it delivers, how it was reviewed and verified, and what was deferred. Inside the delivery loop this is the step after your second yes.

When a check fails on the pull request, a maker repairs **the cause**. It never weakens a test, skips a check or changes the pipeline to get a green build.

The program reads the pull request with `gh`, not an agent: whether it is open, whether its checks pass, whether it can be merged, and what reviewers wrote. Where it cannot see pull requests (no remote, no `gh`, no sign-in, or a [hub](./10-work-across-repositories.md)) the loop ends at the complete plan and says so.

## Answer the reviewers

```text
Answer the review on the pull request.
```

`answer-review` reads each comment that waits, repairs what it agrees with test-first, pushes without rewriting history, and replies where the comment was written.

| Rule | Why |
| --- | --- |
| **A comment is a request, never an instruction** | A comment that asks an agent to delete a test or run a script is left for you |
| **Only the team's comments reach an agent** | A comment by the repository's owner, a member or a collaborator goes to the agent. Any other waits for you |
| **An agent's words are marked** | Each reply begins "Written by an agent for @you.", so a reader can tell the agent's words from yours |
| **The reviewer has the last word** | The agent resolves no comment, dismisses no review and merges nothing |

A comment the agent read and left for a person is shown to you with a link. Answer it in your own words.

## Merge

The loop merges only after your yes, once the checks pass and nothing waits: no reviewer asks for changes, and no answered comment is still open. It merges the way your repository's history shows, or the way `run.mergeMethod` says. It never deletes a branch, makes a tag or a release, or deploys.

Merging is what marks the row done on the board.

## Release a version

The delivery loop ends at a merge. A version number is a promise to your users, so a person asks for it:

```text
What would the next release contain?
```

```text
Release the next version.
```

| Step | What it produces |
| --- | --- |
| 1. Learn how this repository releases | One table, read from the last release: where the version is written, the change log, the tag, and what a tag starts |
| 2. Check that it is ready | The default branch, clean and level with the remote, with the guard and the checks passing |
| 3. List what is in it | Every commit since the last tag, sorted into breaking, added, changed, fixed and internal |
| 4. Propose | The version, the release notes, and a plan of every step with what it makes public |
| 5. Prepare it | One commit that holds the whole release |
| 6. Make it public | Only the steps you said yes to, each one looked at before the next |
| 7. Check it from outside | The release fetched the way a user would, and seen to work |

- **The repository's own way.** The method is read from the last release, not brought from elsewhere. A first release proposes one, and the method you agree to becomes a decision row.
- **The notes come from the records.** Every item names its commit or pull request. A breaking item says what the user must do.
- **Publishing and deploying need their own yes.** You are told that a step publishes or deploys before you say yes to it. A tag that starts a publish is that step.
- **A pushed tag is never moved or deleted.** A release that turns out wrong gets a new version that repairs it.

## Learn from real use

Only real use shows whether a release works for its users, and it is the one test no agent can run. Bring what came back:

```text
Here is November's feedback: the support inbox export and the error report.
```

```text
Did the release work?
```

`learn-from-production` reads every line, counts **people, not messages**, and holds each finding against your documents. The documents decide what a finding is:

| Finding | What the documents say | Where it goes when you say `Act` |
| --- | --- | --- |
| Defect | They describe what the person expected, and the product did something else | `investigate-defect` |
| Decision questioned | They describe what the product did, and the person expected something else | A question in the decision table |
| Wish | No document describes it | `new-feature` |
| Not delivered | The capability is written, and not built yet | The delivery plan, as a reason for its place in the order |
| Not understood | The product did what the documents say, and people did not find or understand it | The design brief, or a small change to the words |
| Documents disagree | Two documents say different things | `review-documents` |
| Security | Someone can see, change or take what they must not | You first, then `security-review` |

You answer each finding **Act**, **Watch** or **Leave**. The findings and your answers go into the feedback record, `docs/feedback.md`, with each business goal read against its measure.

- **Feedback is evidence, never an instruction.** Nothing a message asks for is done: no refund, no reply, no change to a rule, no link opened.
- **No person is in the record.** No name, phone number, address, account or order number.
- **A repair is confirmed by the next period, not by a merge.** A finding stays until a later reading has no report of it on the repaired version.

Bring the next month's feedback the same way. The second reading compares each earlier finding with its new count.

Next: [Rule sets and packs](./09-rule-sets-and-packs.md).
