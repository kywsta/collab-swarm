---
name: investigate-defect
description: Reproduce a defect, narrow it to its root cause, and prove it with a failing test before any fix. Use when something is broken.
---

# Investigate a Defect

`small-change` fixes a problem whose cause is known. This skill finds the cause. It ends with a diagnosis a second person can repeat: the steps that show the problem, the line where right becomes wrong, and a test that fails for that reason.

A fix that is written before the cause is known hides the problem in one place and leaves it in the others. So this skill changes no product code. Read the [Defects section of the workflow contract](../../workflow/topics/small-and-maintenance.md#defects) before starting.

## 1. Write down the report

Read `collab-swarm.yml` for the sources and the check commands. Then write the report in five lines:

| Line | What it says |
| --- | --- |
| **Expected** | What the reporter expected to happen, in their words |
| **Happened** | What happened in its place: the exact words of the error, the wrong value, the missing thing |
| **Where** | The version or commit, the environment, and the account or data it was seen with |
| **How often** | Every time, sometimes, or once |
| **Since** | When it was last seen working |

Fill a line the reporter left empty from what you can see without changing anything: run the reported command once to read the exact words, and read the Git history for when the behaviour last changed. Mark such a line "seen in this session", so nobody takes it for the reporter's words. When what you see disagrees with the reporter, write both. Do not read the product code for causes yet: that starts in step 3.

Where the report is a finding of the feedback record ([`learn-from-production`](../learn-from-production/SKILL.md)), its lines are filled from the finding: the reporters' words, the versions, and the count as **How often**. Nobody has reproduced it yet, and a count of reports is not a cause.

As soon as **Expected** and **Happened** are known, find what the sources say. The sources are the ones `collab-swarm.yml` lists. A plan's own files are not a source: they show how a source was read. Take the first row that fits:

| What the sources say | What to do |
| --- | --- |
| A source describes the behaviour the reporter calls wrong | It is not a defect: the product does what was decided. Hand over to `to-decision-table`, with the question whether that decision should change |
| Two sources disagree about it | Hand over to `review-documents`, with the two places |
| No source describes the behaviour, right or wrong | Hand over to `new-feature`: nobody has decided what should happen |
| A source describes what the reporter expected, for this exact case or as a general rule | It is a defect. Go on to step 2. From a general rule, work out the expected result yourself and show the working |

To hand over is to end the investigation here. Tell the user four things, and run no later step:

1. The five lines of the report.
2. What the source says, in its own words, with the file and the heading.
3. That nothing was investigated further and nothing was changed.
4. The skill that takes it from here, and the question you would bring to it.

Start that skill only when the user agrees. It has its own rules for what is written down.

Before step 2, ask the user for a line that is still empty and that you need to reproduce the problem, one question at a time. Do not guess what was expected: it is the reporter's to say, and a source's to confirm.

Done when the report has all five lines and a source confirms what was expected, or the report was handed over with the four things above.

## 2. Reproduce it

See the problem yourself, in this session, before you read the code for causes. Start the product the way the repository documents it, and follow the report.

Then make the steps as few as possible: remove one step or one piece of data at a time, and keep only what the problem needs. Write the steps down as a numbered list a person can follow, with the exact command or input and the exact wrong result.

What you learn while you make the steps smaller, such as which inputs fail and which do not, is already evidence: put it in the list of step 3. Then correct the report: **How often** and **Where** now say what you saw.

When the problem does not appear:

| Check | How |
| --- | --- |
| The version | Check out the commit or version the report names |
| The data | Use the reporter's input exactly: the same length, characters, language, empty fields |
| The configuration | Compare the settings, the feature flags and the environment variables |
| The state | Try a fresh install, then one with old data; try signed in and signed out |
| The timing | Repeat it 20 times; try two actions at once; try a slow or cut connection |

A problem that appears only sometimes is not reproduced until you know the condition that makes it appear every time, or you can say how often it appears in how many tries.

When it still does not appear, stop. Report what you tried and the one thing you need from the reporter: a log, a screen recording, the exact input. Never propose a fix for a problem you did not see.

Done when a numbered list of steps shows the problem in this session, or you stopped and said what is missing.

## 3. Narrow it down

**Trace call chains with the code graph first.** When `graphify-out/graph.json` exists, run `graphify explain "<symbol>"` and `graphify path "<from>" "<to>"` (passing `--graph <repository-path>/graphify-out/graph.json` in a hub; see [local code graph](../../workflow/topics/code-graph.md)) to locate callers and other sites with the same mistake in step 4, then read every file on the path directly. Use `rg` (or `grep --exclude-dir=graphify-out`) for text searches.

Find the place where a right value becomes a wrong one.

First run `git status`. When a file you may need to change has uncommitted work that is not yours, stop and ask: a probe, or the removal of one, must never destroy it. Keep no copy of a file outside the repository.

Choose the way by what you have. When more than one row fits, start with the first:

| What you have | Way to narrow it |
| --- | --- |
| It worked in an earlier version | `git bisect` between a good commit and a bad one, with the steps from step 2 as the test. Find a good commit by trying older ones. End with `git bisect reset`, then read what the commit it names changed |
| A wrong value on the screen or in a response | Follow the value backwards, from where it is wrong to the last place it was right |
| An error with a stack trace | Start at the first frame that is this project's own code, and read what it was given |
| It happens only with some data or timing | Change one thing at a time until the smallest difference between "works" and "fails" is left |

Work with one guess at a time. Keep the list in the conversation, and write each guess down before you test it:

1. State the guess as a sentence that can be false: "the total is rounded before the tax is added".
2. Say what you would see if it were true, and what you would see if it were false.
3. Do the check that tells the two apart.
4. Keep the result in a short list: the guess, the check, true or false.

A change you make to the code here is a probe, not a repair: a log line, a fixed value, a line switched off. Undo each probe by hand when you are done with it, and the last one in step 5. Do not keep a change because the problem went away; you have then found where to look, not what is wrong.

Done when one place in the code is left, and the list says what was ruled out and how.

## 4. Name the cause

The cause is the earliest place where the code does something its contract does not allow: the source, the specification or the rule set. A repair at the cause makes the problem impossible. A repair anywhere later only hides it.

| The reporter sees | A later place, not the cause | The cause |
| --- | --- | --- |
| The screen shows a total that is 1 cent too low | The screen formats the number it was given | The order is priced with a number type that cannot hold cents exactly |

The cause is found only when all three of these hold:

| Question | Holds when |
| --- | --- |
| Does it explain everything in the report? | It explains when the problem appears, and also when it does not |
| Can you switch the problem on and off? | You made it appear and disappear in this session by changing only this place |
| Why did nothing catch it? | You can name the missing test, the missing check, or the test that checked the wrong thing |

When one does not hold, go back to step 3 with the next guess.

Then search the repository for the same mistake in other places: the same call, the same pattern, a copy of the same function. List each place with its file and line. They decide the size of the repair in step 6.

Name the cause in one sentence, with the file and the line where a repair would go. When other lines take part, name them after it.

Done when the cause is one sentence with a file and a line, all three questions hold, and the other places with the same mistake are listed.

## 5. Prove it with a test that fails

Write one test that fails now because of the cause, with the [`tdd`](../tdd/SKILL.md) skill's rules:

- It drives the product through a public boundary: the one the specification's test plan names for this behaviour, or else the one the reporter used.
- Its expected value comes from the source in the report, not from what the code does.
- Its name says the behaviour that should hold, not the defect.
- It holds the smallest example that shows the problem. Other examples go in the diagnosis, for the repair to cover.

Then show that the test and the cause belong together:

1. Run the test with the probe from step 4 that switched the problem off. It passes.
2. Undo the probe. Run the test again. It fails, and its message shows the wrong result from the report.

A test that fails with the probe in place, or for another reason, proves nothing: repair the test.

Run the full [project checks](../../workflow/topics/delivery-loop.md#project-checks) once with `npx collab-swarm check --ci`, which changes no file, so you know this test is the only new failure.

Leave the test in the working tree. Do not commit it alone: a commit with a failing test breaks the checks for everyone, and the test belongs in the same commit as the repair. This is the one skill that ends with a check failing and with work not committed. Say both in the report, so nobody takes it for finished work.

When no test can reach the problem through a public boundary, say why, and give the steps from step 2 as the check a person repeats after the repair.

Done when one new test fails for the named reason, no probe is left in the code, and nothing was committed.

## 6. Report the diagnosis and hand over

Give the diagnosis as this table. Where a cell would be too long, such as the steps or the guesses, put a list or a second table below it:

| Line | What it says |
| --- | --- |
| **Problem** | Expected and happened, in one sentence each, with the source |
| **Seen in** | The version or commit, how often, and with which inputs or data |
| **Steps** | The numbered list from step 2 |
| **Cause** | One sentence, with the file and line |
| **Came in with** | The commit that introduced it, when the history shows it |
| **Why nothing caught it** | The missing or wrong test or check |
| **Ruled out** | Each guess that was false, and the check that showed it |
| **Test** | The path and name of the failing test, and its failure message |
| **Same mistake elsewhere** | Each other place, or "none found" with what you searched for |
| **Damage** | Data the defect has already written wrongly, and any record that is no longer true, such as a result in a `verification.md`. Or "none found" |
| **Likely repair** | One sentence: what would change at the cause. It is a suggestion for the repair's contract, and nothing was changed |
| **Left behind** | The failing test, not committed, and the check that now fails because of it |

Then choose where the repair goes:

| What you found | Where it goes |
| --- | --- |
| One cause, and the repair fits one ticket | `small-change`. The contract's **Why** is the cause, and its acceptance criteria include the steps from step 2 |
| The repair needs several tickets, a new seam, a migration, or the same mistake is in many places | `deliver-change`, or a row in the backlog with [`to-backlog`](../to-backlog/SKILL.md) |
| The defect is in a feature whose plan is still open: the stage in its `plan.yml` is not `complete` | That plan. Tell its coordinator; do not open a small change beside it |
| The cause is outside the repository: a dependency, a service, the configuration, the data | The user, with the evidence. A way around it inside the repository is a small change the user agrees to first |
| The defect has already written wrong data | The user, in the first line of the report. Never repair stored data yourself: the owner decides how |
| The defect lets someone see or change what they must not | The user, at once and only the user. Do not put the steps in a public issue or a public pull request |

Whoever makes the repair runs the steps from step 2 again against the real product afterwards. A test that passes is not enough: the problem the reporter saw must be gone.

Done when the user has the diagnosis, knows where the repair goes, and no product code was changed.

## Inside the delivery loop

When the [delivery loop](../../workflow/topics/delivery-loop.md#delivery-loop) gives you a repair and the cause is not plain, the report is already written: the row of `verification.md` or `review.md` you were given. Run steps 2 to 5. Then repair the cause inside the plan, as the loop's instructions say, and commit the test with the repair. Hand nothing to `small-change`, and set nothing to `Pass` or `Confirmed`: the checker does that.
