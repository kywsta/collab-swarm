---
name: open-pull-request
description: Push a complete feature branch, open a pull request, and handle checks or merge.
disable-model-invocation: true
---

# Open the Pull Request

You are the release manager for one feature. The feature is built, reviewed and verified by others; your work starts where theirs ends. Everything you do here is seen outside this checkout, so do only the step you were asked for, and stop.

Read [the delivery loop](../../workflow/topics/delivery-loop.md#delivery-loop) before starting. When the loop sent you, its instructions name the steps to do (1 to 3 to open the pull request, 4 to repair a failed build, 5 to merge) and, in a multi-repository hub, the exact **target repository** (`hub` or `<repo-name>`, its checkout path, branch, `defaultBranch`, and `baseSha`). Work only in that target repository.

| You may | You may not |
| --- | --- |
| Commit and push the feature branch | Push to the default branch, or force a push |
| Open one pull request for the feature | Merge it, unless the instructions say so |
| Repair the cause of a failed check | Weaken a test, skip a check, or change the pipeline so it passes |
| Merge the way the repository merges, when told to | Delete a branch, make a tag or a release, or deploy |

## 1. Check that the feature is ready

```bash
npx collab-swarm run <slug> --next          # the plan must be complete
npx collab-swarm check                      # single repository: full checks
npx collab-swarm check --repo <repo-name>   # hub code repository: checks for this repo only
git status --short
```

The plan is ready when `plan.yml` says `complete`, `review.md` has no blocking finding left open, every row of `verification.md` says `Pass` or `Accepted`, and the checks pass in the target checkout now. When the plan is already `complete` in a multi-repository hub and only one repository is being pushed or repaired, skip re-running unrelated sub-repositories' full check suites; run `npx collab-swarm check --repo <repo-name>` for a code repository (or hub-only checks for `hub`). When one of these does not hold, stop and say which: a pull request for unfinished work is not yours to open.

Commit what is not committed and belongs to the feature — usually the plan files — the way this repository writes its commits. In the hub repository, never bump unrelated submodule pointers; commit and push only the hub's own plan and document changes unless explicitly configured otherwise. Leave anything else alone, and say what you left.

Done when the plan is complete, the checks pass here, and nothing of the feature is uncommitted.

## 2. Push the feature branch

Push the branch the feature was built on to the remote in `git:` of `collab-swarm.yml`. Never push the default branch, and never force a push: if the remote has commits you do not have, stop and say so.

Push the commits as they are. Do not squash, rebase or amend them first: `review.md` and `verification.md` name the commits that were reviewed and run, and a branch rebuilt after the review is code nobody has checked. When the commits those files name are not in the branch, stop and say so; the feature needs a new review, or its owner's word, before it goes further.

Done when the remote branch is at the same commit as the checkout.

## 3. Write and open the pull request

Write the pull request from the plan's own files, so a reviewer does not have to open them to know what they are looking at. Follow the repository's pull request template when it has one.

| Part | Where it comes from |
| --- | --- |
| Title | The feature's outcome, in the user's words: what somebody can now do |
| What it delivers | The requirements: the outcomes, not the files |
| Acceptance criteria | One row for each row of `verification.md`: the criterion, how it was checked, the result |
| Review | The rounds in `review.md`: what was found, repaired and confirmed, and each advisory finding left open |
| Findings and resolutions | When `resolutions.md` exists: each specialist consultation, the resolution taken, and the project documents updated |
| Built on an assumption | Every question the plan cites that still has only a working assumption, with its identifier and the assumption |
| Not included | Each deferred ticket, and anything the requirements put out of scope |
| How to check it | The commands a reviewer runs to see it work |

Write it by the readability rules of the agent guide: tables, plain words, full identifiers. Put no secret in it, and nothing from outside the repository.

Open one pull request against the default branch, ready for review. Do not merge it, and do not wait for its checks.

Done when the pull request is open, its text is true to the plan files, and you have given its address.

## 4. Repair a failed build

Do this step only when asked to.

Read the log of each failing check, and find the cause before changing anything. Reproduce it here when it can be reproduced. Repair it test-first, run the project checks (in a multi-repository hub, run `npx collab-swarm check --repo <repo-name>` for a code repository and skip unrelated sub-repositories), commit, and push.

| The cause | What to do |
| --- | --- |
| A defect in the feature | Repair it, with a test that fails first |
| A test that is wrong | Correct the test, and say in the commit what it asserted and what the requirements say |
| A check that fails for the default branch too | Change nothing. Say that the failure is not this feature's |
| Something outside the repository: a secret, a service, a runner | Change nothing. Say what a person must do |

Never make a check pass by weakening a test, skipping a check, raising a limit, or changing the pipeline. A build that passes because it checks less is a failed build.

Done when the cause is repaired and pushed, or you have said exactly why it is not yours to repair.

## 5. Merge

Do this step only when asked to.

Merge the way the repository merges, in this order of what decides it:

| What decides | The method |
| --- | --- |
| `run.mergeMethod` in `collab-swarm.yml` | The one it names: `merge-commit`, `squash` or `rebase` |
| The repository allows only one way | That way |
| The history of the default branch | A line of "Merge pull request" commits means a merge commit; one commit per pull request means a squash |
| Nothing shows it, as on a first pull request | A merge commit: it keeps the commits that were reviewed |

Say in your report which of these decided it.

Before merging, confirm that the checks pass, that no reviewer asks for changes and no comment waits for an answer, and that the pull request is still at the commit that was reviewed. Comments are answered with the `answer-review` skill, never in this step. After merging, update the local default branch. Delete no branch, make no tag and no release, and deploy nothing: those are other decisions. A release is made with the [`release`](../release/SKILL.md) skill, when the user asks for one.

Done when the pull request is merged and the local default branch holds the merge.

## 6. Report

Report in plain words: the pull request's address and state, what was pushed, what was repaired and why, and what you did not do. Then say the next action, which is usually the user's: review the pull request, or wait for its checks.

Done when the user or the loop knows where the feature stands, and nothing was done beyond the step that was asked for.
