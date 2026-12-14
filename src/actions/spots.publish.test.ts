import { beforeEach, describe, expect, it, vi } from "vitest";

const { rpcMock, fromMock, redirectMock, vehicleCheckMock } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
  fromMock: vi.fn(),
  redirectMock: vi.fn(),
  vehicleCheckMock: vi.fn(),
}));

vi.mock("@/lib/auth/require-user", () => ({
  requireUser: async () => ({
    supabase: { rpc: rpcMock, from: fromMock },
    user: { id: "owner-1" },
  }),
}));
vi.mock("@/lib/auth/vehicle-access", () => ({
  assertVehicleProfileCompleteForMutation: vehicleCheckMock,
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: redirectMock,
  unstable_rethrow: vi.fn(),
}));

import { publishSpot } from "@/actions/spots";

function form(minutes = "5") {
  const formData = new FormData();
  formData.set("latitude", "32.08");
  formData.set("longitude", "34.78");
  formData.set("address", "Dizengoff 1");
  formData.set("available_in_minutes", minutes);
  return formData;
}

describe("publishSpot", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vehicleCheckMock.mockResolvedValue({ ok: true });
  });

  it("publishes through the RPC with a delay and no direct table write", async () => {
    rpcMock.mockResolvedValue({ data: [{ spot_id: "spot-1" }], error: null });

    await publishSpot({}, form());

    expect(rpcMock).toHaveBeenCalledWith("publish_spot", {
      p_latitude: 32.08,
      p_longitude: 34.78,
      p_address: "Dizengoff 1",
      p_available_in_minutes: 5,
    });
    expect(fromMock).not.toHaveBeenCalled();
    expect(redirectMock).toHaveBeenCalledTimes(1);
  });

  it("maps an existing open spot and does not redirect", async () => {
    rpcMock.mockResolvedValue({
      data: null,
      error: { code: "P0001", message: "OPEN_SPOT_EXISTS" },
    });

    const result = await publishSpot({}, form());

    expect(result.errorCode).toBe("OPEN_SPOT_EXISTS");
    expect(redirectMock).not.toHaveBeenCalled();
  });

  it("rejects a delay above the limit before calling the database", async () => {
    const result = await publishSpot({}, form("11"));

    expect(result.fieldErrors?.available_in_minutes).toBeDefined();
    expect(rpcMock).not.toHaveBeenCalled();
  });
});
