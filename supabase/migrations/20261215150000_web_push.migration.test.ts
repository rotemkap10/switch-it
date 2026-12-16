import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { isAllowedWebPushEndpoint } from "../functions/_shared/web-push";

const sql = readFileSync(resolve(__dirname, "20261215150000_web_push.sql"), "utf8");

function sqlEndpointRegex(): RegExp {
  const match = sql.match(/p_endpoint ~ '([^']+)'/);
  if (!match) {
    throw new Error("endpoint regex not found");
  }
  return new RegExp(match[1].replace(/\\\\/g, "\\"));
}

describe("20261215150000 web push", () => {
  it("adds web as a push platform with the browser's keys", () => {
    expect(sql).toContain("check (platform in ('ios', 'android', 'web'))");
    expect(sql).toContain("add column if not exists web_p256dh text");
    expect(sql).toContain("add column if not exists web_auth text");
  });

  it("validates web rows on the table itself, not only in the RPC", () => {
    expect(sql).toContain("add constraint push_devices_web_subscription_valid");
    expect(sql).toContain("public.is_allowed_web_push_endpoint(push_token)");
  });

  it("allows the same push services as the sender", () => {
    const regex = sqlEndpointRegex();
    for (const endpoint of [
      "https://fcm.googleapis.com/fcm/send/abc",
      "https://updates.push.services.mozilla.com/wpush/v2/abc",
      "https://web.push.apple.com/QH1abc",
      "https://wns2-par02p.notify.windows.com/w/?token=abc",
      "https://evil.example/fcm.googleapis.com",
      "https://fcm.googleapis.com.evil.example/x",
      "https://fcm.googleapis.com:8443/x",
      "http://fcm.googleapis.com/x",
    ]) {
      expect(regex.test(endpoint), endpoint).toBe(isAllowedWebPushEndpoint(endpoint));
    }
  });

  it("lets only signed-in users save their own subscription", () => {
    expect(sql).toContain("v_uid := auth.uid()");
    expect(sql).toContain(
      "revoke all on function public.upsert_web_push_subscription(text, text, text, text) from public, anon",
    );
    expect(sql).toContain(
      "grant execute on function public.upsert_web_push_subscription(text, text, text, text) to authenticated",
    );
    expect(sql).toContain("profiles.deleted_at is null");
  });
});
