import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { exists, readTextOrNull } from '../util/fs.js';

/**
 * Handover notes: work that passed from one agent to the next and is not
 * written yet.
 *
 * A note lives only while its work is open. The skill that writes the document
 * deletes it, so a note that is still here is work somebody started: either it
 * goes on, or the note was forgotten. The program reads only the title and the
 * header table; everything else in a note is for agents.
 */
export const HANDOVER_DIR = '.collab-swarm/handover';

export interface HandoverNote {
  /** File name inside the handover directory. */
  file: string;
  /** The first heading, without its `Handover:` prefix. */
  title: string;
  /** The header table's `Work` value, when the note has one. */
  work: string | null;
  /** False while the header table's `Agreed` value still says `Not yet`, or is missing. */
  agreed: boolean;
}

/** The value of one row of a note's header table, or null when the row is missing or empty. */
export const headerValue = (text: string, item: string): string | null => {
  const row = text.match(new RegExp(`^\\|\\s*${item}\\s*\\|(.*)\\|\\s*$`, 'm'));
  const value = row?.[1]?.trim() ?? '';
  return value === '' ? null : value;
};

export function handoverNotes(root: string): HandoverNote[] {
  const dir = join(root, HANDOVER_DIR);
  if (!exists(dir)) return [];
  return readdirSync(dir)
    .filter((file) => file.endsWith('.md'))
    .sort()
    .map((file) => {
      const text = readTextOrNull(join(dir, file)) ?? '';
      const heading = text.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? file.replace(/\.md$/, '');
      const agreed = headerValue(text, 'Agreed');
      return {
        file,
        title: heading.replace(/^Handover:\s*/i, ''),
        work: headerValue(text, 'Work'),
        agreed: agreed !== null && !/^`?not yet`?/i.test(agreed),
      };
    });
}
