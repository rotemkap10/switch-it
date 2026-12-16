// Prints a new VAPID key pair for Web Push and a secret for the push
// dispatcher. Run once; keep the output private. Changing the keys later
// makes every browser subscribe again the next time the app opens.
//
//   node scripts/generate-web-push-keys.mjs
import { generateKeyPairSync, randomBytes } from "node:crypto";

const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const pub = publicKey.export({ format: "jwk" });
const priv = privateKey.export({ format: "jwk" });

const raw = Buffer.concat([
  Buffer.from([0x04]),
  Buffer.from(pub.x, "base64url"),
  Buffer.from(pub.y, "base64url"),
]).toString("base64url");

console.log(`WEB_PUSH_VAPID_PUBLIC_KEY=${raw}`);
console.log(`WEB_PUSH_VAPID_PRIVATE_KEY=${priv.d}`);
console.log(`HANDOFF_PUSH_SECRET=${randomBytes(32).toString("base64url")}`);
console.log("");
console.log("Vercel (same public key):");
console.log(`NEXT_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY=${raw}`);
