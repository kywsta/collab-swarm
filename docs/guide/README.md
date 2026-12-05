# The collab-swarm guide

collab-swarm works best when you talk to your agent about the work, not about the tool. You say what you want in your own words. The agent picks the skill, the skill follows the workflow, and the files in your repository record what happened. This guide teaches that habit, one job at a time, with requests you can copy.

The [README](../../README.md) says what collab-swarm is and lists every command. This guide says how to use it.

## The pages

| Page | What you learn |
| --- | --- |
| 1. [Set up collab-swarm](./01-set-up.md) | Install it, answer `init`, make the checks run, and commit |
| 2. [Work with your agent](./02-work-with-your-agent.md) | What to say, which skill answers, and how to see what a skill will do |
| 3. [Write the project documents](./03-write-the-documents.md) | Business requirements, product requirements, the data model, the decision table, the API contract and the design brief |
| 4. [Review the documents](./04-review-the-documents.md) | The audit, three checkers who wrote none of it, and how a finding ends |
| 5. [Plan the backlog and claim work](./05-plan-the-backlog.md) | The delivery plan, the board, a claim, and what to do when the requirements change |
| 6. [Deliver a feature](./06-deliver-a-feature.md) | One plan from requirements to merged code, by hand or with the delivery loop |
| 7. [Smaller work](./07-smaller-work.md) | A small change, a defect, a refactoring, a security review and a quick question |
| 8. [Ship and learn](./08-ship-and-learn.md) | The pull request, the reviewer's comments, the release, and what real users tell you |
| 9. [Rule sets and packs](./09-rule-sets-and-packs.md) | The conventions your code is built by, researched from the code itself |
| 10. [Work across repositories](./10-work-across-repositories.md) | A hub that holds the documents and plans, with the code in other repositories |
| 11. [Keep the repository healthy](./11-keep-it-healthy.md) | The guard, Git hooks, upkeep, upgrades and compacting the history |
| 12. [Recipes and pitfalls](./12-recipes-and-pitfalls.md) | Requests to copy, and mistakes to skip |

Read pages 1 to 6 in order the first time. After that, each page stands alone.

## Where each page sits in the life of a project

```mermaid
flowchart LR
    SETUP["Set up, page 1"] --> DOCUMENTS["Write the documents, page 3"]
    DOCUMENTS --> REVIEW["Review them, page 4"]
    REVIEW --> BACKLOG["Plan the backlog, page 5"]
    BACKLOG --> DELIVER["Deliver a feature, page 6"]
    DELIVER --> SHIP["Ship and learn, page 8"]
    SHIP -- "what users tell you" --> DOCUMENTS
    SMALL["Smaller work, page 7"] --> SHIP
    RULES["Rule sets, page 9"] -. "how the code is built" .-> DELIVER
    HEALTH["Keep it healthy, page 11"] -. "every week" .-> BACKLOG
```

| Step | What happens |
| --- | --- |
| Set up | collab-swarm is installed, and every agent reads the same instructions |
| Write the documents | The project's facts are written down: why, what, which data, what is decided |
| Review them | Agents that wrote nothing look for contradictions, lost users and missed goals |
| Plan the backlog | The documents become an ordered list of features that people and agents claim |
| Deliver a feature | One feature goes from a plan to reviewed, verified and merged code |
| Ship and learn | A release goes out, and what real users report comes back as new work |
| Smaller work | A fix, a defect or a refactoring takes a shorter path to the same review |
| Rule sets | The conventions of each repository are researched, so every agent builds the same way |
| Keep it healthy | Programs check what agents might forget, and report what went stale |

## If you only remember one thing

Say what you want, and how you will know it is done:

```text
Deliver password recovery. Stop before anything is pushed.
```

You do not need to name a skill or a command. The agent finds the claimed feature, asks the delivery loop for the next step, hands each step to a fresh agent, and stops where a person must say yes. Every step leaves a file behind, so you can check the work without replaying the conversation.

## Three ideas behind every page

| Idea | What it means for you |
| --- | --- |
| **Git is the only tracker** | A pushed branch claims a feature. A complete plan on the default branch marks it done. Nobody updates a second tool |
| **A maker never approves its own work** | The agent that wrote a document, a plan or code is never the one that judges it. A fresh agent reviews, and a file records the result |
| **A person decides** | Product choices, gates and approvals are yours. Agents propose, and wait for your yes before anything is pushed, published or merged |

Next: [Set up collab-swarm](./01-set-up.md).
