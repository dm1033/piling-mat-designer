/**
 * Design status page.
 *
 * This route used to render a printable "Working Platform Design
 * Certificate" in the browser — a first-person certification statement over
 * a typed signature — for any design whose payment had completed. Nothing
 * was checked before it appeared, and the figures on it came from the
 * customer's own browser.
 *
 * It now reports the state of the design and nothing more. An official
 * document is the stored artefact of an approved revision, served by the
 * server; it is never composed here from mutable data.
 */
import { useEffect } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Link, useParams } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getLoginUrl } from "@/const";
import { ArrowLeft, Clock, FileSearch, Loader2 } from "lucide-react";

export default function Certificate() {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const params = useParams<{ id: string }>();
  const designId = parseInt(params.id || "0", 10);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      window.location.href = getLoginUrl();
    }
  }, [authLoading, isAuthenticated]);

  const designQuery = trpc.design.get.useQuery(
    { designId },
    { enabled: isAuthenticated && designId > 0 }
  );

  if (authLoading || designQuery.isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (designQuery.error || !designQuery.data) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-destructive font-semibold mb-2">Design not found</p>
          <p className="text-muted-foreground text-sm mb-4">
            {designQuery.error?.message || "This design may not exist or payment may not be completed."}
          </p>
          <Link href="/my-designs">
            <Button variant="outline">Back to My Designs</Button>
          </Link>
        </div>
      </div>
    );
  }

  const design = designQuery.data;
  const contact = design.certificate;
  const legacy = design.issueState === "legacy_unverified";

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="sticky top-0 z-50 bg-card/95 backdrop-blur border-b border-border">
        <div className="container flex items-center h-14">
          <Link href="/my-designs">
            <Button variant="ghost" size="sm" className="gap-1">
              <ArrowLeft className="w-4 h-4" /> My Designs
            </Button>
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center py-12 px-4">
        <Card className="max-w-lg w-full">
          <CardContent className="pt-8 pb-8 space-y-5" data-testid="design-status">
            <div className="w-16 h-16 rounded-full bg-warning/10 flex items-center justify-center mx-auto">
              {legacy ? <FileSearch className="w-8 h-8 text-warning" /> : <Clock className="w-8 h-8 text-warning" />}
            </div>

            <div className="text-center">
              <h1 className="font-heading text-2xl font-bold">
                {legacy ? "Record under review" : "Awaiting engineering review"}
              </h1>
              <p className="text-muted-foreground mt-2">
                {legacy
                  ? "This record was produced automatically when the design was bought. It is being reviewed by an engineer and should not be relied on until that review is confirmed."
                  : "Payment has been received. No design pack has been issued. A pack is issued only after an engineer has checked and approved the design."}
              </p>
            </div>

            <div className="bg-muted/50 rounded-xl p-5 space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Reference</span>
                <span className="font-mono font-bold">{design.certificateRef}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Project</span>
                <span className="font-medium text-right">{design.projectName || "—"}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Status</span>
                <span className="font-medium text-right">
                  {legacy ? "Under review — not confirmed" : "Paid — awaiting review — not issued"}
                </span>
              </div>
            </div>

            <p className="text-sm text-muted-foreground text-center">
              Do not build or accept plant onto a platform on the strength of an unreviewed calculation.
              Questions: {contact.designer},{" "}
              <a className="underline" href={`mailto:${contact.email}`}>{contact.email}</a>, {contact.phone}.
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
