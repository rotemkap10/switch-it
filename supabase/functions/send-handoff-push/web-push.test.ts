import { describe, expect, it, vi } from "vitest";

import {
  base64UrlDecode,
  base64UrlEncode,
  encryptWebPushPayload,
  isAllowedWebPushEndpoint,
  sendWebPush,
  vapidAuthorization,
  type VapidKeys,
} from "../_shared/web-push";

const encoder = new TextEncoder();

async function hkdf(salt: Uint8Array<ArrayBuffer>, ikm: Uint8Array<ArrayBuffer>, info: string | Uint8Array<ArrayBuffer>, length: number) {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  const infoBytes = typeof info === "string" ? encoder.encode(info) : info;
  return new Uint8Array(
    await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info: infoBytes }, key, length * 8),
  );
}

/** Browser side of RFC 8291, written from the RFC for this test. */
async function decrypt(body: Uint8Array, receiver: CryptoKeyPair, auth: Uint8Array<ArrayBuffer>) {
  const salt = body.slice(0, 16);
  const recordSize = new DataView(body.buffer, body.byteOffset).getUint32(16);
  const idLength = body[20];
  const senderPublic = body.slice(21, 21 + idLength);
  const ciphertext = body.slice(21 + idLength);
  const receiverPublic = new Uint8Array(await crypto.subtle.exportKey("raw", receiver.publicKey));
  const senderKey = await crypto.subtle.importKey("raw", senderPublic, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(
    await crypto.subtle.deriveBits({ name: "ECDH", public: senderKey }, receiver.privateKey, 256),
  );
  const info = new Uint8Array([...encoder.encode("WebPush: info\0"), ...receiverPublic, ...senderPublic]);
  const ikm = await hkdf(auth, shared, info, 32);
  const cek = await hkdf(salt, ikm, "Content-Encoding: aes128gcm\0", 16);
  const nonce = await hkdf(salt, ikm, "Content-Encoding: nonce\0", 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["decrypt"]);
  const padded = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: nonce }, key, ciphertext));
  expect(padded[padded.length - 1]).toBe(0x02);
  return { recordSize, idLength, text: new TextDecoder().decode(padded.slice(0, -1)) };
}

async function browserSubscription() {
  const receiver = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair;
  const auth = crypto.getRandomValues(new Uint8Array(16));
  const p256dh = base64UrlEncode(new Uint8Array(await crypto.subtle.exportKey("raw", receiver.publicKey)));
  return { receiver, auth, p256dh, authB64: base64UrlEncode(auth) };
}

async function vapidKeys(): Promise<VapidKeys & { verifyKey: CryptoKey }> {
  const pair = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const publicRaw = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  return {
    publicKey: base64UrlEncode(publicRaw),
    privateKey: jwk.d as string,
    subject: "mailto:support@example.test",
    verifyKey: pair.publicKey,
  };
}

describe("web push endpoint allowlist", () => {
  it.each([
    "https://fcm.googleapis.com/fcm/send/abc",
    "https://updates.push.services.mozilla.com/wpush/v2/abc",
    "https://web.push.apple.com/QH1abc",
    "https://wns2-par02p.notify.windows.com/w/?token=abc",
  ])("allows %s", (endpoint) => {
    expect(isAllowedWebPushEndpoint(endpoint)).toBe(true);
  });

  it.each([
    "http://fcm.googleapis.com/fcm/send/abc",
    "https://fcm.googleapis.com:8443/x",
    "https://evil.example/fcm.googleapis.com",
    "https://fcm.googleapis.com.evil.example/x",
    "https://push.apple.com.evil.example/x",
    "http://169.254.169.254/latest",
    "not a url",
  ])("refuses %s", (endpoint) => {
    expect(isAllowedWebPushEndpoint(endpoint)).toBe(false);
  });
});

describe("encryptWebPushPayload", () => {
  it("produces an aes128gcm body the browser can decrypt", async () => {
    const sub = await browserSubscription();
    const message = JSON.stringify({ title: "הנהג ביטל", body: "החניה זמינה שוב" });
    const body = await encryptWebPushPayload({
      subscription: { p256dh: sub.p256dh, auth: sub.authB64 },
      plaintext: encoder.encode(message),
    });
    const decrypted = await decrypt(body, sub.receiver, sub.auth);
    expect(decrypted).toEqual({ recordSize: 4096, idLength: 65, text: message });
  });

  it("uses a fresh salt and key per message", async () => {
    const sub = await browserSubscription();
    const input = { subscription: { p256dh: sub.p256dh, auth: sub.authB64 }, plaintext: encoder.encode("x") };
    const a = await encryptWebPushPayload(input);
    const b = await encryptWebPushPayload(input);
    expect(base64UrlEncode(a.slice(0, 86))).not.toBe(base64UrlEncode(b.slice(0, 86)));
  });

  it("rejects malformed browser keys and oversized payloads", async () => {
    const sub = await browserSubscription();
    await expect(
      encryptWebPushPayload({ subscription: { p256dh: "AAAA", auth: sub.authB64 }, plaintext: encoder.encode("x") }),
    ).rejects.toThrow("invalid_p256dh");
    await expect(
      encryptWebPushPayload({ subscription: { p256dh: sub.p256dh, auth: "AAAA" }, plaintext: encoder.encode("x") }),
    ).rejects.toThrow("invalid_auth");
    await expect(
      encryptWebPushPayload({ subscription: { p256dh: sub.p256dh, auth: sub.authB64 }, plaintext: new Uint8Array(4000) }),
    ).rejects.toThrow("payload_too_large");
  });
});

describe("vapidAuthorization", () => {
  it("signs a JWT for the push service's origin with our public key", async () => {
    const keys = await vapidKeys();
    const now = new Date("2026-12-15T12:00:00Z");
    const header = await vapidAuthorization({
      endpoint: "https://fcm.googleapis.com/fcm/send/abc",
      keys,
      now,
    });
    const match = header.match(/^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/);
    expect(match).not.toBeNull();
    const [, head, claims, signature, k] = match as RegExpMatchArray;
    expect(k).toBe(keys.publicKey);
    expect(JSON.parse(new TextDecoder().decode(base64UrlDecode(head)))).toEqual({ typ: "JWT", alg: "ES256" });
    expect(JSON.parse(new TextDecoder().decode(base64UrlDecode(claims)))).toEqual({
      aud: "https://fcm.googleapis.com",
      exp: now.getTime() / 1000 + 12 * 3600,
      sub: "mailto:support@example.test",
    });
    const valid = await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      keys.verifyKey,
      base64UrlDecode(signature),
      encoder.encode(`${head}.${claims}`),
    );
    expect(valid).toBe(true);
  });
});

describe("sendWebPush", () => {
  async function setup(status: number, endpoint = "https://fcm.googleapis.com/fcm/send/abc") {
    const sub = await browserSubscription();
    const keys = await vapidKeys();
    const fetchImpl = vi.fn(async () => new Response(status === 201 ? "" : "gone", { status }));
    const result = await sendWebPush({
      subscription: { endpoint, p256dh: sub.p256dh, auth: sub.authB64 },
      message: { title: "t", body: "b", data: { claimId: "c" } },
      keys,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    return { result, fetchImpl, sub };
  }

  it("posts an encrypted, authorized, short-lived message", async () => {
    const { result, fetchImpl, sub } = await setup(201);
    expect(result).toEqual({ ok: true, status: 201, invalidToken: false, detail: "" });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit & { headers: Record<string, string> }];
    expect(url).toBe("https://fcm.googleapis.com/fcm/send/abc");
    expect(init.headers["Content-Encoding"]).toBe("aes128gcm");
    expect(init.headers.TTL).toBe("600");
    expect(init.headers.Authorization).toMatch(/^vapid t=/);
    const decrypted = await decrypt(init.body as Uint8Array, sub.receiver, sub.auth);
    expect(JSON.parse(decrypted.text)).toEqual({ title: "t", body: "b", data: { claimId: "c" } });
  });

  it.each([404, 410])("marks the subscription invalid on %s", async (status) => {
    const { result } = await setup(status);
    expect(result.ok).toBe(false);
    expect(result.invalidToken).toBe(true);
  });

  it("keeps the subscription on a temporary failure", async () => {
    const { result } = await setup(503);
    expect(result).toMatchObject({ ok: false, status: 503, invalidToken: false });
  });

  it("never posts to an endpoint outside the push services", async () => {
    const { result, fetchImpl } = await setup(201, "https://attacker.example/hook");
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(result).toMatchObject({ ok: false, invalidToken: true, detail: "endpoint_not_allowed" });
  });
});
