import crypto from "crypto";

const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const BASE = 62;
const MASK_23 = (1 << 23) - 1;
const TWO_POW_23 = 8388608; // 2^23
const TWO_POW_46 = 70368744177664; // 2^46

function getInviteHashSecret(): string {
  return process.env.INVITE_HASH_SECRET || "FitFobInviteKey2026";
}

function roundFn(val23: number, round: number, secret: string): number {
  const h = crypto
    .createHmac("sha256", secret)
    .update(`${round}:${val23}`)
    .digest();
  return ((h[0] << 16) | (h[1] << 8) | h[2]) & MASK_23;
}

function checksum12(digits10: string, secret: string): number {
  const h = crypto
    .createHmac("sha256", secret)
    .update(`chk:${digits10}`)
    .digest();
  return ((h[0] << 4) | (h[1] >> 4)) & 0xfff;
}

/**
 * Encodes a phone number (last 10 digits) into a deterministic 8-character
 * Base62 hash with an embedded 12-bit HMAC integrity tag.
 */
export function encodeInvitePhone(phone: string): string {
  const digits10 = String(phone || "").replace(/\D/g, "").slice(-10);
  if (digits10.length !== 10) {
    throw new Error("Phone number must contain at least 10 digits");
  }

  const secret = getInviteHashSecret();
  const num = Number(digits10);
  const chk = checksum12(digits10, secret);
  const payload46 = num * 4096 + chk;

  let L = Math.floor(payload46 / TWO_POW_23);
  let R = payload46 % TWO_POW_23;

  for (let i = 0; i < 4; i++) {
    const nextL = R;
    const nextR = (L ^ roundFn(R, i, secret)) & MASK_23;
    L = nextL;
    R = nextR;
  }

  let enc = L * TWO_POW_23 + R;
  let out = "";
  for (let i = 0; i < 8; i++) {
    out = ALPHABET[enc % BASE] + out;
    enc = Math.floor(enc / BASE);
  }

  return out;
}

/**
 * Decodes an 8-character Base62 invite hash back into "+91XXXXXXXXXX",
 * returning null if malformed or checksum fails.
 */
export function decodeInviteHash(hash?: string | null): string | null {
  if (!hash || typeof hash !== "string" || !/^[0-9A-Za-z]{8}$/.test(hash)) {
    return null;
  }

  let enc = 0;
  for (let i = 0; i < 8; i++) {
    const idx = ALPHABET.indexOf(hash[i]);
    if (idx < 0) return null;
    enc = enc * BASE + idx;
  }

  if (enc >= TWO_POW_46) {
    return null;
  }

  const secret = getInviteHashSecret();
  let L = Math.floor(enc / TWO_POW_23);
  let R = enc % TWO_POW_23;

  for (let i = 3; i >= 0; i--) {
    const prevR = L;
    const prevL = (R ^ roundFn(prevR, i, secret)) & MASK_23;
    L = prevL;
    R = prevR;
  }

  const payload46 = L * TWO_POW_23 + R;
  const chk = payload46 % 4096;
  const num = Math.floor(payload46 / 4096);

  if (num < 0 || num > 9999999999) {
    return null;
  }

  const digits10 = String(num).padStart(10, "0");
  if (checksum12(digits10, secret) !== chk) {
    return null;
  }

  return `+91${digits10}`;
}
