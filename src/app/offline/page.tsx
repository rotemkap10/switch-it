import { OfflineRetryButton } from "@/components/pwa/OfflineRetryButton";
import { InitialShellReadyMarker } from "@/components/shell/InitialShellReadyMarker";

export const metadata = {
  title: "אין חיבור — Switch It",
};

export default function OfflinePage() {
  return (
    <main className="offline-page motion-fade-slide-up">
      <InitialShellReadyMarker />
      <div className="offline-page__card">
        <h1 className="offline-page__title">אין חיבור לאינטרנט</h1>
        <p className="offline-page__body">
          התחברו לרשת כדי להמשיך לחפש או לשתף חניה.
        </p>
        <p className="offline-page__hint text-sm text-muted">
          צריך חיבור כדי לקבל עדכוני חניה בזמן אמת.
        </p>
        <OfflineRetryButton />
      </div>
    </main>
  );
}
