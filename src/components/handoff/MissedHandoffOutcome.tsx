"use client";

import { useEffect } from "react";

import {
  claimOutcomeFromRow,
  presentClaimOutcome,
} from "@/lib/handoff/claim-outcome";
import type { HandoffCompletionRole } from "@/lib/handoff/handoff-completion-success";
import {
  readLastActiveClaim,
  rememberActiveClaim,
} from "@/lib/handoff/last-active-claim";
import { createClient } from "@/lib/supabase/client";

type MissedHandoffOutcomeProps = {
  role: HandoffCompletionRole;
  userId: string;
  /** Active claim from the server render; null once it has ended. */
  activeClaimId: string | null;
};

/**
 * Tells the user how a handoff ended when the Realtime event never arrived
 * (phone was in Waze, screen locked, page evicted). When the server stops
 * reporting the claim, read its final status and show the normal overlay.
 * If Realtime already showed it, presenting again is a no-op.
 */
export function MissedHandoffOutcome({
  role,
  userId,
  activeClaimId,
}: MissedHandoffOutcomeProps) {
  useEffect(() => {
    if (activeClaimId) {
      rememberActiveClaim(role, userId, activeClaimId);
      return;
    }

    const claimId = readLastActiveClaim(role, userId);
    if (!claimId) {
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const { data } = await createClient()
          .from("claims")
          .select("status, cancelled_by")
          .eq("id", claimId)
          .maybeSingle();
        // No outcome means the server render failed to load an active claim,
        // not that it ended. The record stays for the next change.
        const outcome = claimOutcomeFromRow(
          data,
          role === "seeker" ? "publisher_cancelled" : "seeker_released",
        );
        if (cancelled || !outcome) {
          return;
        }
        presentClaimOutcome({ claimId, role, outcome });
      } catch {
        // Offline: the record stays for the next visit.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [role, userId, activeClaimId]);

  return null;
}
