import { dirname, isAbsolute, join, resolve } from 'node:path';
import type { Selections } from './options.js';
import { exists, readText } from './util/fs.js';
import { CliError } from './util/log.js';
import { asDict, asString, asStringList, parseYaml, toYaml, type Dict } from './util/yaml.js';

export const CONFIG_FILE = 'collab-swarm.yml';
export const CONFIG_VERSION = 1;

/**
 * A source is a kind of ground truth a plan is written from. Kinds are open:
 * a project declares whichever it has. `to-requirements` reads the labels and
 * paths, so a project with no design tool simply omits `design`.
 */
export interface SourceConfig {
  /** How the source is named to a human: "PRD", "OpenAPI contract". */
  label: string;
  /** Globs, relative to the repository root. */
  paths: string[];
  /** One line telling the agent what to take from it. */
  use?: string;
  /**
   * A contract this repository *defines* rather than consumes.
   *
   * The same `api:` source means opposite things on each side of the wire: an
   * app reads the contract, so an operation it lacks is a gate another team
   * must close; a service defines it, so the same gap is the work itself. The
   * flag is what tells a planning agent which reading applies.
   */
  owned?: boolean;
  /** A source the agent must consult before planning, when present. */
  required?: boolean;
}

export interface CheckConfig {
  name: string;
  /** Shell command run from the repository root, or a coordinated repository's own directory. */
  run: string;
  /** Variant used by `check --focus <path>`; `{path}` is substituted, relative to where it runs. */
  focus?: string;
  /** Variant used by `check --ci` (verify instead of rewrite). */
  ci?: string;
  /** Skipped unless the named file or directory exists where it runs. */
  when?: string;
}

export interface GitConfig {
  remote: string;
  defaultBranch: string;
  branchPrefix: string;
}

/**
 * A code repository this one coordinates: a submodule, or a sibling checkout.
 *
 * Used when this repository is a hub — it holds the knowledge, the backlog and
 * the plans, while the code lands in repositories of its own. A feature's
 * branch carries the same name in the hub and in every repository its plan
 * touches, so one slug finds all of them.
 */
export interface RepositoryConfig {
  /** Short kebab-case name plans and tickets use: `api`, `participant`. */
  name: string;
  /** Checkout directory, relative to this repository's root. */
  path: string;
  /** The remote its branches are pushed to; the hub's remote when unset. */
  remote: string;
  /** Where its features merge: often `develop` rather than the hub's `main`. */
  defaultBranch: string;
  /** Its own checks, run from its own directory. */
  checks: CheckConfig[];
  /**
   * Packs this repository's rule set starts from. Optional and empty by
   * default: a pack is a baseline where one exists for the stack, and the
   * researched rule set in `.collab-swarm/rules/<name>/` builds on it.
   */
  packs: string[];
  /** Answers to those packs' questions, for this repository alone. */
  packOptions: Record<string, Selections>;
}

/**
 * What the document review team needs to know about this project.
 *
 * The three checkers are the same everywhere; what differs is the field the
 * product must work in, the research it is held to, and who its users are.
 * Recorded here rather than asked each time, so two reviews of the same
 * document are judged against the same standard.
 */
export interface TeamConfig {
  domainExpert: {
    /** The field the product must succeed in: "Teaching English as a foreign language". */
    field: string | null;
    /** Globs of the documents the project treats as evidence in that field. */
    evidence: string[];
  };
  userAdvocate: {
    /** Globs of the documents that describe the user groups. */
    users: string[];
  };
}

/**
 * How `run` delivers a feature without a person starting each stage.
 *
 * The loop decides the next step from the plan's own files; these settings say
 * who carries a step out, and where a person must still say yes.
 */
export const MERGE_METHODS = ['merge-commit', 'squash', 'rebase'] as const;
export type MergeMethod = (typeof MERGE_METHODS)[number];

/**
 * Where User Interface (UI) mockups live, and whether coding agents may update
 * them after aligning contradictions with the user.
 *
 * - `html`: local HTML/CSS/JS mockups in the repository (for example `mockups/**`).
 *   Agents report contradictions, ask alignment questions, and update the mockup
 *   files after the user approves the aligned change summary.
 * - `figma`: designs kept in Figma. Agents report contradictions and never edit
 *   Figma files.
 */
export const MOCKUP_KINDS = ['html', 'figma'] as const;
export type MockupKind = (typeof MOCKUP_KINDS)[number];

export interface MockupsConfig {
  /** `html` for local HTML/CSS/JS mockups, or `figma` for read-only Figma designs. */
  kind: MockupKind;
  /** Globs for local mockup files (`html`) or optional local frame index files (`figma`). */
  paths: string[];
  /** Optional Figma file or project URL (`figma`). */
  url?: string;
  /** Optional command run after updating HTML/CSS/JS mockups (for example a click-through checker). */
  check?: string;
}

/**
 * Optional local code graph tool used by exploration skills to locate code
 * before reading files directly. Always optional globally: when unset, skills
 * still use an existing graph automatically; setting `codeGraph: graphify`
 * tells `doctor` and `upkeep` to check local readiness and `.gitignore` hygiene.
 */
export const CODE_GRAPH_KINDS = ['graphify'] as const;
export type CodeGraphKind = (typeof CODE_GRAPH_KINDS)[number];

/**
 * Optional model assignments for semantic sub-agent roles.
 *
 * Emitted into tool-specific sub-agent definitions (`.claude/agents/*.md`,
 * `.cursor/agents/*.md`, `.codex/agents/*.toml`, `.opencode/agents/*.md`) and
 * Google Antigravity's workspace plugin hook (`.agents/plugins/collab-swarm/`),
 * allowing routine reading and checking to run on faster, lower-cost models
 * while keeping deep judgement on stronger models.
 */
export interface RoleModelsConfig {
  /** Model for read-only readers such as `source-reader`. */
  reader: string | null;
  /** Model for read-only document checkers. */
  checker: string | null;
  /** Model for comparison judges such as `draft-judge`. */
  judge: string | null;
}

export interface ModelsConfig extends RoleModelsConfig {
  /** Per-tool role model overrides keyed by target identifier (`claude`, `antigravity`, etc.). */
  targets: Record<string, RoleModelsConfig>;
}

/** Optional per-role command overrides for `npx collab-swarm run`. */
export interface RunCommandsConfig {
  /** Command template for maker steps (plan, implement, repair, pull-request, answer, merge). */
  maker: string | null;
  /** Command template for checker steps (review, verify). */
  checker: string | null;
}

export interface RunConfig {
  /**
   * The command that starts one agent for one step, with `{prompt}` where the
   * step's instructions go: `claude -p {prompt}`. Null means no agent is
   * started: `run` prints the step and stops, so a person or a coordinating
   * agent can carry it out.
   */
  command: string | null;
  /** Optional per-role command overrides so maker and checker steps can use different models. */
  commands?: RunCommandsConfig;
  /** Whether a finished plan waits for a person before any code is written (`auto` by default). */
  approvePlan: 'ask' | 'auto';
  /** Whether a complete feature waits for a person before its branch is pushed and a pull request is opened (`auto` by default). */
  approvePullRequest: 'ask' | 'auto';
  /** Whether review comments on the pull request wait for a person before an agent answers them under the user's name (`auto` by default). */
  approveReplies: 'ask' | 'auto';
  /** Whether a pull request whose checks pass waits for a person before it is merged (`auto` by default). */
  approveMerge: 'ask' | 'auto';
  /** How a pull request is merged here; null leaves it to what the repository's history shows. */
  mergeMethod: MergeMethod | null;
  /** How many times a review or a verification may send work back before a person is asked. */
  maxRounds: number;
  /** Seconds between continuous integration (CI) status polls while checks are pending; 0 disables waiting. */
  ciPollSeconds: number;
  /** Maximum seconds to wait for continuous integration (CI) checks before stopping; 0 disables waiting. */
  ciTimeoutSeconds: number;
}

export interface Config {
  version: number;
  project: string;
  /** Agent targets `init`/`sync` write for. */
  targets: string[];
  /** Directory holding one folder per feature plan. */
  plans: string;
  /** Markdown file holding the feature register, gate tracker and decisions. */
  backlog: string | null;
  /** Owner lanes used by the board ("Dev 1", "Backend", "Ana"). */
  lanes: string[];
  sources: Record<string, SourceConfig>;
  checks: CheckConfig[];
  git: GitConfig;
  /** Code repositories this hub coordinates, keyed by name; empty for a single repository. */
  repositories: Record<string, RepositoryConfig>;
  /** Extra skill packs, as bundled names, npm package names, or paths relative to the root. */
  packs: string[];
  /**
   * Answers to the questions a pack asks, keyed by pack name then option id.
   *
   * Recorded rather than asked again, so `sync` on a teammate's checkout
   * produces the same skills, rules and prose without another interview.
   */
  packOptions: Record<string, Selections>;
  /** The document review team's settings; empty until `review-documents` first asks. */
  team: TeamConfig;
  /** Optional User Interface (UI) mockups configuration (`html` or `figma`). */
  mockups: MockupsConfig | null;
  /** Optional local code graph opt-in (`graphify`) for `doctor` and `upkeep` readiness checks. */
  codeGraph: CodeGraphKind | null;
  /** Optional semantic role model routing for emitted sub-agents. */
  models: ModelsConfig;
  /** The delivery loop's settings. */
  run: RunConfig;
  /**
   * Commands that look after what no feature asks for: outdated dependencies,
   * known security problems. A command that exits with an error means "look at
   * this", not "the build is broken".
   */
  upkeep: CheckConfig[];
}

export interface LoadedConfig {
  config: Config;
  /** Repository root: the directory holding collab-swarm.yml. */
  root: string;
  /** Absolute path of the config file. */
  file: string;
}

export const DEFAULT_CONFIG: Config = {
  version: CONFIG_VERSION,
  project: 'This project',
  targets: ['claude'],
  plans: '.docs/changes',
  backlog: 'docs/delivery-plan.md',
  lanes: [],
  sources: {},
  checks: [],
  git: { remote: 'origin', defaultBranch: 'main', branchPrefix: 'feat/' },
  repositories: {},
  packs: [],
  packOptions: {},
  team: { domainExpert: { field: null, evidence: [] }, userAdvocate: { users: [] } },
  mockups: null,
  codeGraph: null,
  models: { reader: null, checker: null, judge: null, targets: {} },
  run: {
    command: null,
    approvePlan: 'auto',
    approvePullRequest: 'auto',
    approveReplies: 'auto',
    approveMerge: 'auto',
    mergeMethod: null,
    maxRounds: 3,
    ciPollSeconds: 30,
    ciTimeoutSeconds: 900,
  },
  upkeep: [],
};

function parsePackOptions(raw: unknown): Record<string, Selections> {
  const dict = asDict(raw);
  if (!dict) return {};
  const answers: Record<string, Selections> = {};
  for (const [pack, value] of Object.entries(dict)) {
    const entry = asDict(value);
    if (!entry) continue;
    const selections: Selections = {};
    for (const [option, choice] of Object.entries(entry)) {
      const id = asString(choice);
      if (id) selections[option] = id;
    }
    if (Object.keys(selections).length > 0) answers[pack] = selections;
  }
  return answers;
}

function parseSources(raw: unknown): Record<string, SourceConfig> {
  const dict = asDict(raw);
  if (!dict) return {};
  const sources: Record<string, SourceConfig> = {};
  for (const [key, value] of Object.entries(dict)) {
    const entry = asDict(value);
    if (!entry) continue;
    const paths = asStringList(entry.paths);
    const single = asString(entry.path);
    const label = asString(entry.label) ?? key;
    const all = single ? [...paths, single] : paths;
    if (all.length === 0) continue;
    sources[key] = {
      label,
      paths: all,
      ...(asString(entry.use) ? { use: asString(entry.use)! } : {}),
      ...(entry.owned === true ? { owned: true } : {}),
      ...(entry.required === true ? { required: true } : {}),
    };
  }
  return sources;
}

function parseChecks(raw: unknown): CheckConfig[] {
  if (!Array.isArray(raw)) return [];
  const checks: CheckConfig[] = [];
  for (const item of raw) {
    const entry = asDict(item);
    if (!entry) continue;
    const run = asString(entry.run);
    if (!run) continue;
    checks.push({
      name: asString(entry.name) ?? `check-${checks.length + 1}`,
      run,
      ...(asString(entry.focus) ? { focus: asString(entry.focus)! } : {}),
      ...(asString(entry.ci) ? { ci: asString(entry.ci)! } : {}),
      ...(asString(entry.when) ? { when: asString(entry.when)! } : {}),
    });
  }
  return checks;
}

function parseRepositories(raw: unknown, git: GitConfig): Record<string, RepositoryConfig> {
  const dict = asDict(raw);
  if (!dict) return {};
  const repositories: Record<string, RepositoryConfig> = {};
  for (const [name, value] of Object.entries(dict)) {
    const entry = asDict(value);
    const path = entry ? asString(entry.path) : null;
    if (!entry || !path) continue;
    repositories[name] = {
      name,
      path: path.replace(/\/+$/, ''),
      remote: asString(entry.remote) ?? git.remote,
      defaultBranch: asString(entry.defaultBranch) ?? git.defaultBranch,
      checks: parseChecks(entry.checks),
      packs: asStringList(entry.packs),
      packOptions: parsePackOptions(entry.packOptions),
    };
  }
  return repositories;
}

function parseTeam(raw: unknown): TeamConfig {
  const team = asDict(raw) ?? {};
  const expert = asDict(team.domainExpert) ?? {};
  const advocate = asDict(team.userAdvocate) ?? {};
  return {
    domainExpert: { field: asString(expert.field), evidence: asStringList(expert.evidence) },
    userAdvocate: { users: asStringList(advocate.users) },
  };
}

const ROLE_MODEL_KEYS = new Set(['reader', 'checker', 'judge']);

function parseRoleModels(raw: unknown): RoleModelsConfig {
  const dict = asDict(raw) ?? {};
  return {
    reader: asString(dict.reader),
    checker: asString(dict.checker),
    judge: asString(dict.judge),
  };
}

/** True when a single role-model map has at least one configured model. */
export const roleModelsConfigured = (models: RoleModelsConfig) =>
  models.reader !== null || models.checker !== null || models.judge !== null;

function parseModels(raw: unknown): ModelsConfig {
  const models = asDict(raw) ?? {};
  const targets: Record<string, RoleModelsConfig> = {};
  for (const [key, value] of Object.entries(models)) {
    if (ROLE_MODEL_KEYS.has(key)) continue;
    const entry = parseRoleModels(value);
    if (roleModelsConfigured(entry)) targets[key] = entry;
  }
  return {
    reader: asString(models.reader),
    checker: asString(models.checker),
    judge: asString(models.judge),
    targets,
  };
}

/** Resolves the effective role models for one target, falling back to top-level defaults. */
export function modelsForTarget(models: ModelsConfig, targetId: string): RoleModelsConfig {
  const specific = models.targets[targetId];
  return {
    reader: specific?.reader ?? models.reader,
    checker: specific?.checker ?? models.checker,
    judge: specific?.judge ?? models.judge,
  };
}

function parseRun(raw: unknown): RunConfig {
  const run = asDict(raw) ?? {};
  const commands = asDict(run.commands) ?? {};
  const maker = asString(commands.maker);
  const checker = asString(commands.checker);
  const approve = asDict(run.approve) ?? {};
  const rounds = typeof run.maxRounds === 'number' && run.maxRounds >= 1 ? Math.floor(run.maxRounds) : DEFAULT_CONFIG.run.maxRounds;
  const ciPollSeconds =
    typeof run.ciPollSeconds === 'number' && Number.isFinite(run.ciPollSeconds) && run.ciPollSeconds >= 0
      ? run.ciPollSeconds
      : DEFAULT_CONFIG.run.ciPollSeconds;
  const ciTimeoutSeconds =
    typeof run.ciTimeoutSeconds === 'number' && Number.isFinite(run.ciTimeoutSeconds) && run.ciTimeoutSeconds >= 0
      ? run.ciTimeoutSeconds
      : DEFAULT_CONFIG.run.ciTimeoutSeconds;
  return {
    command: asString(run.command),
    ...(maker !== null || checker !== null ? { commands: { maker, checker } } : {}),
    approvePlan: asString(approve.plan) === 'ask' ? 'ask' : 'auto',
    approvePullRequest: asString(approve.pullRequest) === 'ask' ? 'ask' : 'auto',
    approveReplies: asString(approve.replies) === 'ask' ? 'ask' : 'auto',
    approveMerge: asString(approve.merge) === 'ask' ? 'ask' : 'auto',
    mergeMethod: MERGE_METHODS.find((method) => method === asString(run.mergeMethod)) ?? null,
    maxRounds: rounds,
    ciPollSeconds,
    ciTimeoutSeconds,
  };
}

/** True when any semantic sub-agent model override is configured (flat or per-tool). */
export const modelsConfigured = (models: ModelsConfig) =>
  roleModelsConfigured(models) || Object.values(models.targets).some(roleModelsConfigured);

/** True when the project has told the review team anything about itself. */
export const teamConfigured = (team: TeamConfig) =>
  team.domainExpert.field !== null || team.domainExpert.evidence.length > 0 || team.userAdvocate.users.length > 0;

/** True when UI mockups (`html` or `figma`) are configured. */
export const mockupsConfigured = (mockups: MockupsConfig | null): mockups is MockupsConfig => mockups !== null;

function parseCodeGraph(raw: unknown): CodeGraphKind | null {
  if (raw === undefined || raw === null) return null;
  const value = asString(raw);
  const kind = CODE_GRAPH_KINDS.find((candidate) => candidate === value);
  if (!kind) {
    throw new CliError(
      `\`codeGraph\` in ${CONFIG_FILE} must be one of ${CODE_GRAPH_KINDS.join(', ')}${value ? ` (got "${value}")` : ''}.`,
    );
  }
  return kind;
}

function parseMockups(raw: unknown): MockupsConfig | null {
  if (raw === undefined || raw === null) return null;
  const dict = asDict(raw);
  if (!dict) {
    throw new CliError(
      `\`mockups\` in ${CONFIG_FILE} must be a YAML mapping with \`kind: html\` or \`kind: figma\`.`,
    );
  }
  const rawKind = asString(dict.kind);
  const kind = MOCKUP_KINDS.find((candidate) => candidate === rawKind);
  if (!kind) {
    throw new CliError(
      `\`mockups.kind\` in ${CONFIG_FILE} must be one of ${MOCKUP_KINDS.join(', ')}${rawKind ? ` (got "${rawKind}")` : ''}.`,
    );
  }
  const paths = asStringList(dict.paths);
  const single = asString(dict.path);
  const all = single ? [...paths, single] : paths;
  const url = asString(dict.url);
  const check = asString(dict.check);
  return {
    kind,
    paths: all,
    ...(url ? { url } : {}),
    ...(check ? { check } : {}),
  };
}

export function parseConfig(text: string): Config {
  const raw = asDict(parseYaml(text));
  if (!raw) throw new CliError(`${CONFIG_FILE} must contain a YAML mapping.`);
  const git = asDict(raw.git) ?? {};
  const gitConfig: GitConfig = {
    remote: asString(git.remote) ?? DEFAULT_CONFIG.git.remote,
    defaultBranch: asString(git.defaultBranch) ?? DEFAULT_CONFIG.git.defaultBranch,
    branchPrefix: asString(git.branchPrefix) ?? DEFAULT_CONFIG.git.branchPrefix,
  };
  return {
    version: typeof raw.version === 'number' ? raw.version : CONFIG_VERSION,
    project: asString(raw.project) ?? DEFAULT_CONFIG.project,
    targets: asStringList(raw.targets).length ? asStringList(raw.targets) : DEFAULT_CONFIG.targets,
    plans: asString(raw.plans) ?? DEFAULT_CONFIG.plans,
    backlog: raw.backlog === null ? null : (asString(raw.backlog) ?? DEFAULT_CONFIG.backlog),
    lanes: asStringList(raw.lanes),
    sources: parseSources(raw.sources),
    checks: parseChecks(raw.checks),
    git: gitConfig,
    repositories: parseRepositories(raw.repositories, gitConfig),
    packs: asStringList(raw.packs),
    packOptions: parsePackOptions(raw.packOptions),
    team: parseTeam(raw.team),
    mockups: parseMockups(raw.mockups),
    codeGraph: parseCodeGraph(raw.codeGraph),
    models: parseModels(raw.models),
    run: parseRun(raw.run),
    upkeep: parseChecks(raw.upkeep),
  };
}

const serializeCheck = (check: CheckConfig): Dict => ({
  name: check.name,
  run: check.run,
  ...(check.focus ? { focus: check.focus } : {}),
  ...(check.ci ? { ci: check.ci } : {}),
  ...(check.when ? { when: check.when } : {}),
});

export function serializeConfig(config: Config): string {
  const body: Dict = {
    version: config.version,
    project: config.project,
    targets: config.targets,
    plans: config.plans,
  };
  if (config.backlog) body.backlog = config.backlog;
  if (config.lanes.length) body.lanes = config.lanes;
  body.sources = Object.fromEntries(
    Object.entries(config.sources).map(([key, source]) => [
      key,
      {
        label: source.label,
        paths: source.paths,
        ...(source.use ? { use: source.use } : {}),
        ...(source.owned ? { owned: true } : {}),
        ...(source.required ? { required: true } : {}),
      },
    ]),
  );
  body.checks = config.checks.map(serializeCheck);
  body.git = config.git;
  const repositories = Object.values(config.repositories);
  if (repositories.length) {
    body.repositories = Object.fromEntries(
      repositories.map((repository) => [
        repository.name,
        {
          path: repository.path,
          ...(repository.remote !== config.git.remote ? { remote: repository.remote } : {}),
          defaultBranch: repository.defaultBranch,
          checks: repository.checks.map(serializeCheck),
          ...(repository.packs.length ? { packs: repository.packs } : {}),
          ...(Object.keys(repository.packOptions).length ? { packOptions: repository.packOptions } : {}),
        },
      ]),
    );
  }
  if (config.packs.length) body.packs = config.packs;
  if (Object.keys(config.packOptions).length) body.packOptions = config.packOptions;
  if (teamConfigured(config.team)) {
    const { domainExpert, userAdvocate } = config.team;
    body.team = {
      ...(domainExpert.field !== null || domainExpert.evidence.length
        ? {
            domainExpert: {
              ...(domainExpert.field !== null ? { field: domainExpert.field } : {}),
              ...(domainExpert.evidence.length ? { evidence: domainExpert.evidence } : {}),
            },
          }
        : {}),
      ...(userAdvocate.users.length ? { userAdvocate: { users: userAdvocate.users } } : {}),
    };
  }

  if (config.mockups) {
    body.mockups = {
      kind: config.mockups.kind,
      ...(config.mockups.paths.length ? { paths: config.mockups.paths } : {}),
      ...(config.mockups.url ? { url: config.mockups.url } : {}),
      ...(config.mockups.check ? { check: config.mockups.check } : {}),
    };
  }

  if (config.codeGraph) {
    body.codeGraph = config.codeGraph;
  }

  if (modelsConfigured(config.models)) {
    const serializedTargets: Dict = {};
    for (const [targetId, roles] of Object.entries(config.models.targets)) {
      if (!roleModelsConfigured(roles)) continue;
      serializedTargets[targetId] = {
        ...(roles.reader !== null ? { reader: roles.reader } : {}),
        ...(roles.checker !== null ? { checker: roles.checker } : {}),
        ...(roles.judge !== null ? { judge: roles.judge } : {}),
      };
    }
    body.models = {
      ...(config.models.reader !== null ? { reader: config.models.reader } : {}),
      ...(config.models.checker !== null ? { checker: config.models.checker } : {}),
      ...(config.models.judge !== null ? { judge: config.models.judge } : {}),
      ...serializedTargets,
    };
  }

  const run = config.run;
  const runCommands = {
    ...(run.commands?.maker ? { maker: run.commands.maker } : {}),
    ...(run.commands?.checker ? { checker: run.commands.checker } : {}),
  };
  const approve = {
    ...(run.approvePlan !== DEFAULT_CONFIG.run.approvePlan ? { plan: run.approvePlan } : {}),
    ...(run.approvePullRequest !== DEFAULT_CONFIG.run.approvePullRequest ? { pullRequest: run.approvePullRequest } : {}),
    ...(run.approveReplies !== DEFAULT_CONFIG.run.approveReplies ? { replies: run.approveReplies } : {}),
    ...(run.approveMerge !== DEFAULT_CONFIG.run.approveMerge ? { merge: run.approveMerge } : {}),
  };
  if (
    run.command !== null ||
    Object.keys(runCommands).length > 0 ||
    Object.keys(approve).length > 0 ||
    run.mergeMethod !== null ||
    run.maxRounds !== DEFAULT_CONFIG.run.maxRounds ||
    run.ciPollSeconds !== DEFAULT_CONFIG.run.ciPollSeconds ||
    run.ciTimeoutSeconds !== DEFAULT_CONFIG.run.ciTimeoutSeconds
  ) {
    body.run = {
      ...(run.command !== null ? { command: run.command } : {}),
      ...(Object.keys(runCommands).length > 0 ? { commands: runCommands } : {}),
      ...(Object.keys(approve).length > 0 ? { approve } : {}),
      ...(run.mergeMethod !== null ? { mergeMethod: run.mergeMethod } : {}),
      ...(run.maxRounds !== DEFAULT_CONFIG.run.maxRounds ? { maxRounds: run.maxRounds } : {}),
      ...(run.ciPollSeconds !== DEFAULT_CONFIG.run.ciPollSeconds ? { ciPollSeconds: run.ciPollSeconds } : {}),
      ...(run.ciTimeoutSeconds !== DEFAULT_CONFIG.run.ciTimeoutSeconds ? { ciTimeoutSeconds: run.ciTimeoutSeconds } : {}),
    };
  }

  if (config.upkeep.length > 0) body.upkeep = config.upkeep.map(serializeCheck);

  return [
    '# collab-swarm — how humans and agents deliver features in this repository.',
    '# Regenerate the agent files after editing: npx collab-swarm sync',
    '',
    toYaml(body).trimEnd(),
    '',
  ].join('\n');
}

/** Nearest ancestor directory holding a config file, starting at `from`. */
export function findRoot(from = process.cwd()): string | null {
  let dir = resolve(from);
  for (;;) {
    if (exists(join(dir, CONFIG_FILE))) return dir;
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

export function loadConfig(from = process.cwd()): LoadedConfig {
  const root = findRoot(from);
  if (!root) {
    throw new CliError(
      `No ${CONFIG_FILE} found in this directory or any parent.`,
      1,
      'Run `npx collab-swarm init` in the repository root.',
    );
  }
  const file = join(root, CONFIG_FILE);
  const config = parseConfig(readText(file));
  if (config.version > CONFIG_VERSION) {
    throw new CliError(
      `${CONFIG_FILE} declares version ${config.version}, but this collab-swarm understands ${CONFIG_VERSION}.`,
      1,
      'Upgrade the CLI: npm install -D collab-swarm@latest',
    );
  }
  return { config, root, file };
}

export const inRoot = (root: string, path: string) => (isAbsolute(path) ? path : join(root, path));
