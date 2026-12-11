import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { computeFloatingPosition } from '../src/utils/popoverPosition.js';

const readFrontSrc = (relPath) =>
  readFileSync(new URL(`../src/${relPath}`, import.meta.url), 'utf8');

test('computeFloatingPosition places left-aligned popover cleanly below trigger', () => {
  const pos = computeFloatingPosition({
    triggerRect: { top: 100, bottom: 148, left: 40, right: 120 },
    panelWidth: 368,
    panelHeight: 320,
    viewportWidth: 1280,
    viewportHeight: 800,
    align: 'left',
  });

  assert.equal(pos.placement, 'bottom');
  assert.equal(pos.top, 156);
  assert.equal(pos.left, 40);
  assert.equal(pos.width, 368);
  assert.equal(pos.maxHeight, 320);
});

test('computeFloatingPosition supports right alignment and right-edge viewport clamping', () => {
  const rightAligned = computeFloatingPosition({
    triggerRect: { top: 20, bottom: 56, left: 900, right: 1020 },
    panelWidth: 192,
    panelHeight: 420,
    viewportWidth: 1280,
    viewportHeight: 800,
    align: 'right',
  });

  assert.equal(rightAligned.left, 828);
  assert.equal(rightAligned.top, 64);

  const clamped = computeFloatingPosition({
    triggerRect: { top: 100, bottom: 148, left: 1100, right: 1200 },
    panelWidth: 368,
    panelHeight: 320,
    viewportWidth: 1280,
    viewportHeight: 800,
    align: 'left',
  });

  assert.equal(clamped.left, 1280 - 368 - 12);
});

test('computeFloatingPosition shrinks width and clamps horizontally on narrow mobile screens', () => {
  const pos = computeFloatingPosition({
    triggerRect: { top: 80, bottom: 124, left: 24, right: 88 },
    panelWidth: 368,
    panelHeight: 320,
    viewportWidth: 340,
    viewportHeight: 720,
    align: 'left',
  });

  assert.equal(pos.width, 316);
  assert.equal(pos.left, 12);
});

test('computeFloatingPosition flips above trigger when near bottom of viewport', () => {
  const pos = computeFloatingPosition({
    triggerRect: { top: 680, bottom: 728, left: 60, right: 200 },
    panelWidth: 264,
    panelHeight: 260,
    actualHeight: 210,
    viewportWidth: 1280,
    viewportHeight: 800,
    align: 'left',
  });

  assert.equal(pos.placement, 'top');
  assert.equal(pos.top, 680 - 8 - 210);
});

test('computeFloatingPosition clamps maxHeight on very short viewports and handles missing rect', () => {
  const shortViewport = computeFloatingPosition({
    triggerRect: { top: 120, bottom: 160, left: 20, right: 100 },
    panelWidth: 264,
    panelHeight: 320,
    viewportWidth: 1280,
    viewportHeight: 340,
    align: 'left',
  });

  assert.equal(shortViewport.placement, 'bottom');
  assert.equal(shortViewport.maxHeight, 160);

  const fallback = computeFloatingPosition({
    triggerRect: null,
    panelWidth: 280,
    panelHeight: 240,
    viewportWidth: 1280,
    viewportHeight: 800,
  });

  assert.deepEqual(fallback, {
    top: 12,
    left: 12,
    width: 280,
    maxHeight: 240,
    placement: 'bottom',
  });
});

test('CategoryManager, FloatingPopover, CopilotPage, and index.css prevent stacking-context overlap', () => {
  const categoryMgr = readFrontSrc('components/Categories/CategoryManager.jsx');
  const floatingPopover = readFrontSrc('components/Common/FloatingPopover.jsx');
  const indexCss = readFrontSrc('index.css');
  const copilotPage = readFrontSrc('components/Copilot/CopilotPage.jsx');

  assert.match(floatingPopover, /createPortal\(/);
  assert.match(floatingPopover, /document\.body/);
  assert.match(floatingPopover, /\bfixed\s+z-\[60\]/);

  assert.match(categoryMgr, /import FloatingPopover from '\.\.\/Common\/FloatingPopover'/);
  assert.match(categoryMgr, /<FloatingPopover[\s\S]*ariaLabel="Choose category icon"/);
  assert.match(categoryMgr, /<FloatingPopover[\s\S]*ariaLabel="Choose category color"/);
  assert.doesNotMatch(categoryMgr, /\babsolute\b[^\n]*\bz-30\b/);

  assert.match(indexCss, /\.glass-surface:hover,\s*[\r\n]+\s*\.glass-surface:focus-within/);
  assert.match(indexCss, /\.glass-surface-dense:hover,\s*[\r\n]+\s*\.glass-surface-dense:focus-within/);
  assert.match(copilotPage, /sticky bottom-4 z-20/);
});
