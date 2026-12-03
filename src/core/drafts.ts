import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { exists, readTextOrNull } from '../util/fs.js';
import { headerValue } from './handover.js';

/**
 * Competing drafts: a shape that two or three agents drew alone, and that a
 * judge compares before the user chooses.
 *
 * One comparison is one folder. The skill deletes the folder when the chosen
 * shape is written, so a folder that is still here is a comparison somebody
 * started: either it goes on, or it was forgotten. The program reads only the
 * brief's title, the number of drafts and the comparison's header table.
 */
export const DRAFTS_DIR = '.collab-swarm/drafts';

export interface DraftComparison {
  /** The folder's name inside the drafts directory. */
  name: string;
  /** The brief's first heading, without its `Brief:` prefix; null when there is no brief yet. */
  question: string | null;
  /** How many `draft-<letter>.md` files the folder holds. */
  drafts: number;
  /** False while the comparison's `Chosen` value still says `Not yet`, or is missing. */
  chosen: boolean;
}

const decided = (value: string | null) => value !== null && !/^`?not yet`?/i.test(value);

export function draftComparisons(root: string): DraftComparison[] {
  const dir = join(root, DRAFTS_DIR);
  if (!exists(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
    .map((name) => {
      const folder = join(dir, name);
      const brief = readTextOrNull(join(folder, 'brief.md'));
      const comparison = readTextOrNull(join(folder, 'comparison.md')) ?? '';
      const heading = brief?.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? null;
      return {
        name,
        question: heading === null ? null : heading.replace(/^Brief:\s*/i, ''),
        drafts: readdirSync(folder).filter((file) => /^draft-[a-z]\.md$/.test(file)).length,
        chosen: decided(headerValue(comparison, 'Chosen')),
      };
    });
}
