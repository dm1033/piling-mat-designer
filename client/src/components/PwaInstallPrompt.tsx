import { useState, useEffect } from "react";
import { Download } from "lucide-react";
interface InstallEvent extends Event {
  prompt(): Promise<void>;
}

// Leave focus and the result bar undisturbed. Offer installation in the
// footer only on browsers that report it is available.
export default function PwaInstallPrompt() {
  const [event, setEvent] = useState<InstallEvent | null>(null);
  useEffect(() => {
    function capture(e: Event) {
      e.preventDefault();
      setEvent(e as InstallEvent);
    }
    window.addEventListener("beforeinstallprompt", capture);
    return () => window.removeEventListener("beforeinstallprompt", capture);
  }, []);
  if (!event) return null;
  return (
    <button
      className="foot-install"
      onClick={() => {
        void event.prompt();
        setEvent(null);
      }}
    >
      <Download size={16} aria-hidden />
      Install calculator
    </button>
  );
}
