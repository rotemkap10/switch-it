import {
  presentHandoffCompletionSuccess,
  type HandoffCompletionRole,
} from "@/lib/handoff/handoff-completion-success";
import {
  presentHandoffTerminalEnded,
  type HandoffTerminalEndedKind,
} from "@/lib/handoff/handoff-terminal-ended";
import { sensoryHandoffCompleted } from "@/lib/sensory/feedback";

export type ClaimOutcome = "completed" | HandoffTerminalEndedKind;

/**
 * How a claim ended, from its row. Null while it is still active.
 * `unattributedCancel` covers rows cancelled before cancelled_by existed.
 */
export function claimOutcomeFromRow(
  row: { status?: unknown; cancelled_by?: unknown } | null | undefined,
  unattributedCancel: "publisher_cancelled" | "seeker_released",
): ClaimOutcome | null {
  switch (row?.status) {
    case "completed":
      return "completed";
    case "expired":
      return "expired";
    case "cancelled":
      if (row.cancelled_by === "publisher") {
        return "publisher_cancelled";
      }
      if (row.cancelled_by === "seeker") {
        return "seeker_released";
      }
      return unattributedCancel;
    default:
      return null;
  }
}

/** Show the matching overlay. Each claim presents once per page load. */
export function presentClaimOutcome(input: {
  claimId: string;
  role: HandoffCompletionRole;
  outcome: ClaimOutcome;
}): void {
  const { claimId, role, outcome } = input;
  if (outcome === "completed") {
    if (presentHandoffCompletionSuccess({ claimId, role })) {
      sensoryHandoffCompleted(claimId);
    }
    return;
  }
  presentHandoffTerminalEnded({ id: claimId, role, kind: outcome });
}
