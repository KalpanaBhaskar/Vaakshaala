const FRAME_BYTES = 1024;
const FRAME_DURATION_MS = 32;
const GNANI_DEFAULT_MIN_SILENCE_MS = 500;
const TRAILING_SILENCE_MS = 640;

export function createTrailingSilenceFrames() {
  const frameCount = Math.max(
    Math.ceil(GNANI_DEFAULT_MIN_SILENCE_MS / FRAME_DURATION_MS),
    Math.ceil(TRAILING_SILENCE_MS / FRAME_DURATION_MS),
  );
  return Array.from({ length: frameCount }, () => new Uint8Array(FRAME_BYTES));
}
