import { toast } from "sonner";
import { statusLabel, type ReviewState } from "@shared/review";
import { downloadBase64Pdf } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { getLoginUrl } from "@/const";
import { Calculator, BookOpen, Loader2, FileText, Clock, CheckCircle2, Download } from "lucide-react";

export default function Account() {
  const { user, isAuthenticated, loading: authLoading, logout } = useAuth();
  const signIn = trpc.auth.enabled.useQuery();

  // Fetch user's designs
  const designsQuery = trpc.design.list.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const countQuery = trpc.design.count.useQuery(undefined, {
    enabled: isAuthenticated,
  });

  if (authLoading || signIn.isLoading) {
    return (
      <div className="min-h-[55vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <section className="mx-auto max-w-xl p-6 py-14 space-y-5">
        <h1 className="text-3xl font-bold">My designs</h1>
        {signIn.data ? (
          <a className="tw-button" href={getLoginUrl()}>
            Sign in to view your designs
          </a>
        ) : (
          <p>
            Sign-in is currently unavailable. You can still check the review
            status with your reference and checkout email.
          </p>
        )}
        <Link className="block underline py-3" href="/status">
          Check review status
        </Link>
      </section>
    );
  }
  const designs = designsQuery.data || [];
  const totalDesigns = countQuery.data?.count || 0;

  return (
    <div className="min-h-[55vh] flex flex-col bg-background">
      <div className="flex-1 pb-16">
        <div className="container py-6 space-y-6">
          {/* Title & User Info */}
          <div className="flex items-start justify-between">
            <div>
              <h1 className="font-heading text-2xl sm:text-3xl font-bold">
                My Designs
              </h1>
              <p className="text-muted-foreground mt-1">
                {user?.name ? `${user.name} — ` : ""}
                {totalDesigns} paid submission{totalDesigns !== 1 ? "s" : ""}
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => logout()}>
              Sign Out
            </Button>
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Link href="/calculator">
              <Card className="cursor-pointer hover:shadow-md transition-shadow">
                <CardContent className="pt-4 pb-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Calculator className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="font-heading font-semibold text-sm">
                      New Design
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Start a new BRE470 calculation
                    </p>
                  </div>
                </CardContent>
              </Card>
            </Link>
            <Link href="/reference">
              <Card className="cursor-pointer hover:shadow-md transition-shadow">
                <CardContent className="pt-4 pb-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <BookOpen className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="font-heading font-semibold text-sm">
                      BRE470 Reference
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Design tables and guidance
                    </p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          </div>

          {/* Designs List */}
          {designsQuery.isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-primary mr-2" />
              <span className="text-muted-foreground">Loading designs...</span>
            </div>
          ) : designs.length === 0 ? (
            <Card>
              <CardContent className="pt-8 pb-8 text-center">
                <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                  <FileText className="w-8 h-8 text-muted-foreground" />
                </div>
                <h2 className="font-heading text-lg font-bold mb-2">
                  No designs yet
                </h2>
                <p className="text-muted-foreground mb-6 max-w-sm mx-auto">
                  Design free in the calculator, then submit for engineering
                  review to see it here.
                </p>
                <Button asChild size="lg" className="gap-2">
                  <Link href="/calculator">
                    <Calculator className="w-5 h-5" />
                    Start free calculation
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {designs.map(design => (
                <DesignCard key={design.id} design={design} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface DesignCardDesign {
  id: number;
  certificateRef: string;
  projectName: string | null;
  siteLocation: string | null;
  clientName: string | null;
  paymentStatus: string;
  reviewState: ReviewState;
  certificateIssued: boolean;
  createdAt: Date;
}

function DesignCard({ design }: { design: DesignCardDesign }) {
  const pack = trpc.design.downloadPack.useMutation({
    onSuccess: data => downloadBase64Pdf(data.base64, data.filename),
    onError: () => toast.error("Pack unavailable. Please contact the team."),
  });
  const isPaid = design.paymentStatus === "completed";

  const dateStr = new Date(design.createdAt).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <Card className={`${isPaid ? "border-success/30" : "border-warning/30"}`}>
      <CardContent className="pt-4 pb-4">
        <div className="flex flex-col md:flex-row items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                isPaid ? "bg-success/10" : "bg-warning/10"
              }`}
            >
              {isPaid ? (
                <CheckCircle2 className="w-5 h-5 text-success" />
              ) : (
                <Clock className="w-5 h-5 text-warning" />
              )}
            </div>
            <div className="min-w-0">
              <p className="font-heading font-semibold text-sm truncate">
                {design.projectName || "Untitled Project"}
              </p>
              <p className="font-mono text-xs text-primary mt-0.5">
                {design.certificateRef}
              </p>
              <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                <span>{dateStr}</span>
                {design.siteLocation && (
                  <>
                    <span>·</span>
                    <span className="truncate">{design.siteLocation}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-sm">
              {statusLabel(design.reviewState, design.paymentStatus)}
            </p>
            {design.reviewState === "ISSUED" && isPaid && (
              <Button
                disabled={pack.isPending}
                onClick={() => pack.mutate({ designId: design.id })}
              >
                <Download aria-hidden /> Download issued PDF
              </Button>
            )}
            {design.reviewState === "QUERIED" && (
              <Link href="/status" className="underline">
                View question and reply
              </Link>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
