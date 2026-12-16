import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CarImagesDevGrid } from "@/app/dev/car-images/CarImagesDevGrid";

export const metadata: Metadata = {
  title: "CarImages PoC",
  robots: { index: false, follow: false },
};

export default function CarImagesDevPage() {
  // Development harness only: it spends CarImages quota without sign-in.
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return <CarImagesDevGrid />;
}
