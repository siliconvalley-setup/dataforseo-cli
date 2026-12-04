// pnpm spec:snapshot: writes spec/snapshot.json from the vendor spec at the newest master SHA
// (docs/spec/modules/catalog.md, Snapshot source). Network script; never run in CI.
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { checkSpec, readOverlay, readSnapshot, SPEC_DIR, type Spec } from '../src/catalog.ts';
import { applyOverlay } from '../src/overlay.ts';
import { newestSpec } from './newest-spec.ts';

const { sha, date, spec } = await newestSpec({ env: process.env, fetch });

const target = join(SPEC_DIR, 'snapshot.json');
const previous = existsSync(target) ? Object.keys(readSnapshot().spec.paths).length : undefined;
const overlaid = structuredClone(spec);
applyOverlay(overlaid, readOverlay());
const problems = checkSpec(overlaid, previous);
if (problems.length > 0) {
  process.stderr.write(
    `spec ${sha.slice(0, 7)} fails the structural check:\n${problems.join('\n')}\n`,
  );
  process.exit(1);
}
const tmp = `${target}.${randomUUID()}.tmp`;
await writeFile(tmp, `${JSON.stringify({ sha, date, spec }, null, 2)}\n`, {
  flag: 'wx',
  flush: true,
});
await rename(tmp, target);
process.stdout.write(
  `spec/snapshot.json: ${sha.slice(0, 7)} ${date}, ${Object.keys((spec as Spec).paths).length} paths\n`,
);
