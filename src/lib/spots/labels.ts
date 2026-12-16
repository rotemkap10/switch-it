import {
  LEAVE_DELAY_MAX_MINUTES,
  LEAVE_DELAY_MIN_MINUTES,
} from "@/lib/spots/constants";

/** Accessible / display label for the leave-delay slider value. */
export function leaveDelayValueText(minutes: number): string {
  if (minutes <= 0) {
    return "עכשיו";
  }
  if (minutes === 1) {
    return "בעוד דקה";
  }
  return `בעוד ${minutes} דקות`;
}

export const LEAVE_DELAY_RANGE = {
  min: LEAVE_DELAY_MIN_MINUTES,
  max: LEAVE_DELAY_MAX_MINUTES,
  step: 1,
} as const;
