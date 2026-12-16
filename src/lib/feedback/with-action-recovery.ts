import { unstable_rethrow } from "next/navigation";

import {
  APP_ERROR_MESSAGES,
  GENERIC_APP_ERROR,
  isNetworkishFailure,
} from "@/lib/feedback/error-map";
import { logRecoverableFailure } from "@/lib/feedback/log-recoverable-failure";
import { reportAppEvent } from "@/lib/monitoring/report-app-event";
import {
  isStaleClientBuildError,
  recoverFromStaleClientBuildOnce,
} from "@/lib/navigation/stale-client-build";

type RecoverableActionState = { error?: string; errorCode?: string };

/**
 * Client wrapper for Server Actions used with useActionState.
 *
 * runHandoffAction covers failures inside the action. This covers the request
 * itself: without it, a dropped connection or a new deployment rejects the
 * action and replaces the live handoff with the route error screen.
 * Every failed attempt is also reported, including expected refusals such as
 * CLAIM_TOO_FAR: they show where pilot users get stuck.
 */
export function withActionRecovery<State extends RecoverableActionState>(
  operation: string,
  action: (prevState: State, formData: FormData) => Promise<State>,
): (prevState: State, formData: FormData) => Promise<State> {
  return async (prevState, formData) => {
    const report = (failure: RecoverableActionState) => {
      const claimId = formData.get("claim_id");
      reportAppEvent({
        kind: "action_failed",
        name: operation,
        code: failure.errorCode ?? "VALIDATION",
        claimId: typeof claimId === "string" ? claimId : undefined,
      });
    };

    try {
      const result = await action(prevState, formData);
      if (result.error) {
        report(result);
      }
      return result;
    } catch (error) {
      // redirect() from the action rejects the client promise by design.
      unstable_rethrow(error);

      let failure: RecoverableActionState;
      const stale = isStaleClientBuildError(error);
      if (stale) {
        failure = {
          error: APP_ERROR_MESSAGES.APP_UPDATED,
          errorCode: "APP_UPDATED",
        };
      } else if (
        error instanceof Error &&
        isNetworkishFailure({ message: error.message })
      ) {
        failure = { error: APP_ERROR_MESSAGES.NETWORK, errorCode: "NETWORK" };
      } else {
        failure = { error: GENERIC_APP_ERROR, errorCode: "UNKNOWN" };
      }

      logRecoverableFailure("action-request", {
        operation,
        phase: "mutation",
        code: failure.errorCode,
      });
      report(failure);
      if (stale) {
        recoverFromStaleClientBuildOnce();
      }
      return failure as State;
    }
  };
}
