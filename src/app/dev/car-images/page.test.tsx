import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/dev/car-images/CarImagesDevGrid", () => ({
  CarImagesDevGrid: () => null,
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

import CarImagesDevPage from "@/app/dev/car-images/page";

describe("/dev/car-images", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is a 404 in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(() => CarImagesDevPage()).toThrow("NOT_FOUND");
  });

  it("renders outside production", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(() => CarImagesDevPage()).not.toThrow();
  });
});
