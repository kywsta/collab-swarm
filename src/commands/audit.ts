import { relative, resolve } from 'node:path';
import { flagBool, type Args } from '../cli.js';
import { loadConfig } from '../config.js';
import { AUDIT_CHECKS, auditDocuments, type AuditFinding, type AuditReport } from '../core/audit.js';
import { fail, heading, ok, out, style, warn } from '../util/log.js';

const plural = (count: number, word: string) => `${count} ${count === 1 ? word : `${word}s`}`;

/** Findings about the named documents only; every document is still read, because a link or a citation crosses files. */
function within(report: AuditReport, root: string, targets: string[]): AuditFinding[] {
  if (targets.length === 0) return report.findings;
  const wanted = targets.map((target) => relative(root, resolve(process.cwd(), target)).split('\\').join('/'));
  return report.findings.filter((finding) =>
    wanted.some((path) => finding.path === path || finding.path.startsWith(`${path.replace(/\/+$/, '')}/`)),
  );
}

export function renderAudit(report: AuditReport, findings: AuditFinding[]): string {
  const lines: string[] = [];
  for (const check of AUDIT_CHECKS) {
    const group = findings.filter((finding) => finding.check === check.id);
    if (group.length === 0) continue;
    lines.push('', style.bold(`${check.title} (${group.length})`));
    for (const finding of group) {
      const mark = finding.severity === 'error' ? style.red('·') : style.yellow('·');
      const place = finding.line === null ? finding.path : `${finding.path}:${finding.line}`;
      lines.push(`  ${mark} ${style.bold(place)} ${finding.message}`);
    }
  }
  return lines.join('\n');
}

export async function run(args: Args): Promise<number> {
  const { config, root } = loadConfig();
  const report = auditDocuments(root, config);
  const findings = within(report, root, args.positional);
  const errors = findings.filter((finding) => finding.severity === 'error');
  const warnings = findings.filter((finding) => finding.severity === 'warning');

  if (flagBool(args, 'json')) {
    out(JSON.stringify({ ok: errors.length === 0, documents: report.documents, identifiers: report.identifiers, findings }, null, 2));
    return errors.length === 0 ? 0 : 1;
  }

  if (report.documents.length === 0) {
    warn('No documents to audit: `sources:` in collab-swarm.yml names no Markdown file that exists.');
    return 0;
  }

  heading(`Audited ${plural(report.documents.length, 'document')} · ${plural(report.identifiers, 'identifier')} defined`);
  if (findings.length > 0) out(renderAudit(report, findings));
  out();

  if (errors.length > 0) {
    fail(
      `${plural(errors.length, 'problem')} to repair` +
        (warnings.length > 0 ? `, ${warnings.length} more to look at` : ''),
    );
    return 1;
  }
  if (warnings.length > 0) {
    ok(`Nothing broken · ${plural(warnings.length, 'point')} to look at`);
    return 0;
  }
  ok('Links, identifiers and decisions are consistent');
  return 0;
}
