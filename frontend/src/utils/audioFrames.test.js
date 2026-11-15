import assert from 'node:assert/strict';
import test from 'node:test';
import { createTrailingSilenceFrames } from './audioFrames.js';

test('adds enough full PCM silence frames for Gnani VAD to close the utterance', () => {
  const frames = createTrailingSilenceFrames();

  assert.ok(frames.length * 32 >= 500);
  assert.ok(frames.every((frame) => frame.length === 1024));
  assert.ok(frames.every((frame) => frame.every((sample) => sample === 0)));
});
