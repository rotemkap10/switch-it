import { describe, expect, it, vi } from "vitest";

import {
  handleDeleteAccount,
  type DeleteAccountDeps,
} from "../_shared/delete-account-handler";

function request(body: unknown, auth = "Bearer token", method = "POST") {
  return new Request("https://example.test/delete-account", {
    method,
    headers: { Authorization: auth, "Content-Type": "application/json" },
    body: method === "POST" ? JSON.stringify(body) : undefined,
  });
}

function deps(overrides: Partial<DeleteAccountDeps> = {}) {
  return {
    getUserId: vi.fn(async () => "user-1"),
    anonymize: vi.fn(async () => ({ ok: true as const })),
    removeStoredFiles: vi.fn(async () => {}),
    deleteAuthUser: vi.fn(async () => true),
    ...overrides,
  } satisfies DeleteAccountDeps;
}

async function body(response: Response) {
  return (await response.json()) as Record<string, unknown>;
}

describe("delete-account", () => {
  it("anonymizes and then deletes the caller", async () => {
    const d = deps();
    const response = await handleDeleteAccount(request({ confirm: true }), d);
    expect(response.status).toBe(200);
    expect(await body(response)).toEqual({ ok: true });
    expect(d.anonymize).toHaveBeenCalledWith("user-1");
    expect(d.deleteAuthUser).toHaveBeenCalledWith("user-1");
    expect(d.anonymize.mock.invocationCallOrder[0]).toBeLessThan(
      d.deleteAuthUser.mock.invocationCallOrder[0],
    );
  });

  it("rejects a request without a valid user", async () => {
    const d = deps({ getUserId: vi.fn(async () => null) });
    expect((await handleDeleteAccount(request({ confirm: true }), d)).status).toBe(401);
    expect(
      (await handleDeleteAccount(request({ confirm: true }, ""), deps())).status,
    ).toBe(401);
    expect(d.anonymize).not.toHaveBeenCalled();
  });

  it("needs an explicit confirmation", async () => {
    for (const payload of [{}, { confirm: "true" }, null]) {
      const d = deps();
      const response = await handleDeleteAccount(request(payload), d);
      expect(response.status).toBe(400);
      expect(d.anonymize).not.toHaveBeenCalled();
    }
  });

  it("refuses while a handoff is open and keeps the user", async () => {
    const d = deps({
      anonymize: vi.fn(async () => ({
        ok: false as const,
        code: "ACCOUNT_HAS_OPEN_HANDOFF" as const,
      })),
    });
    const response = await handleDeleteAccount(request({ confirm: true }), d);
    expect(response.status).toBe(409);
    expect(await body(response)).toEqual({ error: "ACCOUNT_HAS_OPEN_HANDOFF" });
    expect(d.deleteAuthUser).not.toHaveBeenCalled();
  });

  it("does not delete the user when anonymizing fails", async () => {
    const d = deps({
      anonymize: vi.fn(async () => ({ ok: false as const, code: "FAILED" as const })),
    });
    const response = await handleDeleteAccount(request({ confirm: true }), d);
    expect(response.status).toBe(500);
    expect(d.deleteAuthUser).not.toHaveBeenCalled();
  });

  it("still deletes when removing stored files fails", async () => {
    const d = deps({
      removeStoredFiles: vi.fn(async () => {
        throw new Error("bucket missing");
      }),
    });
    expect((await handleDeleteAccount(request({ confirm: true }), d)).status).toBe(200);
    expect(d.deleteAuthUser).toHaveBeenCalled();
  });

  it("reports a failed auth delete so the app can retry", async () => {
    const d = deps({ deleteAuthUser: vi.fn(async () => false) });
    const response = await handleDeleteAccount(request({ confirm: true }), d);
    expect(response.status).toBe(503);
    expect(await body(response)).toEqual({ error: "ACCOUNT_DELETE_FAILED" });
  });

  it("answers CORS preflight and refuses other methods", async () => {
    expect((await handleDeleteAccount(request(null, "", "OPTIONS"), deps())).status).toBe(200);
    expect((await handleDeleteAccount(request(null, "", "GET"), deps())).status).toBe(405);
  });
});
