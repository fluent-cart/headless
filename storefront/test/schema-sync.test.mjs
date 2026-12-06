// The SDK types must be the ones openapi.yaml generates (the contract is the source of truth)
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

test('src/schema.ts matches openapi.yaml (gen-types gives no diff)', () => {
  const script = fileURLToPath(new URL('../scripts/gen-types.mjs', import.meta.url));
  const run = spawnSync(process.execPath, [script, '--check'], { encoding: 'utf8' });

  assert.equal(run.status, 0, run.stderr || run.stdout);
});
