import { isNativeHandoffPlatform } from "@/lib/location/is-native-handoff-platform";

export const WEB_HANDOFF_LOCATION_DISCLOSURE =
  "המיקום שלכם ישותף בזמן הנסיעה לחניה, כדי שהנהג השני יידע מתי אתם מתקרבים. השיתוף נעצר אם יוצאים מ-Switch It.";

export const NATIVE_HANDOFF_LOCATION_DISCLOSURE =
  "המיקום שלכם ישותף בזמן הנסיעה לחניה, כדי שהנהג השני יידע מתי אתם מתקרבים.";

export function getHandoffLocationDisclosure(): string {
  return isNativeHandoffPlatform()
    ? NATIVE_HANDOFF_LOCATION_DISCLOSURE
    : WEB_HANDOFF_LOCATION_DISCLOSURE;
}

export const ANDROID_HANDOFF_NOTIFICATION_TITLE = "Switch It";
export const ANDROID_HANDOFF_NOTIFICATION_TEXT =
  "המיקום משותף במהלך מסירת החניה";
