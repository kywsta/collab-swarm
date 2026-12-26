---
name: verify-feature
description: Verify each feature acceptance criterion against the running product.
disable-model-invocation: true
---

# Verify the Feature

A review reads the code. This skill runs the product. For every acceptance criterion in the plan it does what the criterion says and writes down what happened, so "done" rests on something that was seen, not on something that was read.

You verify a feature you did not build. Read the [verification file format](../../workflow/ARTIFACTS.md#verification-file) and the [delivery loop](../../workflow/topics/delivery-loop.md#delivery-loop) before starting. Change no code: a criterion that fails is reported, and the agent that repairs it is not you.

## 1. List what must be true

Read the plan's `requirements.md`. Every named acceptance criterion is one row of the verification file, under the name the requirements give it. Read the `Test plan` section of `specification.md` for where each criterion can be observed.

A criterion the requirements mark as assumed, or that depends on an open question, is still a row: say so in its evidence.

Done when every acceptance criterion of the requirements is a row, and no row was added that the requirements do not have.

## 2. Choose how each one is checked

| Order | Way to check | Counts as evidence when |
| --- | --- | --- |
| 1 | Run the product and do what the criterion says: in the browser, the simulator, the command line, or against the running service | You saw the result yourself, in this session |
| 2 | Run an automated test that drives the product through a public boundary | The test exists, you ran it now, and it exercises this criterion and not a neighbour |
| 3 | Nothing an agent can do: a real payment, a physical device, another company's account | It does not. The result is `Not checked`, with the reason |

Reading the code is not a check. A test that passed yesterday is not a check. A test you would have to write is the builder's work, not yours: report the criterion as `Not checked` and say that no test covers it.

Done when every row has a way to be checked, or a reason it cannot be.

## 3. Run the product and look

Start the product the way the repository documents it: its launch configuration, its README, its run script. Then take the criteria one at a time. Set up what the criterion's "given" asks for, do its "when", and compare what you see with its "then".

Check the states around the criterion too: what the user sees while it loads, when there is nothing to show, when it fails, and when the connection is cut. A criterion that passes only on the first try, or only with the data the builder used, fails.

**Guard against completed slop** (see [the slop and visual assessment checklist](../review-implementation/SLOP-CHECKLIST.md)):

- **Real assets and live responses:** Verify that images, audio, downloads, and referenced media URLs return HTTP 200 with real playable or viewable payloads — never accept broken image icons, silent 404 media paths, or zeroed counters.
- **Browser console and network health:** Check for uncaught console errors and failed `4xx`/`5xx` network requests while exercising UI criteria across each relevant user role.
- **Visual mockup parity:** When `mockups:` is configured and the feature touches UI, visually compare the running screens against the approved mockups (serving local HTML mockups over local HTTP if `file://` blocks scripts or assets) and fail any hollow or skeletal screen that omits required fields, tables, controls, or states.

Done when every row that can be checked was checked against the running product in this session.

## 4. Write the verification file

Write `verification.md` in the plan directory, in the [format](../../workflow/ARTIFACTS.md#verification-file):

| Result | When |
| --- | --- |
| `Pass` | You saw the "then" happen. The evidence says what you saw |
| `Fail` | Something else happened. The evidence says what, exactly |
| `Not checked` | No agent can check it. The evidence says why, and what a person must do |

The evidence is one or two sentences a reader can repeat: the command and the line it printed, the words on the screen, the status and body of the response, the name of the test and its result. Never write `Pass` for something you inferred.

On a later round, check again every row whose result is `Repaired`, and any row the repair could have touched, and add 1 to `Round`. Never leave `Repaired` standing: it becomes `Pass` or `Fail`.

Done when every row has a result and evidence, and no row says `Pass` without something that was seen.

## 5. Report

Report in plain words: how many criteria passed, failed and could not be checked; each failure with what happened in place of what was expected; and what a person must check by hand. Then stop.

Done when the user or the loop knows the result of every criterion, and no code was changed.
