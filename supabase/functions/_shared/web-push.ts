/**
 * Web Push (browser and installed PWA) sender: payload encryption per
 * RFC 8291 (aes128gcm, RFC 8188) and VAPID authentication per RFC 8292.
 *
 * WebCrypto only, no imports, so it runs in Deno (send-handoff-push) and in
 * Node (vitest).
 */

export type WebPushSubscription = {
  endpoint: string;
  /** Browser's ECDH public key, base64url, 65 bytes uncompressed. */
  p256dh: string;
  /** Browser's auth secret, base64url, 16 bytes. */
  auth: string;
};

export type VapidKeys = {
  /** base64url, 65-byte uncompressed P-256 point. */
  publicKey: string;
  /** base64url, 32-byte private scalar. */
  privateKey: string;
  /** mailto: or https: contact for the push service. */
  subject: string;
};

export type WebPushSendResult = {
  ok: boolean;
  status: number;
  invalidToken: boolean;
  detail: string;
};

/** Push services of Chrome/Edge/Android, Firefox, Safari and Windows. */
const ALLOWED_HOSTS = ["fcm.googleapis.com", "updates.push.services.mozilla.com"];
const ALLOWED_HOST_SUFFIXES = [".push.apple.com", ".notify.windows.com"];

/**
 * Only POST to real push services, so a stored endpoint cannot make the
 * function call an arbitrary URL.
 */
export function isAllowedWebPushEndpoint(endpoint: string): boolean {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.port !== "" || endpoint.length > 2048) {
    return false;
  }
  const host = url.hostname.toLowerCase();
  return (
    ALLOWED_HOSTS.includes(host) ||
    ALLOWED_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))
  );
}

const encoder = new TextEncoder();

export function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function base64UrlDecode(value: string): Uint8Array<ArrayBuffer> {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function concat(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

async function hkdf(
  salt: Uint8Array<ArrayBuffer>,
  ikm: Uint8Array<ArrayBuffer>,
  info: Uint8Array<ArrayBuffer>,
  length: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "HKDF", hash: "SHA-256", salt, info },
    key,
    length * 8,
  );
  return new Uint8Array(bits);
}

const RECORD_SIZE = 4096;

/**
 * Encrypts one push message (RFC 8291). salt and senderKeys are for tests;
 * production calls leave them out so both are fresh per message.
 */
export async function encryptWebPushPayload(input: {
  subscription: Pick<WebPushSubscription, "p256dh" | "auth">;
  plaintext: Uint8Array<ArrayBuffer>;
  salt?: Uint8Array<ArrayBuffer>;
  senderKeys?: CryptoKeyPair;
}): Promise<Uint8Array<ArrayBuffer>> {
  const receiverPublic = base64UrlDecode(input.subscription.p256dh);
  const authSecret = base64UrlDecode(input.subscription.auth);
  if (receiverPublic.length !== 65 || receiverPublic[0] !== 0x04) {
    throw new Error("invalid_p256dh");
  }
  if (authSecret.length !== 16) {
    throw new Error("invalid_auth");
  }
  // One record: plaintext + delimiter + 16-byte tag must fit.
  if (input.plaintext.length > RECORD_SIZE - 17 - 86) {
    throw new Error("payload_too_large");
  }

  const senderKeys =
    input.senderKeys ??
    ((await crypto.subtle.generateKey(
      { name: "ECDH", namedCurve: "P-256" },
      true,
      ["deriveBits"],
    )) as CryptoKeyPair);
  const senderPublic = new Uint8Array(
    await crypto.subtle.exportKey("raw", senderKeys.publicKey),
  );

  const receiverKey = await crypto.subtle.importKey(
    "raw",
    receiverPublic,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    [],
  );
  const sharedSecret = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: "ECDH", public: receiverKey },
      senderKeys.privateKey,
      256,
    ),
  );

  const keyInfo = concat(
    encoder.encode("WebPush: info\0"),
    receiverPublic,
    senderPublic,
  );
  const ikm = await hkdf(authSecret, sharedSecret, keyInfo, 32);

  const salt = input.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(
    salt,
    ikm,
    encoder.encode("Content-Encoding: aes128gcm\0"),
    16,
  );
  const nonce = await hkdf(
    salt,
    ikm,
    encoder.encode("Content-Encoding: nonce\0"),
    12,
  );

  const aesKey = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, [
    "encrypt",
  ]);
  // 0x02 marks the last (only) record.
  const padded = concat(input.plaintext, new Uint8Array([0x02]));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aesKey, padded),
  );

  const header = new Uint8Array(16 + 4 + 1 + senderPublic.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, RECORD_SIZE);
  header[20] = senderPublic.length;
  header.set(senderPublic, 21);

  return concat(header, ciphertext);
}

async function importVapidPrivateKey(keys: VapidKeys): Promise<CryptoKey> {
  const publicKey = base64UrlDecode(keys.publicKey);
  if (publicKey.length !== 65 || publicKey[0] !== 0x04) {
    throw new Error("invalid_vapid_public_key");
  }
  return crypto.subtle.importKey(
    "jwk",
    {
      kty: "EC",
      crv: "P-256",
      d: keys.privateKey,
      x: base64UrlEncode(publicKey.slice(1, 33)),
      y: base64UrlEncode(publicKey.slice(33, 65)),
      ext: true,
    },
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
}

/** The Authorization header value for one endpoint (RFC 8292). */
export async function vapidAuthorization(input: {
  endpoint: string;
  keys: VapidKeys;
  now?: Date;
}): Promise<string> {
  const audience = new URL(input.endpoint).origin;
  const nowSeconds = Math.floor((input.now ?? new Date()).getTime() / 1000);
  const header = base64UrlEncode(
    encoder.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })),
  );
  const claims = base64UrlEncode(
    encoder.encode(
      JSON.stringify({
        aud: audience,
        exp: nowSeconds + 12 * 60 * 60,
        sub: input.keys.subject,
      }),
    ),
  );
  const signingInput = `${header}.${claims}`;
  const key = await importVapidPrivateKey(input.keys);
  // WebCrypto ECDSA signatures are raw r||s, which is what JWS ES256 wants.
  const signature = new Uint8Array(
    await crypto.subtle.sign(
      { name: "ECDSA", hash: "SHA-256" },
      key,
      encoder.encode(signingInput),
    ),
  );
  return `vapid t=${signingInput}.${base64UrlEncode(signature)}, k=${input.keys.publicKey}`;
}

export type WebPushMessage = {
  title: string;
  body: string;
  data: Record<string, string>;
};

export async function sendWebPush(input: {
  subscription: WebPushSubscription;
  message: WebPushMessage;
  keys: VapidKeys;
  /** Seconds the push service keeps it for an offline device. */
  ttlSeconds?: number;
  fetchImpl?: typeof fetch;
}): Promise<WebPushSendResult> {
  if (!isAllowedWebPushEndpoint(input.subscription.endpoint)) {
    return {
      ok: false,
      status: 0,
      invalidToken: true,
      detail: "endpoint_not_allowed",
    };
  }

  let body: Uint8Array<ArrayBuffer>;
  let authorization: string;
  try {
    body = await encryptWebPushPayload({
      subscription: input.subscription,
      plaintext: encoder.encode(JSON.stringify(input.message)),
    });
    authorization = await vapidAuthorization({
      endpoint: input.subscription.endpoint,
      keys: input.keys,
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "encrypt_failed";
    return {
      ok: false,
      status: 0,
      // A bad key on the subscription will never work; a bad VAPID key is ours.
      invalidToken: detail === "invalid_p256dh" || detail === "invalid_auth",
      detail,
    };
  }

  const response = await (input.fetchImpl ?? fetch)(input.subscription.endpoint, {
    method: "POST",
    headers: {
      Authorization: authorization,
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: String(input.ttlSeconds ?? 600),
      Urgency: "high",
    },
    body,
  });

  if (response.ok) {
    return { ok: true, status: response.status, invalidToken: false, detail: "" };
  }
  const text = (await response.text().catch(() => "")).slice(0, 200);
  return {
    ok: false,
    status: response.status,
    // 404/410: the subscription expired or the user unsubscribed.
    invalidToken: response.status === 404 || response.status === 410,
    detail: text || `http_${response.status}`,
  };
}
