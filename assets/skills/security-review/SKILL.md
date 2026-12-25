---
name: security-review
description: Review a diff or area for concrete exploit paths against roles, data, and money rules. Use when asked if code or a feature is safe.
---

# Security Review

A code review asks whether the code does what it should. This review asks what the code lets someone do that it should not. It starts from the project's own promises: what each role must never be able to do, who may see which data, and where the money goes. Each promise is a claim, and each claim is followed through the code.

You review code you did not write. It **reports**; it does not repair. Findings go back as `blocking` or `advisory`, in the shape [`code-review`](../code-review/SKILL.md) uses. Read the shared [review and completion contract](../../workflow/topics/delivery-loop.md#review-and-completion) before starting.

This is a review by reading the code and trying a local copy of the product. It is not a test by attack, and it does not replace one for a product that holds money or personal data. Say so in the report.

## 1. Fix the scope

| Asked for | The scope |
| --- | --- |
| A feature review | The same diff `code-review` reads: from `implementation_base_sha` of the plan, or the `base_sha` of a small change |
| A diff the user names | From the commit they name, or the branch's merge base with the default branch |
| "Is this safe?" about an area or the whole repository | Every way in to it: each route, handler, job, message it receives, and command it offers |

For a diff, decide first whether there is anything to review. It applies when the diff touches one of these:

| The diff touches | Example |
| --- | --- |
| Who the caller is | Sign-in, a code, a token, a session |
| What a caller may do | A role, a permission, a check that a record belongs to the caller |
| Money, or something done once | A payment, a refund, a vote, a reservation, stock |
| Personal data | A name, a phone number, an address, a field the entity relationship document marks as personal |
| Input from outside | A request, an upload, a file, a message from another system, text given to a model |
| Secrets and configuration | A key, a password, a setting of the server, the build pipeline |
| Dependencies | A new package, a new version |

When it touches none, say "nothing in this diff for a security review" in one line, with what the diff does touch, and stop. That is a result.

A diff stands on older code: the sign-in and the checks in front of the new lines. Read those too. New code is only as safe as what lets a caller reach it.

Find out who can read the repository: only the team, or anyone. Step 6 depends on it.

Done when the scope is a fixed diff or a list of ways in, or you have said that there is nothing to review.

## 2. List what must hold

Write the claims down before you read the code for faults. A claim is one sentence that is either true of the product or false, with the document that makes it.

| Where to read | The claims it gives |
| --- | --- |
| Product requirements, `Users and roles` | Each line of "what they must never be able to do" is a claim: "A staff member cannot refund a payment" |
| Product requirements, `Data and privacy` | Who can see each kind of data, who can change it, and how long it is kept |
| Business requirements, the business rules | Rules about money, about ownership and about what happens once: "A pet is sold once" |
| Entity relationship document | Each field marked as personal data, with who may see it |
| Decision table | What is decided about sign-in, tokens, payment and how long data is kept |
| API contract | `Who may call it` for each operation, and what an error may say |
| Rule set, `STACK.md` | How this repository checks who a caller is and what they may do |

List the claims that the scope can break. A claim about a part with no code yet is not listed; name those parts once, under what you did not look at.

Where the project has none of these documents for the scope, write the claims from the code: the roles it knows, the data it holds, what costs money. Say that they are yours and not the project's, and name the missing document in the report.

Done when the claims are a table of sentences with their sources, and each can be shown true or false.

## 3. Follow each claim through the code

**Before you run the product or its tests, read its settings and what it writes to its log when it starts.** A product that prints its settings prints its secrets into your session. When it does, catch its output and never show it.

**Trace every entry point and caller with the code graph first.** When `graphify-out/graph.json` exists in the target repository, run `graphify path "<entry>" "<sensitive-action>"` and `graphify explain "<symbol>"` (passing `--graph <repository-path>/graphify-out/graph.json` in a hub; see [local code graph](../../workflow/topics/code-graph.md)) to locate every route, job, and caller reaching sensitive actions before reading each file on the path directly. Use `rg` (or `grep --exclude-dir=graphify-out`) for text searches so generated graph JSON never truncates results.

For each claim, find where the code makes it true. Three things decide whether it holds:

| Question | It holds when |
| --- | --- |
| Where is it checked? | On the side the user cannot change. A check in a screen, an app or a page is a courtesy to the user, not a check. A role, a price or a result that arrives in the request is the caller's word |
| For every way in? | Every route, job and message that reaches the action passes the check. One way in without it is enough to break the claim |
| For this record, not only for this role? | The code checks that the order, the address or the file belongs to the caller. A signed-in customer is not allowed to read every customer's order |

Then look for what no claim names. These are the same in every product:

| Class | The question |
| --- | --- |
| Who the caller is | Can a code or a token be guessed, used twice, or used after it should have ended? Is there a limit on tries? What happens when the caller sends nothing where a code should be? |
| What comes from outside | Does text from a caller reach a database query, a command, a file path, a page, a redirect, a template or a model's instructions, without being made safe for that place? |
| Money and things done once | Does the result come from the party that holds the money, never from the caller's device? Can the same request, sent twice or twice at once, do the thing twice? Is every amount worked out on the server? |
| Secrets | Is a key, a token or a password in the code, in a committed setting, in a log, in what is sent to a browser or an app, or in an error message? |
| Personal data | Does a log, an export, a list or an error show a field to someone the documents do not name? |
| What the product gives away | Does an answer say whether a phone number is registered, show a stack trace, or differ in a way that tells a stranger something? |
| Limits | Can a caller ask without end for a code, a large file, or an expensive answer? |
| Configuration | A default password, a debug mode left on, an origin rule that allows everyone, storage that anyone can list |
| Dependencies | Does the project's own audit command report a known problem? Who publishes a new package, and does it run a script when it is installed? |

For a diff, judge what the diff adds and what it newly makes reachable. A fault that was there before the diff is reported apart, as older than this change.

Run the project's own commands where it has them configured: the dependency audit, a scan for secrets. Read what they report; do not copy their list into yours without looking at each line. Such a command may ask a package registry: where the project has none configured, run none unless the user agrees, and name it under what you did not look at.

Done when every claim has a place in the code where it is made true, or a place where it fails, and each class in the table was asked of the scope.

## 4. Prove each finding, or drop it

A finding is a path, not a pattern. Write for each one: who (which role, or nobody signed in), does what (the request, with what it holds), and gets what.

| Proof | What it is | May be blocking |
| --- | --- | --- |
| `Shown` | You did it against a local copy of the product, or a test you ran shows it, starting from what a caller can really send | Yes |
| `Traced` | You read the whole path: the way in, the missing or wrong check, and the effect, each with its file and line. Also a path you showed only after placing a record by hand that no caller can create today | Yes |
| `Suspected` | You could not finish the path, or its last step lies outside the repository, such as who reads a log. Say what is missing | No. It is advisory, with what would settle it |

One finding for each cause. Two faults that give the same result are two findings; a result that follows from another finding is part of that finding's path. Where one part of a path is shown and another traced, say which.

Drop a finding when the framework or a layer above already prevents it, after you have seen that it does. Drop one that needs something the attacker cannot have. A list of patterns that might be dangerous is not a review.

Four limits hold while you prove something:

- **Only a local copy.** The product started on this machine, with its sample data, is a local copy. Never try anything against production, a shared test system, or a system that belongs to someone else, such as a payment provider or a package registry.
- **Change no code.** A script or a test you write as proof is not left in the repository. Its steps go in the report.
- **Never print a secret.** Say where it is and what kind it is: "a payment key in the server's settings". Not its value, and not part of it. A secret may be used in a proof on the local copy, in memory only.
- **Take nothing.** Showing that another customer's order can be read is enough. Open one, and check that its fields are there.

Done when every finding has a path and a proof, and the ones without a path are gone.

## 5. Sort and route

| The finding | Severity |
| --- | --- |
| A claim from step 2 fails, and the path is `Shown` or `Traced` | Blocking |
| Someone can see or change what they must not, or do twice what may be done once | Blocking |
| A secret is in the repository, in a log or in an answer | Blocking, and it comes first in the report. Everyone who can read that place has it, the team included |
| The path is `Suspected` | Advisory, whatever claim it touches. The proof decides |
| The fault makes an attack easier and is not one by itself: an error that shows too much, a body with no size limit | Advisory |
| A fault older than the diff under review | Reported apart, with its own severity. It stands in the way of the feature when the feature makes it reachable, or makes what it gives worse: a false session that could read orders can now send money |

A claim about something that is not built is not a finding. It is a row of the claims table that says "Not built".

Each finding goes to one place. When its parts need different places, split it. A finding that needs several things in turn names the first.

| What it needs | Where it goes |
| --- | --- |
| A repair with a known cause, inside the change under review | Whoever made the change. In the delivery loop, a row of `review.md` |
| A repair with a known cause, outside it | `small-change`, with a test that fails first. Repairs that share one cause are one change |
| A cause that is not known | `investigate-defect` |
| A part of the product that is not built yet, such as the limits of a sign-in | Its feature row in the delivery plan |
| A new design: another way to sign in, another way to hold a secret | A question with `to-decision-table`, then a feature row |
| A known problem in a dependency | The [`upkeep`](../upkeep/SKILL.md) skill's rules for it |
| A secret that was exposed | The user, first. It must be replaced by a new one where it was issued: removing it from the file does not make it secret again, and it stays in the Git history |
| A risk the owner chooses to live with | Only the owner decides. It is a row in the decision table, with the reason and the date it is looked at again. You never accept a risk yourself |

Done when every finding has a severity and one place to go.

## 6. Report

Give each finding in the shape `code-review` uses, with `Path`, `Proof` and `Route` in place of `Impact`:

```text
[blocking|advisory] Short title
Source: <the claim as written, with its document; or the class from step 3>
Location: <file and function>
Path: <who does what, and gets what, in one or two sentences>
Proof: <Shown | Traced | Suspected>
Route: <where it goes>
```

Write `Source` in [plain names](../../workflow/topics/plain-names.md#plain-names): the claim as the document writes it, never an identifier alone.

The report has these parts, in this order:

| Part | What it holds |
| --- | --- |
| **First** | An exposed secret, and a fault that can be used today against the running product. Where no person is present, "at once" means first in the report |
| **Findings in the scope** | Each in the shape above |
| **Older findings** | For a diff: faults that were there before it, with whether each stands in the way of the feature |
| **Steps of each proof** | What was sent and what came back, one row for each finding that is `Shown` |
| **Claims** | The table below, also when nothing was found |
| **Not looked at** | The settings of the servers, another team's service, a command that was not run, parts with no code |

A review that says only "no findings" cannot be told from a review that did not look. So the claims are always given:

| Claim | Holds | Where the code makes it true, or where it fails |
| --- | --- | --- |
| A staff member cannot refund a payment | Yes | `refunds/send.ts`, `requireOwner`, on the only route that sends a refund |

`Holds` is `Yes`, `No`, `Not built`, or `Yes, while` with the condition it rests on, such as a key that must stay secret.

**Where the findings are written depends on who can read the repository.**

| Who can read it | In `review.md`, a pull request or any committed file | To the user, in this session |
| --- | --- | --- |
| Only the team | The finding in full | The same |
| Anyone | The title, the location and the severity. Not the path, not the proof | Everything |

Three rules hold for a file that anyone can read:

- **A title names the promise that is broken, not the way to break it.** "A refund can be sent by a person who is not the owner", not "The role is read from the request".
- **An exposed secret is not named in the file at all** until the user says it is replaced. Its place is the whole path.
- **A failed claim gives its place and no reason.** The claims table and the list of what was not looked at may be in the file.

When the user asks for the findings as a file outside the delivery loop, use the columns of the [review file](../../workflow/ARTIFACTS.md#review-file).

When the feature is delivered by the [delivery loop](../../workflow/topics/delivery-loop.md#delivery-loop), each finding is a row of the plan's `review.md` in that format, with `Security` in the `Axis` column. On a second round, set each finding marked `Repaired` to `Confirmed` or back to `Open`, after following its path again.

What you saw that is not a security matter, such as a missing plan or a status the documents do not allow, is one line for the code review. It is not a finding here.

Done when the user or the loop has every finding with its path and its route, the table of claims, and what was not looked at; and no code was changed.
