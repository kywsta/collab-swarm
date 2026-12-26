# Feature delivery workflow

**Workflow version:** 1

This is the shared contract for planning and implementing one feature. It keeps the artifacts a developer actually reads: requirements, a technical specification, and executable tickets. Git owns history; tests and reviews verify the result.

It is deliberately language and framework agnostic. What the project uses, where its truth lives, and which commands verify a change all come from `collab-swarm.yml` and from the skill packs installed alongside this file.

```text
requirements → specification → tickets → implementation → review → complete
```

## Contract topics

Read only the topic file that applies to your current task:

| Topic file | What it covers |
| --- | --- |
| [Feature planning and implementation](topics/feature-planning.md) | Backlog origins, plan layout, stage flow, sources of truth, source changes, specification, tickets, and ticket implementation |
| [Small changes, defects, refactoring, implementation reviews, and history](topics/small-and-maintenance.md) | Small changes, defect investigations, refactoring rules, implementation reviews for alignment and slop, and compacting finished delivery history |
| [Delivery loop, review, checks, and validation](topics/delivery-loop.md) | Project checks, two-axis review and completion, autonomous delivery loop, escalation, and plan validation |
| [Releases and post-release feedback](topics/releases-and-feedback.md) | Cutting releases from records and learning from production feedback |
| [Rule sets, repositories, guard, hooks, and upkeep](topics/rule-sets-and-repositories.md) | Multi-repository hubs, repository rule sets and seams, guard, Git hooks, and upkeep |
| [Local code graph (Graphify)](topics/code-graph.md) | Optional local Graphify map for code exploration, hub-safe queries, read-only sub-agent narrowing, and Git hygiene |
| [Plain names and session naming](topics/plain-names.md) | Speaking to humans in plain names and naming sessions after claiming a feature |
| [Artifact formats](ARTIFACTS.md) | Exact file shapes for plans, tickets, small changes, history, review, and verification |
| [Project documents](DOCUMENTS.md) | How business, product, data, decision, API, and design documents connect |
