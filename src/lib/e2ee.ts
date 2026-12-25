/**
 * /lib/e2ee.ts
 * Lightweight client-side End-to-End Encryption (ECDH P-256 + AES-256-GCM)
 * using the native Web Crypto API (zero external dependencies).
 *
 * Graceful fallback: if crypto.subtle is unavailable (e.g., plain HTTP LAN dev),
 * callers can still send plaintext messages instead of breaking chat.
 */

export interface E2EEKeyPair {
  keyPair: CryptoKeyPair;
  publicJwk: JsonWebKey;
}

export function isWebCryptoAvailable(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean(window.crypto?.subtle?.generateKey) &&
    Boolean(window.crypto?.subtle?.deriveKey)
  );
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function generateE2EEKeyPair(): Promise<E2EEKeyPair | null> {
  if (!isWebCryptoAvailable()) return null;
  try {
    const keyPair = await window.crypto.subtle.generateKey(
      { name: "ECDH", namedCurve: "P-256" },
      true,
      ["deriveKey"]
    );
    const publicJwk = await window.crypto.subtle.exportKey("jwk", keyPair.publicKey);
    return { keyPair, publicJwk };
  } catch {
    return null;
  }
}

export async function deriveSharedAesKey(
  ownPrivateKey: CryptoKey,
  remotePublicJwk: JsonWebKey
): Promise<CryptoKey | null> {
  if (!isWebCryptoAvailable()) return null;
  try {
    const remotePub = await window.crypto.subtle.importKey(
      "jwk",
      remotePublicJwk,
      { name: "ECDH", namedCurve: "P-256" },
      false,
      []
    );
    return await window.crypto.subtle.deriveKey(
      { name: "ECDH", public: remotePub },
      ownPrivateKey,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );
  } catch {
    return null;
  }
}

export async function encryptText(
  sharedKey: CryptoKey,
  plaintext: string
): Promise<{ ciphertext: string; iv: string }> {
  const ivBytes = window.crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);
  const buf = await window.crypto.subtle.encrypt(
    { name: "AES-GCM", iv: ivBytes },
    sharedKey,
    encoded
  );
  return {
    ciphertext: bytesToBase64(new Uint8Array(buf)),
    iv: bytesToBase64(ivBytes),
  };
}

export async function decryptText(
  sharedKey: CryptoKey,
  ciphertextB64: string,
  ivB64: string
): Promise<string | null> {
  try {
    const ct = base64ToBytes(ciphertextB64);
    const iv = base64ToBytes(ivB64);
    const buf = await window.crypto.subtle.decrypt(
      { name: "AES-GCM", iv: iv as unknown as BufferSource },
      sharedKey,
      ct as unknown as BufferSource
    );
    return new TextDecoder().decode(buf);
  } catch {
    return null;
  }
}
