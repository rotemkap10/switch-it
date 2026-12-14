import type { ReactNode } from "react";

import { UntranslatedContent } from "@/components/shell/UntranslatedContent";

export default function ResetPasswordLayout({ children }: { children: ReactNode }) {
  return <UntranslatedContent>{children}</UntranslatedContent>;
}
