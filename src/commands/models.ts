/**
 * Configures semantic sub-agent model routing (`models:`) per tool and optional
 * per-role delivery-loop commands (`run.commands:`) in `collab-swarm.yml`,
 * then syncs agent files immediately.
 */

import { VERSION, flagBool, flagString, type Args } from '../cli.js';
import {
  CONFIG_FILE,
  loadConfig,
  modelsConfigured,
  modelsForTarget,
  roleModelsConfigured,
  serializeConfig,
  type ModelsConfig,
  type RoleModelsConfig,
  type RunCommandsConfig,
} from '../config.js';
import { applySync, planSync } from '../sync.js';
import { targetIds } from '../targets/index.js';
import { writeText } from '../util/fs.js';
import { CliError, heading, info, ok, out, style } from '../util/log.js';
import { input, interactive, select } from '../util/prompt.js';

export interface ModelPreset {
  label: string;
  hint: string;
  models: RoleModelsConfig;
}

const EMPTY_ROLE_MODELS: RoleModelsConfig = { reader: null, checker: null, judge: null };

export const TOOL_MODEL_PRESETS: Record<string, Record<string, ModelPreset>> = {
  claude: {
    balanced: {
      label: 'Balanced token saver',
      hint: 'reader=haiku, checker=sonnet, judge=opus',
      models: { reader: 'haiku', checker: 'sonnet', judge: 'opus' },
    },
    frugal: {
      label: 'Maximum savings',
      hint: 'reader=haiku, checker=haiku, judge=sonnet',
      models: { reader: 'haiku', checker: 'haiku', judge: 'sonnet' },
    },
    inherit: {
      label: 'Inherit session model',
      hint: 'no model overrides',
      models: { ...EMPTY_ROLE_MODELS },
    },
  },
  antigravity: {
    balanced: {
      label: 'Balanced Antigravity tiers',
      hint: 'reader=flash_lite, checker=flash, judge=pro',
      models: { reader: 'flash_lite', checker: 'flash', judge: 'pro' },
    },
    frugal: {
      label: 'Maximum savings Antigravity tiers',
      hint: 'reader=flash_lite, checker=flash_lite, judge=flash',
      models: { reader: 'flash_lite', checker: 'flash_lite', judge: 'flash' },
    },
    inherit: {
      label: 'Inherit session model',
      hint: 'no model overrides',
      models: { ...EMPTY_ROLE_MODELS },
    },
  },
  cursor: {
    balanced: {
      label: 'Balanced Cursor tiers',
      hint: 'reader=fast, checker=auto, judge=(inherit)',
      models: { reader: 'fast', checker: 'auto', judge: null },
    },
    frugal: {
      label: 'Maximum savings Cursor tiers',
      hint: 'reader=fast, checker=fast, judge=auto',
      models: { reader: 'fast', checker: 'fast', judge: 'auto' },
    },
    inherit: {
      label: 'Inherit session model',
      hint: 'no model overrides',
      models: { ...EMPTY_ROLE_MODELS },
    },
  },
  codex: {
    balanced: {
      label: 'Balanced Codex models',
      hint: 'reader=gpt-5.4-mini, checker=gpt-5.4-mini, judge=gpt-5.4',
      models: { reader: 'gpt-5.4-mini', checker: 'gpt-5.4-mini', judge: 'gpt-5.4' },
    },
    frugal: {
      label: 'Maximum savings Codex models',
      hint: 'reader=gpt-5.4-mini, checker=gpt-5.4-mini, judge=gpt-5.4-mini',
      models: { reader: 'gpt-5.4-mini', checker: 'gpt-5.4-mini', judge: 'gpt-5.4-mini' },
    },
    inherit: {
      label: 'Inherit session model',
      hint: 'no model overrides',
      models: { ...EMPTY_ROLE_MODELS },
    },
  },
  opencode: {
    balanced: {
      label: 'Inherit session model (provider-specific)',
      hint: 'set provider/model per role via --target opencode',
      models: { ...EMPTY_ROLE_MODELS },
    },
    frugal: {
      label: 'Inherit session model (provider-specific)',
      hint: 'set provider/model per role via --target opencode',
      models: { ...EMPTY_ROLE_MODELS },
    },
    inherit: {
      label: 'Inherit session model',
      hint: 'no model overrides',
      models: { ...EMPTY_ROLE_MODELS },
    },
  },
};

/** Backwards-compatible alias for Claude Code presets. */
export const MODEL_PRESETS = TOOL_MODEL_PRESETS.claude!;

/** Targets that emit tool-specific sub-agent files or routing hooks. */
export const MODEL_ROUTING_TARGETS = ['claude', 'antigravity', 'cursor', 'codex', 'opencode'] as const;

const CLEAR_WORDS = new Set(['none', 'clear', 'inherit', 'default', '']);
const VALID_ROLES = ['reader', 'checker', 'judge'] as const;
type ModelRole = (typeof VALID_ROLES)[number];

const normaliseOptionalValue = (value: string): string | null => {
  const trimmed = value.trim();
  return CLEAR_WORDS.has(trimmed.toLowerCase()) ? null : trimmed;
};

/**
 * Reads a string flag and rejects bare flags passed without a value so
 * typos never turn into silent no-ops.
 */
function requireFlagValue(args: Args, name: string): string | null {
  if (!args.flags.has(name)) return null;
  const value = flagString(args, name);
  if (value === null) {
    throw new CliError(`Missing value for \`--${name}\`.`, 64, `Pass a value after \`--${name}\`, or "none" to clear it.`);
  }
  return value;
}

/**
 * Parses either a named preset (`balanced`, `frugal`, `inherit`, `clear`)
 * for the given tool target, or comma-separated `role=model` pairs
 * (`reader=gemini-4-hydrogen,checker=gemini-4-neon`).
 */
export function parseModelSpec(
  spec: string,
  base: RoleModelsConfig = { ...EMPTY_ROLE_MODELS },
  targetId = 'claude',
): RoleModelsConfig {
  const trimmed = spec.trim();
  const lowered = trimmed.toLowerCase();
  if (lowered === 'clear' || lowered === 'none' || lowered === 'inherit') {
    return { ...EMPTY_ROLE_MODELS };
  }
  const presets = TOOL_MODEL_PRESETS[targetId];
  const preset = presets?.[lowered];
  if (preset) return { ...preset.models };

  if (!trimmed.includes('=')) {
    const known = presets ? Object.keys(presets).join(', ') : 'inherit';
    throw new CliError(
      `Unknown model preset "${trimmed}"${presets ? '' : ` for target "${targetId}"`}.`,
      64,
      presets
        ? `Use a preset (${known}) or role=model pairs (for example: ${presets.balanced!.hint.replace(/, /g, ',')}).`
        : `Pass role=model pairs for "${targetId}" (for example: reader=<model>,checker=<model>,judge=<model>).`,
    );
  }

  const next: RoleModelsConfig = { ...base };
  for (const part of trimmed.split(',')) {
    const piece = part.trim();
    if (!piece) continue;
    const eq = piece.indexOf('=');
    if (eq <= 0) {
      throw new CliError(
        `Invalid model entry "${piece}".`,
        64,
        'Expected role=model (for example: reader=flash_lite,checker=flash,judge=pro).',
      );
    }
    const role = piece.slice(0, eq).trim().toLowerCase() as ModelRole;
    const value = piece.slice(eq + 1).trim();
    if (!VALID_ROLES.includes(role)) {
      throw new CliError(`Unknown model role "${role}".`, 64, `Known roles: ${VALID_ROLES.join(', ')}.`);
    }
    next[role] = normaliseOptionalValue(value);
  }
  return next;
}

/** Resolves the targets that receive model routing when `--models <spec>` is passed without `--target`. */
export function modelTargetsFor(configuredTargets: string[]): string[] {
  const routed = configuredTargets.filter((id) =>
    (MODEL_ROUTING_TARGETS as readonly string[]).includes(id),
  );
  return routed.length > 0 ? routed : configuredTargets.slice(0, 1);
}

/** Applies a `--models` specification across all model-capable targets (used by `init` and `models`). */
export function applyModelSpecToTargets(
  current: ModelsConfig,
  spec: string,
  configuredTargets: string[],
): ModelsConfig {
  const next: ModelsConfig = {
    reader: null,
    checker: null,
    judge: null,
    targets: { ...current.targets },
  };
  const targets = modelTargetsFor(configuredTargets);
  for (const targetId of targets) {
    const resolved = parseModelSpec(spec, modelsForTarget(current, targetId), targetId);
    if (roleModelsConfigured(resolved)) next.targets[targetId] = resolved;
    else delete next.targets[targetId];
  }
  return next;
}

export async function askModelsForTarget(
  targetId: string,
  current: RoleModelsConfig,
  defaultPreset: 'balanced' | 'inherit' = 'balanced',
): Promise<RoleModelsConfig> {
  const presets = TOOL_MODEL_PRESETS[targetId];
  if (presets) {
    const choice = await select(
      `Sub-agent model routing for ${targetId} (saves tokens on routine reading and checking)`,
      [
        { value: 'balanced', label: presets.balanced!.label, hint: presets.balanced!.hint },
        { value: 'frugal', label: presets.frugal!.label, hint: presets.frugal!.hint },
        { value: 'inherit', label: presets.inherit!.label, hint: presets.inherit!.hint },
        { value: 'custom', label: 'Custom', hint: 'enter a model name per role (or "none" to inherit)' },
      ],
      defaultPreset,
    );
    if (choice !== 'custom') return { ...presets[choice]!.models };
  }

  const defaults = presets?.balanced?.models ?? EMPTY_ROLE_MODELS;
  const reader = normaliseOptionalValue(
    await input(`${targetId} reader model (source-reader)`, current.reader ?? defaults.reader ?? 'none'),
  );
  const checker = normaliseOptionalValue(
    await input(`${targetId} checker model (document review team, mockup checker)`, current.checker ?? defaults.checker ?? 'none'),
  );
  const judge = normaliseOptionalValue(
    await input(`${targetId} judge model (competing drafts, implementation auditor)`, current.judge ?? defaults.judge ?? 'none'),
  );
  return { reader, checker, judge };
}

export async function askModels(
  current: ModelsConfig,
  configuredTargets: string[],
  defaultPreset: 'balanced' | 'inherit' = 'balanced',
): Promise<ModelsConfig> {
  const next: ModelsConfig = {
    reader: null,
    checker: null,
    judge: null,
    targets: { ...current.targets },
  };
  for (const targetId of modelTargetsFor(configuredTargets)) {
    const chosen = await askModelsForTarget(targetId, modelsForTarget(current, targetId), defaultPreset);
    if (roleModelsConfigured(chosen)) next.targets[targetId] = chosen;
    else delete next.targets[targetId];
  }
  return next;
}

function formatRoleLines(roles: RoleModelsConfig, indent = '  '): string[] {
  return [
    `${indent}reader:  ${roles.reader ?? style.dim('(inherit)')}`,
    `${indent}checker: ${roles.checker ?? style.dim('(inherit)')}`,
    `${indent}judge:   ${roles.judge ?? style.dim('(inherit)')}`,
  ];
}

function printSummary(models: ModelsConfig, runCommands: RunCommandsConfig | undefined): void {
  heading('Model routing');
  if (modelsConfigured(models)) {
    if (roleModelsConfigured(models)) {
      out('  default:');
      for (const line of formatRoleLines(models, '    ')) out(line);
    }
    for (const [targetId, roles] of Object.entries(models.targets)) {
      if (!roleModelsConfigured(roles)) continue;
      out(`  ${targetId}:`);
      for (const line of formatRoleLines(roles, '    ')) out(line);
    }
  } else {
    info('No sub-agent model overrides configured (all sub-agents inherit the session model).');
  }
  if (runCommands?.maker || runCommands?.checker) {
    out('');
    out(`  run.commands.maker:   ${runCommands.maker ?? style.dim('(uses run.command)')}`);
    out(`  run.commands.checker: ${runCommands.checker ?? style.dim('(uses run.command)')}`);
  }
}

export async function run(args: Args): Promise<number> {
  const { config, root, file } = loadConfig();
  const targetFlag = requireFlagValue(args, 'target');
  const presetFlag = requireFlagValue(args, 'preset') ?? args.positional[0] ?? null;
  const readerFlag = requireFlagValue(args, 'reader');
  const checkerFlag = requireFlagValue(args, 'checker');
  const judgeFlag = requireFlagValue(args, 'judge');
  const makerCommandFlag = requireFlagValue(args, 'maker-command');
  const checkerCommandFlag = requireFlagValue(args, 'checker-command');
  const clearFlag = flagBool(args, 'clear');
  const showFlag = flagBool(args, 'show');
  const jsonFlag = flagBool(args, 'json');
  const noSync = flagBool(args, 'no-sync');

  if (targetFlag !== null && !targetIds().includes(targetFlag)) {
    throw new CliError(
      `Unknown target "${targetFlag}".`,
      64,
      `Known targets: ${targetIds().join(', ')}.`,
    );
  }

  const hasRoleMutation =
    presetFlag !== null || readerFlag !== null || checkerFlag !== null || judgeFlag !== null;
  const hasMutation =
    clearFlag || hasRoleMutation || makerCommandFlag !== null || checkerCommandFlag !== null;

  if (showFlag && hasMutation) {
    throw new CliError(
      '`--show` cannot be combined with model-updating flags.',
      64,
      'Run `--show` alone to inspect routing, or omit `--show` to apply changes.',
    );
  }

  if (showFlag || (!hasMutation && (jsonFlag || !interactive()))) {
    if (jsonFlag) {
      out(JSON.stringify({ models: config.models, runCommands: config.run.commands ?? null }, null, 2));
      return 0;
    }
    printSummary(config.models, config.run.commands);
    out('');
    out(`  ${style.dim('Set a preset: npx collab-swarm models --preset balanced')}`);
    out(`  ${style.dim('Set one tool: npx collab-swarm models --target antigravity --preset balanced')}`);
    return 0;
  }

  let nextModels: ModelsConfig = {
    reader: config.models.reader,
    checker: config.models.checker,
    judge: config.models.judge,
    targets: Object.fromEntries(
      Object.entries(config.models.targets).map(([key, value]) => [key, { ...value }]),
    ),
  };
  let nextRunCommands: RunCommandsConfig | undefined = config.run.commands
    ? { ...config.run.commands }
    : undefined;

  if (!hasMutation) {
    if (targetFlag !== null) {
      const chosen = await askModelsForTarget(targetFlag, modelsForTarget(nextModels, targetFlag), 'balanced');
      if (roleModelsConfigured(chosen)) nextModels.targets[targetFlag] = chosen;
      else delete nextModels.targets[targetFlag];
    } else {
      nextModels = await askModels(nextModels, config.targets, 'balanced');
    }
  } else {
    if (clearFlag) {
      if (targetFlag !== null) {
        delete nextModels.targets[targetFlag];
      } else {
        nextModels = { reader: null, checker: null, judge: null, targets: {} };
        nextRunCommands = undefined;
      }
    }

    if (hasRoleMutation) {
      const hasExplicitRoleFlags = readerFlag !== null || checkerFlag !== null || judgeFlag !== null;
      const explicitPairsPreset = presetFlag !== null && presetFlag.includes('=');

      if (targetFlag !== null) {
        let updated = modelsForTarget(nextModels, targetFlag);
        if (presetFlag !== null) updated = parseModelSpec(presetFlag, updated, targetFlag);
        if (readerFlag !== null) updated.reader = normaliseOptionalValue(readerFlag);
        if (checkerFlag !== null) updated.checker = normaliseOptionalValue(checkerFlag);
        if (judgeFlag !== null) updated.judge = normaliseOptionalValue(judgeFlag);
        if (roleModelsConfigured(updated)) nextModels.targets[targetFlag] = updated;
        else delete nextModels.targets[targetFlag];
      } else {
        const targets = modelTargetsFor(config.targets);
        if ((hasExplicitRoleFlags || explicitPairsPreset) && targets.length > 1) {
          throw new CliError(
            `Multiple tools are configured (${targets.join(', ')}); pass \`--target <tool>\` when setting explicit model names.`,
            64,
            `Example: npx collab-swarm models --target ${targets[0]} --reader <model>`,
          );
        }
        // Clear stale top-level flat defaults when updating per-target routing.
        nextModels.reader = null;
        nextModels.checker = null;
        nextModels.judge = null;
        for (const targetId of targets) {
          let updated = modelsForTarget(config.models, targetId);
          if (clearFlag) updated = { ...EMPTY_ROLE_MODELS };
          if (presetFlag !== null) updated = parseModelSpec(presetFlag, updated, targetId);
          if (readerFlag !== null) updated.reader = normaliseOptionalValue(readerFlag);
          if (checkerFlag !== null) updated.checker = normaliseOptionalValue(checkerFlag);
          if (judgeFlag !== null) updated.judge = normaliseOptionalValue(judgeFlag);
          if (roleModelsConfigured(updated)) nextModels.targets[targetId] = updated;
          else delete nextModels.targets[targetId];
        }
      }
    }

    if (makerCommandFlag !== null || checkerCommandFlag !== null) {
      const maker = makerCommandFlag !== null ? normaliseOptionalValue(makerCommandFlag) : (nextRunCommands?.maker ?? null);
      const checker = checkerCommandFlag !== null ? normaliseOptionalValue(checkerCommandFlag) : (nextRunCommands?.checker ?? null);
      nextRunCommands = maker !== null || checker !== null ? { maker, checker } : undefined;
    }
  }

  config.models = nextModels;
  if (nextRunCommands) config.run.commands = nextRunCommands;
  else delete config.run.commands;

  writeText(file, serializeConfig(config));

  const synced = noSync ? 0 : applySync(root, planSync(root, config, VERSION), config, VERSION).written.length;

  if (jsonFlag) {
    out(JSON.stringify({ models: config.models, runCommands: config.run.commands ?? null, synced }, null, 2));
    return 0;
  }

  ok(`Updated ${CONFIG_FILE}`);
  printSummary(config.models, config.run.commands);
  if (!noSync) ok(`Synced agent files (${synced} written)`);
  return 0;
}
