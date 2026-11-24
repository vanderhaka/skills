// Loads the parts of ti.mjs the tests drive directly. ti.mjs runs its command line the moment it is imported, so this
// imports a copy cut off before the "main" section, with an export list added. The tool itself is never modified.
// TI_UNDER_TEST=<path to ti.mjs> loads another copy of the tool.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const TI = path.resolve(process.env.TI_UNDER_TEST || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'ti.mjs'));
const MAIN_MARKER = '// ---------- main ----------';
const NAMES = ['flattenResults', 'runResults', 'detectConfig', 'NODE_TEST_REPORTER', 'DRY_RUN_GUARD', 'liveSubstitution', 'auditBashVerdict', 'splitGlobs'];

export async function loadTi() {
  const src = fs.readFileSync(TI, 'utf8');
  const cut = src.indexOf(MAIN_MARKER);
  assert.ok(cut > 0, `ti.mjs has no "${MAIN_MARKER}" line, so the tests can't load its functions`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ti-load-'));
  const file = path.join(dir, 'ti-functions.mjs');
  fs.writeFileSync(file, `${src.slice(0, cut)}\nexport { ${NAMES.join(', ')} };\n`);
  try { return await import(pathToFileURL(file).href); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
