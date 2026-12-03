---
name: release
description: Release a new version of the product, when the user asks for one. Learns how this repository released before, checks that the default branch is ready, lists what is in the release from the records, proposes the version number and the release notes, and then prepares, tags and checks the release, one approved step at a time. Use when the user says to release, cut or tag a version, or asks what the next release would contain. It never publishes a package or deploys without a yes for that step.
---

# Release

A release gives one state of the default branch a version number that other people will rely on. This skill takes the work that is already merged, says what is in it, and makes the release the way this repository made its last one.

Almost every step here is seen outside this checkout, and some cannot be taken back: a tag that was pushed may already be fetched, and a package that was published may already be installed. So the skill shows the whole plan before it changes anything, and does only the steps the user said yes to.

Steps 1 to 4 change nothing. Go through all four even when a question is open, and bring every question to the user together in step 4. Nothing is changed before the yes of step 4, in this checkout or outside it.

Read the [Releases section of the workflow contract](../../workflow/WORKFLOW.md#releases) before starting.

## 1. Learn how this repository releases

Do not bring a release method with you. Read the one this repository has:

| What to read | How | What it tells you |
| --- | --- | --- |
| The last release tags | `git tag --sort=-creatordate`, then `git cat-file -t <tag>` and `git tag -n <tag>` | The form of the name, whether tags are annotated, and the form of the message |
| The commit the last tag is on | `git show --stat <tag>` | Which files a release changes, the commit message, and whether it is a merge of a pull request or a commit on the default branch |
| Every place the version is written | Search the repository for the current version number | The files to change, and the ones that only mention an old version |
| The change log | The file itself, and what the last release did to it | Its headings, whether changes wait under a heading such as "Unreleased", and whether that heading stays after a release |
| What a tag starts | The build pipeline files, the scripts in the manifest, and the install line in the README | Whether pushing a tag publishes a package, builds an installer or deploys. Where users install straight from the tag, the tag publishes by itself, with no pipeline |
| What was decided | The decision table, the README and the contributor guide | Rules a person wrote down |

Write the result as one table, "How this repository releases", with the lines **Version is written in**, **Change log**, **Commit**, **Branch and pull request**, **Tag**, and **What the tag starts**. Add a line for anything else the last release shows.

When the repository has never been released, propose a method in the same table. Once the user agrees, record it as a row of the decision table with `to-decision-table`. When the repository has released before and no document says how, offer to record the method the same way.

In a [hub](../../workflow/WORKFLOW.md#code-repositories), each code repository is released on its own, one at a time.

Done when the table is written from what the repository shows, or a method for a first release is proposed in it.

## 2. Check that it is ready

Every check has one of three results: it passes, it fails, or it could not be run. A check that could not be run is said so. It is never counted as passed.

Where a command in the table cannot run in this repository, run what it stands for and name it: the project's own test command for the guard, the security command of its package tool for upkeep. Report such a check as "could not be run as named", with the command you ran in its place and what it showed.

| Check | How | When it does not pass |
| --- | --- | --- |
| The checkout is on the default branch, clean, and level with the remote | `git status`, `git fetch`, `git status -sb` | Stop and say what differs. Never release from a branch, or with work that is not committed |
| The rules hold and the project checks pass | `npx collab-swarm guard --checks`, which runs the project checks too | Stop. A release is not the place to repair a failing check |
| The build pipeline passed on this commit | The pipeline's own record, where a pipeline runs on commits | Say that there is no such record and that the check above is the only proof |
| Nothing that belongs in the release is still open | `npx collab-swarm status`, and the open pull requests or, on a remote without them, its branches | Ask the user: wait for it, or release without it |
| No known security problem is left in what will be released | `npx collab-swarm upkeep`. Its line "Published package" is a release matter too; its other findings are not | Say it in the first line, also when no security command is configured. The user decides whether the release waits |
| What would be published is what should be | Where the product is a package, build it the way it will be published, without publishing, into a temporary directory outside the checkout. List the files inside and compare them with the last release | Say what was added or lost. The repair is a change of its own, before the release, not part of it |

Done when every check has a result, and each one that did not pass is a question for step 4 or a reason to stop.

## 3. List what is in it

The release holds everything on the default branch since the last release tag. Build the list from the records, never from memory:

| Record | How to read it |
| --- | --- |
| The commits and the merged pull requests | `git log <last tag>..HEAD --first-parent` |
| The plans completed since then | The plans directory and the delivery history |
| The recorded small changes | Their `change.md` files |
| The change log entries already written | The change log |

Compare the commits with the change log, in both directions:

- A change in the commits that the change log does not have is added.
- An entry in the change log that no commit carries is left out of the proposed notes, and the user is asked about it in step 4. Look in the code before you say that nothing carries it.

Read what each commit changes, not only its message: a message can call a change small that takes something away. A change with no plan and no source behind it is still listed; say that it has none.

Sort every item by what it means for a person who uses the product:

| Kind | What it is |
| --- | --- |
| **Breaking** | Something that worked before now works differently or is gone: a command, an option, a setting, a stored format, an interface other programs call |
| **Added** | Something the product can now do |
| **Changed** | Something it does differently, where nothing that worked before stops working |
| **Fixed** | A defect that is gone |
| **Internal** | A change no user can see. It is left out of the notes |

For every breaking item, write what a user must do when they upgrade: the old form, the new form, and the step between them. Run the old form once, and say what the product does with it now.

Done when every commit since the last tag is in one kind, every item in your list names its commit or pull request, and every breaking item says what the user must do.

## 4. Propose the version, the notes and the plan

Choose the number by the rule this repository has followed, read from its earlier releases and its decision table. Where it follows the usual three-part form and has no rule of its own:

| The release holds | The number changes |
| --- | --- |
| A breaking item | The first part. Before version 1.0.0, the second part |
| An added or changed item, and nothing breaking | The second part |
| Only fixed items | The third part |

Give the proposal in this order:

| Part | What it holds |
| --- | --- |
| **First line** | A security problem or a check that could not be run, when there is one. Then whether the release is breaking |
| **How this repository releases** | The table from step 1 |
| **Is it ready** | Each check from step 2 with its result and what was seen |
| **What is in it** | Each item with its kind and its commit, and each change log entry that no commit carries |
| **The version** | The number, with the one item that decides it |
| **The release notes** | In the change log's own form, written the way the last release wrote them |
| **The plan** | Every step from steps 5 to 7, in order, as the table below |
| **Questions** | Everything the user must decide, each with what you propose |

Breaking items come first in the notes, each with what the user must do. Use the change log's heading for them where it has one. In a change log that is a plain list, the item begins with the word "Breaking:". Name commits in the notes only where the change log does.

| Step in the plan | Makes public | Can be undone |
| --- | --- | --- |
| Change the version and the change log, and commit | Nothing yet | Yes |
| Push the branch, open a pull request, merge it; or push the commit, as this repository does | The commit | By a commit that reverts it |
| Create the tag | Nothing while it is only here | Yes, while it is not pushed |
| Push the tag | The version number, for good, and whatever the tag starts | No. A pushed tag is never moved or deleted |
| What a person runs after it: publishing a package, a release page, a deployment | The product itself | Usually not |
| Check the release from outside | Nothing | Not needed |

Ask for a yes. Three rules say what a yes covers:

- **A yes covers the steps the user saw in the plan**, with the version and the notes as shown.
- **A yes given before the plan was shown covers a step it names**, as long as the plan holds no surprise about that step.
- **Publishing a package and deploying need a yes of their own, given after the user was told in this conversation that the step publishes or deploys.** When pushing the tag would start a pipeline that publishes or deploys, or when users install straight from the tag, the push of the tag is that step. A yes to "push the tag" from a user who was not told what the push starts does not cover it.

When the user asked only what the next release would contain, the proposal is the answer: stop here.

Done when the user has the proposal, and has said yes, or has changed it.

## 5. Prepare it

Start only after the yes of step 4. Work the way step 1 found: on a branch such as `release/v<version>` where the repository releases through a pull request, or on the default branch where it does not.

| Change | How |
| --- | --- |
| The version, in every place step 1 listed | By the package manager's own command where it has one, so a lock file stays correct; by hand elsewhere. Read the diff after the command: when it changed anything but the version, put that file back and change the line by hand |
| The change log | The way the last release did it: the same heading form, with the day of this commit where earlier headings have a date, and the waiting heading kept where the last release kept it |
| Anything the last release also changed | An install line in the README, a badge, a constant in the code |

Leave every mention of an older version as it is: earlier headings of the change log, and the versions of other packages.

Then search the repository for the old version number once more. Every place that is left must be one you can explain. Compare the files you changed with the files the last release changed: the same files, and about as many lines.

Run `npx collab-swarm guard --checks`. Where the product is a package, build it once more as in step 2, and read the version inside what was built.

Commit with the subject in the form of the last release. Keep the trailers that the session or the repository asks for. Use the Git identity as it is set; when it differs from the earlier releases, say so in the report. A version number is not feature code, so this commit needs no plan. Nothing else rides along: no fix, no upgrade, no change of wording outside the notes.

Done when one commit holds the whole release, the checks pass on it, and no place still says the old version without a reason.

## 6. Make it public, one approved step at a time

Take the steps of the plan in order. Before each one, check that the user's yes covers it. After each one, look at what now exists before you go on.

| Step | Rule |
| --- | --- |
| Push, pull request and merge | As the repository's last release did. Use the merge method the repository uses; `open-pull-request` has the table |
| Create the tag | On the commit that is on the default branch after the merge, not on the branch's own commit. In the form step 1 found: the same kind, the same name form, the same message form |
| Push the tag | Only the one tag, by name |
| Publish or deploy | Only with the yes step 4 describes. When it needs a person's own sign-in or a secret, it is the user's to run: give them the exact commands, or a script from `wizard` |

When the push of the tag must wait for a yes, do not create the tag either. The user may want one more commit first, and the tag belongs on the commit that is released. Hold both steps, go on to step 7 with what can be checked, and report the release as prepared, not as released.

When a step fails, look before you try again. A command that ended with an error may still have done its work: check whether the pull request, the tag or the package already exists. Never run an outward step a second time without looking.

Three things are never done:

- **A pushed tag is never moved or deleted.** A release that turns out wrong gets a new version that repairs it. A tag that was never pushed may be made again.
- **A tag is never made on a commit the checks did not pass on.**
- **A release is never made to look older or newer than it is**: no changed dates, no rewritten history on the default branch.

Done when every step the user said yes to is done and seen to exist, and every step without a yes is named as waiting.

## 7. Check the release from outside

Get the release the way a user would, in a fresh directory outside this checkout: clone at the tag, or install the version by the install line in the README. When the tag waits for a yes, clone the default branch, and say that the tag could not be checked. Then check:

| Check | Holds when |
| --- | --- |
| The tag | It is on the remote, and it points at the commit on the default branch |
| The version | The product, run from the fresh copy, reports the new number |
| The contents | One added or fixed item from the notes can be seen to work |
| The notes | The change log in the fresh copy has the new heading and the items shown in step 4 |

Remove the fresh directory afterwards.

Report as this table:

| Line | What it says |
| --- | --- |
| **Released** | The version, the tag, and the commit it is on. Or "Prepared, not released", with what exists and where |
| **Holds** | The notes, in short, with breaking items first |
| **Checked** | The four checks above, with what was seen |
| **Waiting for you** | Every step with no yes, with the exact command and what it starts: the push of a tag, publishing, a deployment, an announcement |
| **Seen on the way** | Anything found that is not part of the release, and the skill it should go to |
| **To go back** | The last version that was good, and how a user gets it |

A release that works from outside is not yet a release that works for its users. When they have had it for a period, `learn-from-production` reads what came back: say so in the last line of the report, with the date the period ends when the user named one.

Done when the release was seen to work from outside this checkout, and the user knows what is released and what still waits for them.
