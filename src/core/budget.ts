/**
 * Measures the always-loaded token footprint a repository installs into its
 * coding agents: the largest emitted guide block, model-invoked skill
 * descriptions, and unscoped (always-applied) rule files.
 */

import { join } from 'node:path';
import { readPackFile } from '../packs.js';
import type { SyncPlan } from '../sync.js';
import { readFrontMatter } from '../util/yaml.js';

/** Healthy ceiling for always-loaded context before doctor warns the team. */
export const HEALTHY_TOKEN_BUDGET = 5000;

export interface ContextBudget {
  guidePath: string | null;
  guideCharacters: number;
  guideTokens: number;
  activeSkills: number;
  disabledSkills: number;
  skillDescriptionCharacters: number;
  skillDescriptionTokens: number;
  alwaysOnRules: number;
  alwaysOnRuleCharacters: number;
  alwaysOnRuleTokens: number;
  totalCharacters: number;
  totalTokens: number;
  status: 'ok' | 'heavy';
}

const estimateTokens = (characters: number) => Math.round(characters / 4);

export function measureContextBudget(plan: SyncPlan): ContextBudget {
  // Measure the largest emitted agent guide block so an oversized CLAUDE.md
  // is never hidden behind a smaller AGENTS.md on multi-target setups.
  let guidePath: string | null = null;
  let guideCharacters = 0;
  for (const file of plan.files) {
    if (file.mode !== 'block') continue;
    if (file.content.length >= guideCharacters) {
      guideCharacters = file.content.length;
      guidePath = file.path;
    }
  }

  let activeSkills = 0;
  let disabledSkills = 0;
  let skillDescriptionCharacters = 0;
  for (const skill of plan.packs.skills) {
    const text = readPackFile(skill, join(skill.dir, 'SKILL.md')) ?? '';
    const front = readFrontMatter(text);
    const disabled = front?.data['disable-model-invocation'] === true;
    if (disabled) {
      disabledSkills += 1;
    } else {
      activeSkills += 1;
      skillDescriptionCharacters += skill.description.length;
    }
  }

  let alwaysOnRules = 0;
  let alwaysOnRuleCharacters = 0;
  for (const rule of plan.packs.rules) {
    if (rule.paths.length > 0) continue;
    alwaysOnRules += 1;
    const text = rule.content ?? readPackFile(rule, rule.path) ?? '';
    alwaysOnRuleCharacters += text.length;
  }

  const totalCharacters = guideCharacters + skillDescriptionCharacters + alwaysOnRuleCharacters;
  const guideTokens = estimateTokens(guideCharacters);
  const skillDescriptionTokens = estimateTokens(skillDescriptionCharacters);
  const alwaysOnRuleTokens = estimateTokens(alwaysOnRuleCharacters);
  const totalTokens = estimateTokens(totalCharacters);

  return {
    guidePath,
    guideCharacters,
    guideTokens,
    activeSkills,
    disabledSkills,
    skillDescriptionCharacters,
    skillDescriptionTokens,
    alwaysOnRules,
    alwaysOnRuleCharacters,
    alwaysOnRuleTokens,
    totalCharacters,
    totalTokens,
    status: totalTokens > HEALTHY_TOKEN_BUDGET ? 'heavy' : 'ok',
  };
}
