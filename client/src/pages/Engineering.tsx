/**
 * Engineering sign-off.
 *
 * For people who hold a designer, checker or approver grant, and for admins
 * (who can record grants and read the records, but cannot sign anything
 * because they are admins).
 *
 * This page shows what the server holds and sends the user's decision back
 * with the hashes of the revision they were looking at. Every rule about who
 * may sign what is enforced on the server; nothing here is a control.
 *
 * There is no issue button. Issuance is held (server/issuance-hold.ts).
 */
import { useState } from "react";
import { Link } from "wouter";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { getLoginUrl } from "@/const";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Loader2, ShieldAlert } from "lucide-react";

type Role = "designer" | "checker" | "approver";

const STATE_LABEL: Record<string, string> = {
  no_revision: "No revision on record",
  awaiting_designer: "Awaiting designer",
  awaiting_checker: "Awaiting checker",
  awaiting_approver: "Awaiting approver",
  approved: "Signed by all three — not issued (issuance held)",
  rejected: "Rejected — needs a new revision",
};

const short = (hash: string) => `${hash.slice(0, 12)}…${hash.slice(-6)}`;
const when = (iso: string) => `${iso.slice(0, 16).replace("T", " ")} UTC`;

const selectClass = "h-9 rounded-md border border-input bg-background px-2 text-sm";

export default function Engineering() {
  const { user, loading } = useAuth();
  const [designId, setDesignId] = useState<number | null>(null);
  const grants = trpc.engineering.myGrants.useQuery(undefined, { enabled: Boolean(user) });

  if (loading || (user && grants.isLoading)) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }
  if (!user) {
    return (
      <Shell>
        <p className="text-sm text-muted-foreground">Sign in to continue.</p>
        <Button onClick={() => (window.location.href = getLoginUrl())}>Sign in</Button>
      </Shell>
    );
  }

  const myGrants = grants.data ?? [];
  const isAdmin = user.role === "admin";
  if (myGrants.length === 0 && !isAdmin) {
    return (
      <Shell>
        <p className="text-sm text-muted-foreground" data-testid="no-access">
          This area is for engineers who hold a designer, checker or approver grant. Your account holds none.
        </p>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="rounded-md border border-warning/40 bg-warning/10 p-3 text-sm flex gap-2" data-testid="hold-notice">
        <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" />
        <span>
          Issuance is held. Designs can be reviewed and signed here, but no design pack can be issued until the hold is
          lifted. The calculation method has not been verified against BR 470.
        </span>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Your grants</CardTitle>
        </CardHeader>
        <CardContent className="text-sm space-y-1" data-testid="my-grants">
          {myGrants.length === 0 && (
            <p className="text-muted-foreground">
              None. You are an admin: you can record grants and read the records below, but you cannot sign a design.
            </p>
          )}
          {myGrants.map(g => (
            <p key={g.id}>
              <Badge variant="outline" className="mr-2 capitalize">{g.role}</Badge>
              up to category {g.maxCategory} — {g.organisation}
            </p>
          ))}
        </CardContent>
      </Card>

      {designId === null ? (
        <Queue onOpen={setDesignId} />
      ) : (
        <DesignReview designId={designId} roles={myGrants.map(g => g.role as Role)} onBack={() => setDesignId(null)} />
      )}

      {isAdmin && designId === null && <AdminPanel adminId={user.id} />}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 bg-card/95 backdrop-blur border-b border-border">
        <div className="container flex items-center h-14 gap-3">
          <Link href="/">
            <Button variant="ghost" size="sm" className="gap-1">
              <ArrowLeft className="w-4 h-4" /> Home
            </Button>
          </Link>
          <h1 className="font-heading font-semibold">Engineering sign-off</h1>
        </div>
      </header>
      <main className="container py-6 space-y-6 max-w-4xl">{children}</main>
    </div>
  );
}

function Queue({ onOpen }: { onOpen: (id: number) => void }) {
  const queue = trpc.engineering.queue.useQuery();
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Paid designs</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2" data-testid="queue">
        {queue.isLoading && <Loader2 className="w-5 h-5 animate-spin" />}
        {queue.error && <p className="text-sm text-destructive">{queue.error.message}</p>}
        {queue.data?.length === 0 && <p className="text-sm text-muted-foreground">No paid designs.</p>}
        {queue.data?.map(d => (
          <div key={d.designId} className="flex flex-wrap items-center justify-between gap-2 border rounded-md p-3">
            <div className="min-w-0">
              <p className="font-mono text-sm">{d.certificateRef}</p>
              <p className="text-sm text-muted-foreground truncate">{d.projectName || "Untitled"}</p>
              <p className="text-xs mt-1">
                {STATE_LABEL[d.reviewState] ?? d.reviewState}
                {d.legacyUnverified && " · certificate generated on payment before review existed (unverified)"}
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={() => onOpen(d.designId)} data-testid={`open-${d.designId}`}>Open</Button>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function DesignReview({ designId, roles, onBack }: { designId: number; roles: Role[]; onBack: () => void }) {
  const utils = trpc.useUtils();
  const revisions = trpc.engineering.revisions.useQuery({ designId });
  const audit = trpc.engineering.audit.forDesign.useQuery({ designId });
  const refresh = () => {
    utils.engineering.revisions.invalidate({ designId });
    utils.engineering.audit.forDesign.invalidate({ designId });
    utils.engineering.queue.invalidate();
  };

  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={onBack} className="gap-1">
        <ArrowLeft className="w-4 h-4" /> All designs
      </Button>
      {revisions.isLoading && <Loader2 className="w-5 h-5 animate-spin" />}
      {revisions.error && <p className="text-sm text-destructive">{revisions.error.message}</p>}
      {revisions.data?.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No revision is recorded for this design, so there is nothing that can be signed.
        </p>
      )}

      {[...(revisions.data ?? [])].reverse().map(v => {
        const inputs = JSON.parse(v.revision.canonicalInputs) as Record<string, unknown>;
        const result = JSON.parse(v.revision.canonicalResult) as { designThicknessMm?: number; status?: string; summary?: string };
        return (
          <Card key={v.revision.id} className={v.isCurrent ? "" : "opacity-60"} data-testid={`revision-${v.revision.revisionNo}`}>
            <CardHeader>
              <CardTitle className="text-base flex flex-wrap items-center gap-2">
                Revision P{v.revision.revisionNo}
                <Badge variant={v.isCurrent ? "default" : "outline"}>{v.isCurrent ? "Current" : "Superseded"}</Badge>
                <span className="text-sm font-normal text-muted-foreground">{STATE_LABEL[v.reviewState]}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="text-muted-foreground">
                {v.revision.reason} — recorded {when(v.revision.createdAt)} — code {v.revision.engineVersion}
              </p>
              <div className="grid sm:grid-cols-2 gap-x-6 gap-y-1">
                {Object.entries(inputs).map(([k, val]) => (
                  <div key={k} className="flex justify-between gap-3 border-b border-border/50 py-0.5">
                    <span className="text-muted-foreground">{k}</span>
                    <span className="font-mono">{String(val)}</span>
                  </div>
                ))}
              </div>
              <p>
                Calculated thickness <strong>{result.designThicknessMm} mm</strong> (engine status {result.status}).{" "}
                <span className="text-muted-foreground">{result.summary}</span>
              </p>
              <p className="font-mono text-[11px] text-muted-foreground break-all">
                inputs {v.revision.inputHash}
                <br />
                result {v.revision.resultHash}
              </p>

              {v.signoffs.length > 0 && (
                <div className="space-y-1" data-testid="signoffs">
                  {v.signoffs.map(s => (
                    <p key={s.id}>
                      <Badge variant={s.decision === "accepted" ? "outline" : "destructive"} className="mr-2 capitalize">
                        {s.role} {s.decision}
                      </Badge>
                      {s.signerName}, {s.organisation} — category {s.checkCategory} — {when(s.signedAt)}
                      {s.comment ? ` — “${s.comment}”` : ""}
                    </p>
                  ))}
                </div>
              )}

              {v.isCurrent && roles.length > 0 && v.reviewState !== "approved" && v.reviewState !== "rejected" && (
                <SignForm
                  designId={designId}
                  revisionNo={v.revision.revisionNo}
                  inputHash={v.revision.inputHash}
                  resultHash={v.revision.resultHash}
                  roles={roles}
                  designerCategory={v.signoffs.find(s => s.role === "designer")?.checkCategory}
                  onDone={refresh}
                />
              )}
              {v.isCurrent && roles.includes("designer") && (
                <ReviseForm designId={designId} current={inputs} onDone={refresh} />
              )}
            </CardContent>
          </Card>
        );
      })}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Record for this design</CardTitle>
        </CardHeader>
        <CardContent className="text-xs space-y-1 font-mono" data-testid="audit">
          {audit.data?.map(e => (
            <p key={e.id}>
              #{e.seq} {when(e.at)} — {e.actorLabel} — {e.action}
              {e.decision ? ` (${e.decision})` : ""} — {short(e.hash)}
            </p>
          ))}
          {audit.data?.length === 0 && <p className="text-muted-foreground">Nothing recorded yet.</p>}
        </CardContent>
      </Card>
    </div>
  );
}

function SignForm(props: {
  designId: number;
  revisionNo: number;
  inputHash: string;
  resultHash: string;
  roles: Role[];
  designerCategory: number | undefined;
  onDone: () => void;
}) {
  const [role, setRole] = useState<Role>(props.roles[0]);
  const [category, setCategory] = useState(props.designerCategory ?? 1);
  const [comment, setComment] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const sign = trpc.engineering.sign.useMutation({
    onSuccess: s => {
      toast.success(`Recorded: ${s.role} ${s.decision}`);
      setComment("");
      setConfirmed(false);
      props.onDone();
    },
    onError: e => {
      toast.error(e.message);
      props.onDone(); // a refused attempt is recorded too
    },
  });
  const effectiveCategory = role === "designer" ? category : (props.designerCategory ?? category);
  const submit = (decision: "accepted" | "rejected") =>
    sign.mutate({
      designId: props.designId,
      revisionNo: props.revisionNo,
      role,
      decision,
      checkCategory: effectiveCategory,
      inputHash: props.inputHash,
      resultHash: props.resultHash,
      comment: comment.trim() || undefined,
    });

  return (
    <div className="border rounded-md p-3 space-y-3 bg-muted/30" data-testid="sign-form">
      <p className="font-medium">Record your decision on this revision</p>
      <div className="flex flex-wrap gap-3 items-center">
        <label className="flex items-center gap-2">
          Signing as
          <select className={selectClass} value={role} onChange={e => setRole(e.target.value as Role)} data-testid="sign-role">
            {props.roles.map(r => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          Check category
          <select
            className={selectClass}
            value={effectiveCategory}
            disabled={role !== "designer"}
            onChange={e => setCategory(Number(e.target.value))}
            data-testid="sign-category"
          >
            {[0, 1, 2, 3].map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>
      <Textarea
        placeholder="Comment (required if rejecting)"
        value={comment}
        onChange={e => setComment(e.target.value)}
        data-testid="sign-comment"
      />
      <label className="flex items-start gap-2">
        <input type="checkbox" className="mt-1" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} data-testid="sign-confirm" />
        <span>
          I have reviewed the inputs and result shown above for revision P{props.revisionNo} (inputs {short(props.inputHash)},
          result {short(props.resultHash)}) and this decision is my own.
        </span>
      </label>
      <div className="flex gap-2">
        <Button size="sm" disabled={!confirmed || sign.isPending} onClick={() => submit("accepted")} data-testid="sign-accept">
          Sign as {role}
        </Button>
        <Button size="sm" variant="destructive" disabled={!confirmed || sign.isPending || !comment.trim()} onClick={() => submit("rejected")} data-testid="sign-reject">
          Reject
        </Button>
      </div>
    </div>
  );
}

function ReviseForm({ designId, current, onDone }: { designId: number; current: Record<string, unknown>; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(() => JSON.stringify(current, null, 2));
  const [reason, setReason] = useState("");
  const create = trpc.engineering.createRevision.useMutation({
    onSuccess: r => {
      toast.success(`Revision P${r.revisionNo} recorded. Earlier sign-offs do not carry forward.`);
      setOpen(false);
      setReason("");
      onDone();
    },
    onError: e => toast.error(e.message),
  });
  if (!open) {
    return (
      <Button size="sm" variant="outline" onClick={() => setOpen(true)} data-testid="revise-open">
        Revise inputs (new revision)
      </Button>
    );
  }
  const submit = () => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      toast.error("The inputs are not valid JSON.");
      return;
    }
    create.mutate({ designId, calculationInputs: parsed, reason });
  };
  return (
    <div className="border rounded-md p-3 space-y-2" data-testid="revise-form">
      <p className="font-medium">New revision</p>
      <p className="text-muted-foreground">
        The server recalculates from these inputs and refuses anything outside the tool&apos;s scope. The new revision
        supersedes this one and starts with no sign-offs.
      </p>
      <Textarea className="font-mono text-xs min-h-48" value={text} onChange={e => setText(e.target.value)} data-testid="revise-inputs" />
      <Input placeholder="Reason for the revision" value={reason} onChange={e => setReason(e.target.value)} data-testid="revise-reason" />
      <div className="flex gap-2">
        <Button size="sm" disabled={!reason.trim() || create.isPending} onClick={submit} data-testid="revise-submit">
          Record revision
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </div>
  );
}

function AdminPanel({ adminId }: { adminId: number }) {
  const utils = trpc.useUtils();
  const grants = trpc.engineering.grants.list.useQuery();
  const people = trpc.admin.users.useQuery();
  const chain = trpc.engineering.audit.verify.useQuery();
  const legacy = trpc.engineering.legacyCertificates.useQuery();

  const [userId, setUserId] = useState<number | "">("");
  const [role, setRole] = useState<Role>("designer");
  const [maxCategory, setMaxCategory] = useState(1);
  const [organisation, setOrganisation] = useState("");
  const [basis, setBasis] = useState("");

  const done = () => {
    utils.engineering.grants.list.invalidate();
    utils.engineering.audit.verify.invalidate();
  };
  const record = trpc.engineering.grants.record.useMutation({
    onSuccess: () => {
      toast.success("Grant recorded");
      setBasis("");
      done();
    },
    onError: e => toast.error(e.message),
  });
  const revoke = trpc.engineering.grants.revoke.useMutation({
    onSuccess: () => {
      toast.success("Grant revoked");
      done();
    },
    onError: e => toast.error(e.message),
  });

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Engineering grants</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm" data-testid="grants-admin">
          <p className="text-muted-foreground">
            A grant records that a named person may sign in a role, up to a check category, and on what basis. You
            cannot record one for yourself.
          </p>
          <div className="space-y-2">
            {grants.data?.map(g => (
              <div key={g.id} className={`flex flex-wrap justify-between gap-2 border rounded-md p-2 ${g.revokedAt ? "opacity-50" : ""}`}>
                <div>
                  <p>
                    <Badge variant="outline" className="mr-2 capitalize">{g.role}</Badge>
                    {g.user?.name || `user ${g.userId}`} — up to category {g.maxCategory} — {g.organisation}
                  </p>
                  <p className="text-xs text-muted-foreground">{g.competenceBasis}</p>
                  {g.revokedAt && <p className="text-xs">Revoked {when(g.revokedAt)}: {g.revokeReason}</p>}
                </div>
                {!g.revokedAt && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const reason = window.prompt("Reason for revoking this grant");
                      if (reason?.trim()) revoke.mutate({ grantId: g.id, reason });
                    }}
                  >
                    Revoke
                  </Button>
                )}
              </div>
            ))}
            {grants.data?.length === 0 && <p className="text-muted-foreground">No grants recorded. Nobody can sign a design.</p>}
          </div>

          <div className="border rounded-md p-3 space-y-2">
            <p className="font-medium">Record a grant</p>
            <div className="flex flex-wrap gap-2">
              <select className={selectClass} value={userId} onChange={e => setUserId(e.target.value ? Number(e.target.value) : "")} data-testid="grant-user">
                <option value="">Person…</option>
                {people.data?.filter(p => p.id !== adminId).map(p => (
                  <option key={p.id} value={p.id}>{p.name || p.email || `user ${p.id}`}</option>
                ))}
              </select>
              <select className={selectClass} value={role} onChange={e => setRole(e.target.value as Role)} data-testid="grant-role">
                <option value="designer">designer</option>
                <option value="checker">checker</option>
                <option value="approver">approver</option>
              </select>
              <select className={selectClass} value={maxCategory} onChange={e => setMaxCategory(Number(e.target.value))} data-testid="grant-category">
                {[0, 1, 2, 3].map(c => (
                  <option key={c} value={c}>up to category {c}</option>
                ))}
              </select>
            </div>
            <Input placeholder="Organisation (employer)" value={organisation} onChange={e => setOrganisation(e.target.value)} data-testid="grant-organisation" />
            <Textarea placeholder="Qualifications and experience this grant relies on" value={basis} onChange={e => setBasis(e.target.value)} data-testid="grant-basis" />
            <Button
              size="sm"
              disabled={userId === "" || !organisation.trim() || basis.trim().length < 10 || record.isPending}
              onClick={() => userId !== "" && record.mutate({ userId, role, maxCategory, organisation, competenceBasis: basis })}
              data-testid="grant-record"
            >
              Record grant
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Audit trail</CardTitle>
        </CardHeader>
        <CardContent className="text-sm" data-testid="chain-status">
          {chain.data?.ok && (
            <p>
              Intact: {chain.data.events} events. Head <span className="font-mono text-xs break-all">{chain.data.headHash}</span>
            </p>
          )}
          {chain.data && !chain.data.ok && (
            <p className="text-destructive font-medium">
              BROKEN at event {chain.data.firstBadSeq}: {chain.data.problem}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Certificates generated on payment, before review existed</CardTitle>
        </CardHeader>
        <CardContent className="text-sm space-y-2" data-testid="legacy">
          <p className="text-muted-foreground">
            Each was produced automatically when the customer paid, with no engineering check. All are unverified. The
            screen result is today&apos;s software screen run over the stored inputs, to help decide which to look at
            first. It is not a design check.
          </p>
          {legacy.data?.length === 0 && <p>None on record.</p>}
          {legacy.data?.map(l => (
            <div key={l.designId} className="border rounded-md p-2">
              <p className="font-mono">{l.certificateRef}</p>
              <p>
                {l.projectName || "Untitled"} — certified {l.storedThicknessMm ?? "?"} mm — pack email {l.packEmailStatus}
              </p>
              <p className={l.screenToday === "in_scope" && !l.thicknessDiffers ? "" : "text-destructive font-medium"}>
                {l.screenToday === "refused" && `Today's screen would refuse this design: ${l.screenReasons.join(" ")}`}
                {l.screenToday === "inputs_unreadable" && "Stored inputs cannot be read."}
                {l.screenToday === "in_scope" && l.thicknessDiffers && `Today's code gives ${l.thicknessTodayMm} mm, not the ${l.storedThicknessMm} mm certified.`}
                {l.screenToday === "in_scope" && !l.thicknessDiffers && `Today's code gives the same ${l.thicknessTodayMm} mm. Still unverified.`}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>
    </>
  );
}
