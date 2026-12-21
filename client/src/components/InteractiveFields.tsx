import { useEffect, useState, type ReactNode } from "react";

// The server renders readable public pages before the interactive code loads.
// Prevent early typing from being discarded during hydration, and prevent a
// native form submit (which could put customer data in the URL) if JS fails.
export default function InteractiveFields({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return (
    <fieldset
      disabled={!ready}
      aria-busy={!ready}
      className={"min-w-0 " + (className || "")}
    >
      {children}
    </fieldset>
  );
}
