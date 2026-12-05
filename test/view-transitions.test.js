import test from 'node:test';
import assert from 'node:assert/strict';
import {
  prefersReducedMotion,
  supportsViewTransitions,
  focusElement,
  runViewTransition,
} from '../src/utils/viewTransitions.js';

function makeWindow(reducedMotion = false) {
  return {
    matchMedia(query) {
      return {
        matches: reducedMotion && query.includes('prefers-reduced-motion'),
      };
    },
  };
}

function makeTarget() {
  const attrs = new Map();
  let focusedWith = null;
  return {
    hasAttribute: (k) => attrs.has(k),
    setAttribute: (k, v) => attrs.set(k, v),
    getAttribute: (k) => attrs.get(k),
    focus: (opts) => { focusedWith = opts; },
    getFocusedWith: () => focusedWith,
  };
}

test('prefersReducedMotion handles missing window and media query matches', () => {
  assert.equal(prefersReducedMotion(undefined), false);
  assert.equal(prefersReducedMotion(makeWindow(false)), false);
  assert.equal(prefersReducedMotion(makeWindow(true)), true);
});

test('supportsViewTransitions respects both API availability and reduced motion', () => {
  const docWithApi = { startViewTransition: () => ({ finished: Promise.resolve() }) };
  const docWithoutApi = {};

  assert.equal(supportsViewTransitions(docWithApi, makeWindow(false)), true);
  assert.equal(supportsViewTransitions(docWithApi, makeWindow(true)), false);
  assert.equal(supportsViewTransitions(docWithoutApi, makeWindow(false)), false);
});

test('focusElement sets tabindex="-1" if absent and calls focus without scrolling', () => {
  const heading = makeTarget();
  const doc = { querySelector: (sel) => (sel === 'main h1' ? heading : null) };

  focusElement('main h1', doc);
  assert.equal(heading.getAttribute('tabindex'), '-1');
  assert.deepEqual(heading.getFocusedWith(), { preventScroll: true });
});

test('runViewTransition falls back synchronously when unsupported and routes focus', () => {
  const heading = makeTarget();
  const doc = { querySelector: () => heading };
  let updated = false;
  let finished = false;

  const result = runViewTransition(
    () => { updated = true; },
    {
      focusSelector: 'main h1',
      onFinished: () => { finished = true; },
      doc,
      win: makeWindow(false),
    }
  );

  assert.equal(result, null);
  assert.equal(updated, true);
  assert.equal(finished, true);
  assert.equal(heading.getAttribute('tabindex'), '-1');
});

test('runViewTransition invokes document.startViewTransition and routes focus on finished', async () => {
  const heading = makeTarget();
  let transitionCalled = false;
  let updated = false;
  let finished = false;

  const doc = {
    querySelector: () => heading,
    startViewTransition(cb) {
      transitionCalled = true;
      cb();
      return { finished: Promise.resolve() };
    },
  };

  runViewTransition(
    () => { updated = true; },
    {
      focusSelector: 'main h1',
      onFinished: () => { finished = true; },
      doc,
      win: makeWindow(false),
    }
  );

  assert.equal(transitionCalled, true);
  assert.equal(updated, true);
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(finished, true);
  assert.deepEqual(heading.getFocusedWith(), { preventScroll: true });
});
