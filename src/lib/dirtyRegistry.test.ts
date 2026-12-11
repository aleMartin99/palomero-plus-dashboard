import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDirtyRegistry, createUnsavedGuard } from './dirtyRegistry.ts';

test('registry reports dirty only while a registered check is dirty', () => {
  const reg = createDirtyRegistry();
  assert.equal(reg.anyDirty(), false);
  let a = false;
  const offA = reg.register('a', () => a);
  reg.register('b', () => false);
  assert.equal(reg.anyDirty(), false);
  a = true;
  assert.equal(reg.anyDirty(), true);
  offA();
  assert.equal(reg.anyDirty(), false);
});

test('a stale unregister does not remove a newer check under the same id', () => {
  const reg = createDirtyRegistry();
  const offOld = reg.register('form', () => false);
  reg.register('form', () => true);
  offOld();
  assert.equal(reg.anyDirty(), true);
});

test('guard runs the action immediately when nothing is dirty', async () => {
  let asked = 0;
  let ran = 0;
  const guard = createUnsavedGuard(() => false, async () => { asked++; return true; });
  await guard(() => { ran++; });
  assert.equal(asked, 0);
  assert.equal(ran, 1);
});

test('guard asks when dirty and runs only on discard', async () => {
  let answer = false;
  let ran = 0;
  const guard = createUnsavedGuard(() => true, async () => answer);
  await guard(() => { ran++; });
  assert.equal(ran, 0);
  answer = true;
  await guard(() => { ran++; });
  assert.equal(ran, 1);
});

test('guard ignores calls while a prompt is already open', async () => {
  let asked = 0;
  let ran = 0;
  let resolve!: (v: boolean) => void;
  const guard = createUnsavedGuard(
    () => true,
    () => { asked++; return new Promise<boolean>((r) => { resolve = r; }); },
  );
  const first = guard(() => { ran++; });
  await guard(() => { ran += 10; });
  resolve(true);
  await first;
  assert.equal(asked, 1);
  assert.equal(ran, 1);
  // Once the prompt is answered, the guard works again.
  const again = guard(() => { ran++; });
  resolve(false);
  await again;
  assert.equal(asked, 2);
  assert.equal(ran, 1);
});
