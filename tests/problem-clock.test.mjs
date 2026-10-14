import test from 'node:test';
import assert from 'node:assert/strict';
import {createProblemClock} from '../shared/problem-clock.mjs';
const page = {problem: 'leetcode:two-sum', foreground: true, editorFocused: false};
test('merely opening a page does not start time; reading and editing stay separate', () => {
  const clock = createProblemClock(); clock.update(0, page);
  assert.deepEqual(clock.sample(5000), {activeMs: 0, engagedMs: 0});
  clock.interact(6000);
  assert.deepEqual(clock.sample(10000), {activeMs: 0, engagedMs: 4000});
  clock.interact(12000, true);
  assert.deepEqual(clock.sample(15000), {activeMs: 3000, engagedMs: 5000});
  clock.update(16000, page);
  assert.deepEqual(clock.sample(20000), {activeMs: 1000, engagedMs: 5000});
});
test('switching away cuts the interval and returning does not silently restart it', () => {
  const clock = createProblemClock(); clock.update(0, page); clock.interact(0, true);
  clock.update(2000, {...page, foreground: false});
  assert.deepEqual(clock.sample(5000), {activeMs: 2000, engagedMs: 2000});
  clock.update(6000, {...page, editorFocused: true});
  assert.deepEqual(clock.sample(10000), {activeMs: 0, engagedMs: 0});
  clock.interact(11000, true);
  assert.deepEqual(clock.sample(15000), {activeMs: 4000, engagedMs: 4000});
});
test('idle grace expires and a delayed or sleeping device cannot fabricate a long session', () => {
  const clock = createProblemClock(); clock.update(0, page); clock.interact(0, true);
  assert.deepEqual(clock.sample(59000), {activeMs: 5000, engagedMs: 5000});
  assert.deepEqual(clock.sample(63000), {activeMs: 1000, engagedMs: 1000});
  assert.deepEqual(clock.sample(900000), {activeMs: 0, engagedMs: 0});
});
test('problem changes discard unflushed activity instead of attaching it to the new problem', () => {
  const clock = createProblemClock(); clock.update(0, page); clock.interact(0, true);
  clock.update(3000, {...page, problem: 'leetcode:three-sum'});
  assert.deepEqual(clock.sample(5000), {activeMs: 0, engagedMs: 0});
  clock.interact(6000);
  assert.deepEqual(clock.sample(10000), {activeMs: 0, engagedMs: 4000});
});
test('accepted verdict ends the idle allowance; fresh work requires a new interaction', () => {
  const clock = createProblemClock(); clock.update(0, page); clock.interact(0, true);
  clock.accepted(2000); assert.deepEqual(clock.sample(5000), {activeMs: 2000, engagedMs: 2000});
  assert.deepEqual(clock.sample(10000), {activeMs: 0, engagedMs: 0});
  clock.interact(11000, true); assert.deepEqual(clock.sample(15000), {activeMs: 4000, engagedMs: 4000});
});
