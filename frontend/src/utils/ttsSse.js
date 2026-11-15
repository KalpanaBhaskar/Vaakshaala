function readText(bytes, offset, length) {
  return String.fromCharCode(...bytes.subarray(offset, offset + length));
}

function decodeAudioChunk(encodedAudio) {
  const binary = atob(encodedAudio);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  const isWave =
    bytes.length >= 12 &&
    readText(bytes, 0, 4) === 'RIFF' &&
    readText(bytes, 8, 4) === 'WAVE';

  if (!isWave) {
    return {
      pcm: bytes,
      format: { sampleRate: 24000, channels: 1, bitsPerSample: 16 },
    };
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const format = { sampleRate: 24000, channels: 1, bitsPerSample: 16 };
  let pcm = null;

  for (let offset = 12; offset + 8 <= bytes.length;) {
    const chunkId = readText(bytes, offset, 4);
    const chunkSize = view.getUint32(offset + 4, true);
    const chunkData = offset + 8;

    if (chunkData + chunkSize > bytes.length) {
      throw new Error('TTS returned a truncated WAV chunk.');
    }

    if (chunkId === 'fmt ' && chunkSize >= 16) {
      const audioFormat = view.getUint16(chunkData, true);
      if (audioFormat !== 1) {
        throw new Error(`Unsupported TTS WAV encoding: ${audioFormat}.`);
      }
      format.channels = view.getUint16(chunkData + 2, true);
      format.sampleRate = view.getUint32(chunkData + 4, true);
      format.bitsPerSample = view.getUint16(chunkData + 14, true);
    } else if (chunkId === 'data') {
      pcm = bytes.slice(chunkData, chunkData + chunkSize);
      break;
    }

    offset = chunkData + chunkSize + (chunkSize % 2);
  }

  if (!pcm) {
    throw new Error('TTS returned a WAV file without an audio data chunk.');
  }

  return { pcm, format };
}

export class TtsSseParser {
  constructor(onAudio, onError) {
    this.onAudio = onAudio;
    this.onError = onError;
    this.decoder = new TextDecoder();
    this.lineBuffer = '';
    this.dataLines = [];
  }

  push(chunk) {
    const bytes = chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk);
    this.consume(this.decoder.decode(bytes, { stream: true }));
  }

  finish() {
    this.consume(this.decoder.decode());
    if (this.lineBuffer) this.processLine(this.lineBuffer);
    this.lineBuffer = '';
    this.flushEvent();
  }

  consume(text) {
    this.lineBuffer += text;
    const lines = this.lineBuffer.split(/\r?\n/);
    this.lineBuffer = lines.pop() || '';
    for (const line of lines) this.processLine(line);
  }

  processLine(line) {
    if (line === '') {
      this.flushEvent();
    } else if (line.startsWith('data:')) {
      this.dataLines.push(line.slice(5).replace(/^ /, ''));
    }
  }

  flushEvent() {
    if (!this.dataLines.length) return;

    const payloadText = this.dataLines.join('\n');
    this.dataLines = [];

    try {
      const payload = JSON.parse(payloadText);
      if (payload.error || payload.status === 'error') {
        throw new Error(payload.message || payload.error || 'TTS request failed.');
      }
      if (typeof payload.audio === 'string' && payload.audio.length) {
        this.onAudio(decodeAudioChunk(payload.audio));
      }
    } catch (error) {
      this.onError(error instanceof Error ? error : new Error(String(error)));
    }
  }
}

export function createWavBlob(pcmChunks, format) {
  const sampleRate = format?.sampleRate || 24000;
  const channels = format?.channels || 1;
  const bitsPerSample = format?.bitsPerSample || 16;
  const dataLength = pcmChunks.reduce((total, chunk) => total + chunk.length, 0);
  const bytesPerSample = bitsPerSample / 8;

  if (!Number.isInteger(bytesPerSample) || dataLength > 0xffffffff - 36) {
    throw new Error('TTS audio is too large or has an unsupported sample size.');
  }

  const wav = new Uint8Array(44 + dataLength);
  const view = new DataView(wav.buffer);
  const writeText = (offset, text) => {
    for (let index = 0; index < text.length; index += 1) {
      view.setUint8(offset + index, text.charCodeAt(index));
    }
  };

  writeText(0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeText(8, 'WAVE');
  writeText(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * bytesPerSample, true);
  view.setUint16(32, channels * bytesPerSample, true);
  view.setUint16(34, bitsPerSample, true);
  writeText(36, 'data');
  view.setUint32(40, dataLength, true);

  let offset = 44;
  for (const chunk of pcmChunks) {
    wav.set(chunk, offset);
    offset += chunk.length;
  }

  return new Blob([wav], { type: 'audio/wav' });
}
