/**
 * Configures semantic sub-agent model routing (`models:`) and optional
 * per-role delivery-loop commands (`run.commands:`) in `collab-swarm.yml`,
 * then syncs agent files immediately.
 */

import { VERSION, flagBool, flagString, type Args } from '../cli.js';
import {
  CONFIG_FILE,
  loadConfig,
  modelsConfigured,
  serializeConfig,
  type ModelsConfig,
  type RunCommandsConfig,
} from '../config.js';
import { applySync, planSync } from '../sync.js';
import { writeText } from '../util/fs.js';
import { CliError, heading, info, ok, out, style } from '../util/log.js';
import { input, interactive, select } from '../util/prompt.js';

export const MODEL_PRESETS: Record<string, { label: string; hint: string; models: ModelsConfig }> = {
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
    models: { reader: null, checker: null, judge: null },
  },
};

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
 * or comma-separated `role=model` pairs (`reader=haiku,checker=sonnet`).
 */
export function parseModelSpec(spec: string, base: ModelsConfig = { reader: null, checker: null, judge: null }): ModelsConfig {
  const trimmed = spec.trim();
  const lowered = trimmed.toLowerCase();
  if (lowered === 'clear' || lowered === 'none' || lowered === 'inherit') {
    return { reader: null, checker: null, judge: null };
  }
  const preset = MODEL_PRESETS[lowered];
  if (preset) return { ...preset.models };

  if (!trimmed.includes('=')) {
    throw new CliError(
      `Unknown model preset "${trimmed}".`,
      64,
      `Use a preset (${Object.keys(MODEL_PRESETS).join(', ')}) or role=model pairs (for example: reader=haiku,checker=sonnet,judge=opus).`,
    );
  }

  const next: ModelsConfig = { ...base };
  for (const part of trimmed.split(',')) {
    const piece = part.trim();
    if (!piece) continue;
    const eq = piece.indexOf('=');
    if (eq <= 0) {
      throw new CliError(
        `Invalid model entry "${piece}".`,
        64,
        'Expected role=model (for example: reader=haiku,checker=sonnet,judge=opus).',
      );
    }
    const role = piece.slice(0, eq).trim().toLowerCase() as ModelRole;
    const value = piece.slice(eq + 1).trim();
    if (!VALID_ROLES.includes(role)) {
      throw new CliError(
        `Unknown model role "${role}".`,
        64,
        `Known roles: ${VALID_ROLES.join(', ')}.`,
      );
    }
    next[role] = normaliseOptionalValue(value);
  }
  return next;
}

export async function askModels(current: ModelsConfig, defaultPreset: 'balanced' | 'inherit' = 'balanced'): Promise<ModelsConfig> {
  const choice = await select(
    'Sub-agent model routing (saves tokens on routine reading and checking)',
    [
      { value: 'balanced', label: MODEL_PRESETS.balanced!.label, hint: MODEL_PRESETS.balanced!.hint },
      { value: 'frugal', label: MODEL_PRESETS.frugal!.label, hint: MODEL_PRESETS.frugal!.hint },
      { value: 'inherit', label: MODEL_PRESETS.inherit!.label, hint: MODEL_PRESETS.inherit!.hint },
      { value: 'custom', label: 'Custom', hint: 'enter a model name per role (or "none" to inherit)' },
    ],
    defaultPreset,
  );

  if (choice !== 'custom') return { ...MODEL_PRESETS[choice]!.models };

  const reader = normaliseOptionalValue(await input('Reader model (source-reader)', current.reader ?? 'haiku'));
  const checker = normaliseOptionalValue(await input('Checker model (document review team)', current.checker ?? 'sonnet'));
  const judge = normaliseOptionalValue(await input('Judge model (competing drafts)', current.judge ?? 'opus'));
  return { reader, checker, judge };
}

function printSummary(models: ModelsConfig, runCommands: RunCommandsConfig | undefined): void {
  heading('Model routing');
  if (modelsConfigured(models)) {
    out(`  reader:  ${models.reader ?? style.dim('(inherit)')}`);
    out(`  checker: ${models.checker ?? style.dim('(inherit)')}`);
    out(`  judge:   ${models.judge ?? style.dim('(inherit)')}`);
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

  const hasMutation =
    clearFlag ||
    presetFlag !== null ||
    readerFlag !== null ||
    checkerFlag !== null ||
    judgeFlag !== null ||
    makerCommandFlag !== null ||
    checkerCommandFlag !== null;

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
    return 0;
  }

  let nextModels: ModelsConfig = { ...config.models };
  let nextRunCommands: RunCommandsConfig | undefined = config.run.commands
    ? { ...config.run.commands }
    : undefined;

  if (!hasMutation) {
    nextModels = await askModels(config.models, 'balanced');
  } else {
    if (clearFlag) {
      nextModels = { reader: null, checker: null, judge: null };
      nextRunCommands = undefined;
    }
    if (presetFlag !== null) {
      nextModels = parseModelSpec(presetFlag, nextModels);
    }
    if (readerFlag !== null) nextModels.reader = normaliseOptionalValue(readerFlag);
    if (checkerFlag !== null) nextModels.checker = normaliseOptionalValue(checkerFlag);
    if (judgeFlag !== null) nextModels.judge = normaliseOptionalValue(judgeFlag);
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
