import { beforeEach, describe, expect, it, vi } from "vitest";

const { createClientMock, getUserMock, invokeMock, signOutMock, redirectMock } =
  vi.hoisted(() => ({
    createClientMock: vi.fn(),
    getUserMock: vi.fn(),
    invokeMock: vi.fn(),
    signOutMock: vi.fn(),
    redirectMock: vi.fn((path: string) => {
      throw new Error(`NEXT_REDIRECT:${path}`);
    }),
  }));

vi.mock("next/navigation", () => ({ redirect: redirectMock }));
vi.mock("@/lib/supabase/server", () => ({ createClient: createClientMock }));

import { APP_ERROR_MESSAGES, NETWORK_APP_ERROR } from "@/lib/feedback/error-map";

import { deleteAccount } from "./account";

function functionError(status: number, body: unknown) {
  return {
    context: new Response(JSON.stringify(body), { status }),
  };
}

describe("deleteAccount", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getUserMock.mockResolvedValue({ data: { user: { id: "user-1" } } });
    signOutMock.mockResolvedValue({ error: null });
    createClientMock.mockResolvedValue({
      auth: { getUser: getUserMock, signOut: signOutMock },
      functions: { invoke: invokeMock },
    });
  });

  it("deletes, clears only this session and goes to the goodbye page", async () => {
    invokeMock.mockResolvedValue({ data: { ok: true }, error: null });
    await expect(deleteAccount()).rejects.toThrow(
      "NEXT_REDIRECT:/account-deleted",
    );
    expect(invokeMock).toHaveBeenCalledWith("delete-account", {
      body: { confirm: true },
    });
    expect(signOutMock).toHaveBeenCalledWith({ scope: "local" });
  });

  it("sends a signed-out user to login without calling the function", async () => {
    getUserMock.mockResolvedValue({ data: { user: null } });
    await expect(deleteAccount()).rejects.toThrow(
      "NEXT_REDIRECT:/login",
    );
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("explains an open handoff and keeps the session", async () => {
    invokeMock.mockResolvedValue({
      data: null,
      error: functionError(409, { error: "ACCOUNT_HAS_OPEN_HANDOFF" }),
    });
    await expect(deleteAccount()).resolves.toEqual({
      errorCode: "ACCOUNT_HAS_OPEN_HANDOFF",
      error: APP_ERROR_MESSAGES.ACCOUNT_HAS_OPEN_HANDOFF,
    });
    expect(signOutMock).not.toHaveBeenCalled();
  });

  it("reports a server failure", async () => {
    invokeMock.mockResolvedValue({
      data: null,
      error: functionError(503, { error: "ACCOUNT_DELETE_FAILED" }),
    });
    await expect(deleteAccount()).resolves.toEqual({
      errorCode: "ACCOUNT_DELETE_FAILED",
      error: APP_ERROR_MESSAGES.ACCOUNT_DELETE_FAILED,
    });
  });

  it("reports a network failure", async () => {
    invokeMock.mockResolvedValue({ data: null, error: new Error("Failed to fetch") });
    await expect(deleteAccount()).resolves.toEqual({
      errorCode: "NETWORK",
      error: NETWORK_APP_ERROR,
    });
  });
});
