import { unstable_rethrow } from "next/navigation";

import {
  APP_ERROR_MESSAGES,
  GENERIC_APP_ERROR,
  isNetworkishFailure,
} from "@/lib/feedback/error-map";
import { logRecoverableFailure } from "@/lib/feedback/log-recoverable-failure";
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
 */
export function withActionRecovery<State extends RecoverableActionState>(
  operation: string,
  action: (prevState: State, formData: FormData) => Promise<State>,
): (prevState: State, formData: FormData) => Promise<State> {
  return async (prevState, formData) => {
    try {
      return await action(prevState, formData);
    } catch (error) {
      // redirect() from the action rejects the client promise by design.
      unstable_rethrow(error);

      let failure: RecoverableActionState;
      if (isStaleClientBuildError(error)) {
        recoverFromStaleClientBuildOnce();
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
      return failure as State;
    }
  };
}
