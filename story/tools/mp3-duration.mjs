/**
 * Pure-Node MPEG Layer III (MP3) & WAV PCM duration parser + SHA-256 helper.
 * Zero external dependencies — removes any requirement for ffmpeg/ffprobe.
 */

import { createHash } from "node:crypto";

// MPEG bitrate tables (kbps), indexed by bitrateIndex (0..15).
const BITRATE_MPEG1_L3 = [
  0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0,
];
const BITRATE_MPEG2_L3 = [
  0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0,
];

const SAMPLE_RATES = {
  3: [44100, 48000, 32000], // MPEG Version 1
  2: [22050, 24000, 16000], // MPEG Version 2
  0: [11025, 12000, 8000], // MPEG Version 2.5
};

/** Lowercase 64-character hex SHA-256 digest. */
export function sha256Hex(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

/**
 * Estimates speech duration in ms purely for `--dry-run` planning.
 * Never used for real generated audio files.
 */
export function estimateSpeechDurationMs(text, pace = 1.0) {
  const chars = String(text ?? "").trim().length;
  const safePace = Number.isFinite(pace) && pace > 0 ? pace : 1.0;
  return Math.max(800, Math.round((chars / (13 * safePace)) * 1000));
}

/** Parses duration in ms from a RIFF/WAVE PCM or IEEE float buffer. */
export function parseWavDurationMs(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 44) {
    throw new Error("Invalid WAV: file is too small");
  }
  if (buffer.toString("ascii", 0, 4) !== "RIFF" || buffer.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error("Invalid WAV: missing RIFF/WAVE header");
  }

  let offset = 12;
  let audioFormat = 0;
  let byteRate = 0;
  let dataSize = 0;
  let foundFmt = false;
  let foundData = false;

  while (offset + 8 <= buffer.length) {
    const chunkId = buffer.toString("ascii", offset, offset + 4);
    const chunkSize = buffer.readUInt32LE(offset + 4);
    const payloadOffset = offset + 8;

    if (chunkId === "fmt ") {
      if (chunkSize < 16 || payloadOffset + 16 > buffer.length) {
        throw new Error("Invalid WAV: truncated fmt chunk");
      }
      audioFormat = buffer.readUInt16LE(payloadOffset);
      byteRate = buffer.readUInt32LE(payloadOffset + 8);
      foundFmt = true;
    } else if (chunkId === "data") {
      dataSize = Math.min(chunkSize, buffer.length - payloadOffset);
      foundData = true;
    }

    offset = payloadOffset + chunkSize + (chunkSize % 2);
  }

  if (!foundFmt || !foundData) {
    throw new Error("Invalid WAV: missing fmt or data chunk");
  }
  if (audioFormat !== 1 && audioFormat !== 3) {
    throw new Error(`Unsupported WAV format code: ${audioFormat}`);
  }
  if (byteRate <= 0 || dataSize <= 0) {
    throw new Error("Invalid WAV: byteRate or dataSize is zero");
  }

  return Math.max(1, Math.round((dataSize / byteRate) * 1000));
}

function skipId3v2Tags(buffer) {
  let offset = 0;
  while (offset + 10 <= buffer.length && buffer.toString("ascii", offset, offset + 3) === "ID3") {
    const flags = buffer[offset + 5];
    const b0 = buffer[offset + 6] & 0x7f;
    const b1 = buffer[offset + 7] & 0x7f;
    const b2 = buffer[offset + 8] & 0x7f;
    const b3 = buffer[offset + 9] & 0x7f;
    const tagSize = (b0 << 21) | (b1 << 14) | (b2 << 7) | b3;
    const footerSize = flags & 0x10 ? 10 : 0;
    offset += 10 + tagSize + footerSize;
  }
  return offset;
}

function parseMpegLayer3Header(buffer, offset) {
  if (offset + 4 > buffer.length) return null;
  const b0 = buffer[offset];
  const b1 = buffer[offset + 1];
  const b2 = buffer[offset + 2];
  const b3 = buffer[offset + 3];

  if (b0 !== 0xff || (b1 & 0xe0) !== 0xe0) return null;

  const versionBits = (b1 >> 3) & 0x03;
  const layerBits = (b1 >> 1) & 0x03;
  const bitrateIdx = (b2 >> 4) & 0x0f;
  const sampleRateIdx = (b2 >> 2) & 0x03;
  const padding = (b2 >> 1) & 0x01;
  const channelMode = (b3 >> 6) & 0x03;

  // Reject reserved version (1), non-Layer-III, bad/free bitrate, reserved sample rate.
  if (versionBits === 1 || layerBits !== 1) return null;
  if (bitrateIdx === 0 || bitrateIdx === 15) return null;
  if (sampleRateIdx === 3) return null;

  const isMpeg1 = versionBits === 3;
  const sampleRate = SAMPLE_RATES[versionBits][sampleRateIdx];
  const bitrateKbps = isMpeg1 ? BITRATE_MPEG1_L3[bitrateIdx] : BITRATE_MPEG2_L3[bitrateIdx];
  const samplesPerFrame = isMpeg1 ? 1152 : 576;
  const frameLength = Math.floor(((samplesPerFrame / 8) * (bitrateKbps * 1000)) / sampleRate) + padding;

  if (frameLength < 24) return null;

  return {
    versionBits,
    isMpeg1,
    sampleRate,
    bitrateKbps,
    samplesPerFrame,
    frameLength,
    channelMode,
  };
}

function readVbrFrameCount(buffer, frameOffset, header) {
  const isMono = header.channelMode === 3;
  const sideInfoSize = header.isMpeg1 ? (isMono ? 17 : 32) : (isMono ? 9 : 17);
  const xingOffset = frameOffset + 4 + sideInfoSize;

  if (xingOffset + 12 <= buffer.length) {
    const tag = buffer.toString("ascii", xingOffset, xingOffset + 4);
    if (tag === "Xing" || tag === "Info") {
      const flags = buffer.readUInt32BE(xingOffset + 4);
      if (flags & 0x01) {
        const frameCount = buffer.readUInt32BE(xingOffset + 8);
        if (frameCount > 0) return frameCount;
      }
    }
  }

  const vbriOffset = frameOffset + 36;
  if (vbriOffset + 18 <= buffer.length && buffer.toString("ascii", vbriOffset, vbriOffset + 4) === "VBRI") {
    const frameCount = buffer.readUInt32BE(vbriOffset + 14);
    if (frameCount > 0) return frameCount;
  }

  return null;
}

/** Parses exact duration in ms from an MPEG Layer III (MP3) buffer. */
export function parseMp3DurationMs(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) {
    throw new Error("Invalid MP3: file is too small");
  }

  let end = buffer.length;
  if (end >= 128 && buffer.toString("ascii", end - 128, end - 125) === "TAG") {
    end -= 128;
  }

  let offset = skipId3v2Tags(buffer);
  if (offset >= end) {
    throw new Error("Invalid MP3: no audio data after ID3 header");
  }

  // Find the first valid MPEG Layer III frame header.
  let firstHeader = null;
  let firstOffset = offset;
  while (firstOffset + 4 <= end) {
    const header = parseMpegLayer3Header(buffer, firstOffset);
    if (header && firstOffset + header.frameLength <= end) {
      firstHeader = header;
      break;
    }
    firstOffset += 1;
  }

  if (!firstHeader) {
    throw new Error("Invalid MP3: no valid MPEG Layer III frame found");
  }

  // Prefer Xing / Info / VBRI frame count when present (VBR or LAME CBR).
  const vbrFrames = readVbrFrameCount(buffer, firstOffset, firstHeader);
  if (vbrFrames !== null) {
    return Math.max(1, Math.round((vbrFrames * firstHeader.samplesPerFrame * 1000) / firstHeader.sampleRate));
  }

  // Walk every MPEG Layer III frame sequentially.
  let cursor = firstOffset;
  let totalDurationSec = 0;
  let frameCount = 0;

  while (cursor + 4 <= end) {
    const header = parseMpegLayer3Header(buffer, cursor);
    if (!header || cursor + header.frameLength > end) {
      break;
    }
    totalDurationSec += header.samplesPerFrame / header.sampleRate;
    frameCount += 1;
    cursor += header.frameLength;
  }

  if (frameCount === 0) {
    throw new Error("Invalid MP3: could not decode any complete frame");
  }

  return Math.max(1, Math.round(totalDurationSec * 1000));
}

/** Parses duration in ms from either a WAV or MP3 buffer. */
export function parseAudioDurationMs(buffer, filename = "") {
  const lower = String(filename).toLowerCase();
  if (lower.endsWith(".wav")) {
    return parseWavDurationMs(buffer);
  }
  if (lower.endsWith(".mp3")) {
    return parseMp3DurationMs(buffer);
  }
  if (Buffer.isBuffer(buffer) && buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF") {
    return parseWavDurationMs(buffer);
  }
  return parseMp3DurationMs(buffer);
}
