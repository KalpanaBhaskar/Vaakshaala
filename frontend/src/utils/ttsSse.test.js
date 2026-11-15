import assert from 'node:assert/strict';
import test from 'node:test';
import { createWavBlob, TtsSseParser } from './ttsSse.js';

test('parses split TTS SSE events and extracts PCM from WAV chunks', async () => {
  const pcm = Uint8Array.from([0, 1, 2, 3]);
  const encodedChunk = Buffer.from(
    await createWavBlob([pcm], { sampleRate: 24000, channels: 1, bitsPerSample: 16 })
      .arrayBuffer(),
  ).toString('base64');
  const event = new TextEncoder().encode(
    `event: chunk\r\ndata: ${JSON.stringify({ audio: encodedChunk })}\r\n\r\n`,
  );
  const audio = [];
  const errors = [];
  const parser = new TtsSseParser((chunk) => audio.push(chunk), (error) => errors.push(error));

  parser.push(event.subarray(0, 17));
  parser.push(event.subarray(17, 83));
  parser.push(event.subarray(83));
  parser.finish();

  assert.equal(errors.length, 0);
  assert.equal(audio.length, 1);
  assert.deepEqual(audio[0].pcm, pcm);
  assert.equal(audio[0].format.sampleRate, 24000);
});

test('surfaces provider errors from SSE payloads', () => {
  const errors = [];
  const parser = new TtsSseParser(() => {}, (error) => errors.push(error));
  parser.push(
    new TextEncoder().encode('data: {"status":"error","message":"TTS unavailable"}\n\n'),
  );

  assert.equal(errors.length, 1);
  assert.equal(errors[0].message, 'TTS unavailable');
});
