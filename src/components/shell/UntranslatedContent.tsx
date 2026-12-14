import type { ReactNode } from "react";

/**
 * Keeps a screen that is still in English left-to-right inside the Hebrew app.
 * Remove the wrapper when the screen is translated.
 */
export function UntranslatedContent({ children }: { children: ReactNode }) {
  return (
    <div lang="en" dir="ltr" className="contents">
      {children}
    </div>
  );
}
