// The rebuild hook route: the secret is required; then the whole site is revalidated
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../app/api/revalidate/route.ts', import.meta.url), 'utf8');

test('POST only, a constant-time secret check that refuses an unset secret, then revalidatePath of the layout', () => {
  assert.match(source, /export async function POST/);
  assert.doesNotMatch(source, /export async function GET/);
  assert.match(source, /if \(!secret \|\| !same\(given, secret\)\)/);
  assert.match(source, /timingSafeEqual/);
  assert.match(source, /status: 401/);
  assert.match(source, /revalidatePath\('\/', 'layout'\)/);
});
