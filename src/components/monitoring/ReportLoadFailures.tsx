"use client";

import { useEffect } from "react";

import { reportAppEvent } from "@/lib/monitoring/report-app-event";

/** Reports data the server render could not load. Renders nothing. */
export function ReportLoadFailures({
  failures,
}: {
  failures: Record<string, boolean>;
}) {
  const failed = Object.keys(failures)
    .filter((name) => failures[name])
    .join(",");

  useEffect(() => {
    for (const name of failed ? failed.split(",") : []) {
      reportAppEvent({ kind: "load_failed", name }, { oncePerPageLoad: true });
    }
  }, [failed]);

  return null;
}
