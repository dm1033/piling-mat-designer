/**
 * Calculator Page - BRE470 Working Platform Design Tool
 *
 * Anyone can run calculations and see a preliminary thickness on screen,
 * marked NOT FOR CONSTRUCTION. Inputs pass through the shared screen first
 * (shared/design-screening.ts); a refused design shows the reasons and no
 * thickness. A design pack is issued only after engineering review, never
 * by this page and never by payment alone.
 */
import { useState, useCallback, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Link } from "wouter";
import {
  HardHat, ArrowLeft, ChevronDown, ChevronUp, Calculator as CalcIcon,
  CheckCircle2, AlertTriangle, XCircle, Info, RotateCcw, Sparkles,
  FileCheck, PoundSterling, ShoppingCart
} from "lucide-react";
import CrossSection from "@/components/CrossSection";
import PlanView from "@/components/PlanView";
import RiskPreview from "@/components/RiskPreview";
import RigSelector from "@/components/RigSelector";
import { screenDesign, type ScreeningReason } from "@shared/design-screening";
import {
  type DesignInputs,
  type CohesiveInputs,
  type GranularInputs,
  type DesignResult,
  type CalculationStep,
  CU_QUALITATIVE,
} from "@/lib/bre470-calc";
import { type PilingRig } from "@/lib/rig-database";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { getLoginUrl } from "@/const";
import { toast } from "sonner";
import PromoCodeInput, { type AppliedPromo } from "@/components/PromoCodeInput";

type SubgradeType = "cohesive" | "granular";

export default function Calculator() {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [subgradeType, setSubgradeType] = useState<SubgradeType>("cohesive");
  const [useReinforcement, setUseReinforcement] = useState(false);
  const [waterTableNear, setWaterTableNear] = useState(false);
  const [showSteps, setShowSteps] = useState(false);

  // Cohesive inputs
  const [cu, setCu] = useState<string>("40");
  const [phiPlatform, setPhiPlatform] = useState<string>("40");
  const [gammaPlatform, setGammaPlatform] = useState<string>("20");
  const [W, setW] = useState<string>("0.7");
  const [L1, setL1] = useState<string>("3.6");
  const [L2, setL2] = useState<string>("3.1");
  // Track pressures start blank and are never filled from the rig list. They
  // have to come from the rig supplier's loading data for the configuration
  // and operation on site.
  const [q1k, setQ1k] = useState<string>("");
  const [q2k, setQ2k] = useState<string>("");
  const [Tult, setTult] = useState<string>("30");

  // Granular-specific inputs
  const [phiSubgrade, setPhiSubgrade] = useState<string>("35");
  const [gammaSubgrade, setGammaSubgrade] = useState<string>("20");

  // Rig selector state
  const [selectedRigId, setSelectedRigId] = useState<string | undefined>(undefined);
  const [inputMode, setInputMode] = useState<"rig" | "manual">("rig");

  // Result state
  // `result` is only ever set for a design the shared screen accepts. A
  // refused design sets `refusal` instead and never reaches the result view.
  const [result, setResult] = useState<DesignResult | null>(null);
  const [refusal, setRefusal] = useState<ScreeningReason[] | null>(null);

  // Project details for certificate (shown after calculation)
  const [projectName, setProjectName] = useState("");
  const [siteLocation, setSiteLocation] = useState("");
  const [clientName, setClientName] = useState("");

  // Promotional discount code
  const [appliedPromo, setAppliedPromo] = useState<AppliedPromo | null>(null);

  // Stripe checkout mutation
  const product = trpc.design.product.useQuery();
  const checkoutOpen = product.data?.checkoutOpen === true;
  const contact = product.data?.certificate;
  const createCheckout = trpc.design.createCheckout.useMutation({
    onSuccess: (data) => {
      if (data.checkoutUrl) {
        toast.info("Redirecting to Stripe checkout...");
        window.location.href = data.checkoutUrl;
      }
    },
    onError: (err) => {
      toast.error(err.message || "Failed to start checkout. Please try again.");
    },
  });

  const handleRigSelect = useCallback((rig: PilingRig) => {
    setSelectedRigId(rig.id);
    setW(String(rig.W));
    setL1(String(rig.L1));
    setL2(String(rig.L2));
    // The rig list's q1k and q2k are the rig's weight spread evenly over both
    // tracks (see rig-database.ts). That is a lower bound, not a design
    // loading, so selecting a rig clears the pressures instead of filling them.
    setQ1k("");
    setQ2k("");
  }, []);

  const handleRigClear = useCallback(() => {
    setSelectedRigId(undefined);
  }, []);

  // Build current calculation inputs object
  const currentInputs = useMemo(() => {
    if (subgradeType === "cohesive") {
      return {
        subgradeType: "cohesive" as const,
        cu: parseFloat(cu) || 0,
        phiPlatform: parseFloat(phiPlatform) || 0,
        gammaPlatform: parseFloat(gammaPlatform) || 0,
        W: parseFloat(W) || 0,
        L1: parseFloat(L1) || 0,
        L2: parseFloat(L2) || 0,
        q1k: parseFloat(q1k) || 0,
        q2k: parseFloat(q2k) || 0,
        useReinforcement,
        Tult: useReinforcement ? parseFloat(Tult) || 0 : undefined,
      };
    } else {
      return {
        subgradeType: "granular" as const,
        phiSubgrade: parseFloat(phiSubgrade) || 0,
        gammaSubgrade: parseFloat(gammaSubgrade) || 0,
        phiPlatform: parseFloat(phiPlatform) || 0,
        gammaPlatform: parseFloat(gammaPlatform) || 0,
        W: parseFloat(W) || 0,
        L1: parseFloat(L1) || 0,
        L2: parseFloat(L2) || 0,
        q1k: parseFloat(q1k) || 0,
        q2k: parseFloat(q2k) || 0,
        waterTableNear,
        useReinforcement,
        Tult: useReinforcement ? parseFloat(Tult) || 0 : undefined,
      };
    }
  }, [subgradeType, cu, phiPlatform, gammaPlatform, W, L1, L2, q1k, q2k, useReinforcement, Tult, phiSubgrade, gammaSubgrade, waterTableNear]);

  const handleCalculate = useCallback(() => {
    const outcome = screenDesign(currentInputs);
    if (outcome.inScope) {
      setResult(outcome.result);
      setRefusal(null);
    } else {
      setResult(null);
      setRefusal(outcome.reasons);
    }
    setShowSteps(false);

    // Scroll to results
    setTimeout(() => {
      document.getElementById("results-section")?.scrollIntoView({ behavior: "smooth" });
    }, 100);
  }, [currentInputs]);

  const handlePurchase = useCallback(() => {
    if (!isAuthenticated) {
      window.location.href = getLoginUrl();
      return;
    }
    if (!projectName.trim()) {
      toast.error("Please enter a project name.");
      return;
    }
    if (!result) return;

    createCheckout.mutate({
      projectName: projectName.trim(),
      siteLocation: siteLocation.trim() || undefined,
      clientName: clientName.trim() || undefined,
      calculationInputs: currentInputs,
      promotionCodeId: appliedPromo?.promotionCodeId,
    });
  }, [isAuthenticated, projectName, siteLocation, clientName, result, currentInputs, createCheckout, appliedPromo]);

  const handleReset = useCallback(() => {
    setResult(null);
    setRefusal(null);
    setShowSteps(false);
    setProjectName("");
    setSiteLocation("");
    setClientName("");
    setAppliedPromo(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-card/95 backdrop-blur border-b border-border">
        <div className="container flex items-center justify-between h-14">
          <div className="flex items-center gap-2">
            <Link href="/">
              <Button variant="ghost" size="sm" className="gap-1">
                <ArrowLeft className="w-4 h-4" /> Back
              </Button>
            </Link>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded bg-primary flex items-center justify-center">
              <HardHat className="w-4 h-4 text-primary-foreground" />
            </div>
            <span className="font-heading font-bold text-sm">BRE470 Designer</span>
          </div>
        </div>
      </header>

      {/* Free design banner */}
      <div className="bg-primary/10 border-b border-primary/20">
        <div className="container py-2.5 flex items-center justify-center gap-2">
          <Sparkles className="w-4 h-4 text-primary" />
          <p className="text-sm font-medium text-primary text-center">
            Preliminary calculator — results are not checked by an engineer and are not a design.
          </p>
        </div>
      </div>

      <main className="flex-1 pb-32">
        <div className="container py-6 space-y-6">
          {/* Title */}
          <div>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold">Platform Design</h1>
            <p className="text-muted-foreground mt-1">Enter site parameters below</p>
          </div>

          {/* Step 1: Subgrade Type */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="font-heading text-lg flex items-center gap-2">
                <StepBadge n={1} />
                Subgrade Type
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setSubgradeType("cohesive")}
                  className={`p-4 rounded-lg border-2 text-left transition-all ${
                    subgradeType === "cohesive"
                      ? "border-primary bg-primary/5"
                      : "border-border hover:border-muted-foreground/30"
                  }`}
                >
                  <div className="font-heading font-semibold text-base">Cohesive</div>
                  <div className="text-sm text-muted-foreground mt-1">Clay / Silt</div>
                  <div className="text-xs text-muted-foreground mt-0.5">cu: 20-80 kPa</div>
                </button>
                <button
                  onClick={() => setSubgradeType("granular")}
                  className={`p-4 rounded-lg border-2 text-left transition-all ${
                    subgradeType === "granular"
                      ? "border-primary bg-primary/5"
                      : "border-border hover:border-muted-foreground/30"
                  }`}
                >
                  <div className="font-heading font-semibold text-base">Granular</div>
                  <div className="text-sm text-muted-foreground mt-1">Sand / Gravel</div>
                  <div className="text-xs text-muted-foreground mt-0.5">φ' based</div>
                </button>
              </div>
            </CardContent>
          </Card>

          {/* Step 2: Ground Conditions */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="font-heading text-lg flex items-center gap-2">
                <StepBadge n={2} />
                Ground Conditions
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {subgradeType === "cohesive" ? (
                <>
                  <FieldGroup
                    label="Undrained Shear Strength (cu)"
                    unit="kPa"
                    value={cu}
                    onChange={setCu}
                    hint="Valid range: 20-80 kPa"
                    type="number"
                    min={20}
                    max={80}
                  />
                  <div className="bg-muted/50 rounded-lg p-3">
                    <p className="text-sm font-medium text-muted-foreground mb-2">Quick reference (Table B1):</p>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(CU_QUALITATIVE).map(([key, { range, cuk }]) => (
                        <QuickBtn
                          key={key}
                          label={`${key.replace('_', ' ')} (${cuk} kPa)`}
                          onClick={() => setCu(String(cuk))}
                          active={cu === String(cuk)}
                        />
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <FieldGroup
                    label="Angle of Shearing Resistance (φ')"
                    unit="°"
                    value={phiSubgrade}
                    onChange={setPhiSubgrade}
                    hint="Accepted range: 25-45°"
                    type="number"
                    min={25}
                    max={45}
                  />
                  <FieldGroup
                    label="Unit Weight of Subgrade (γ')"
                    unit="kN/m³"
                    value={gammaSubgrade}
                    onChange={setGammaSubgrade}
                    hint="Typical: 16-22 kN/m³"
                    type="number"
                    min={0}
                    max={30}
                  />
                  <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
                    <Switch checked={waterTableNear} onCheckedChange={setWaterTableNear} />
                    <div>
                      <Label className="text-sm font-medium">Water table within depth D</Label>
                      <p className="text-xs text-muted-foreground">
                        Not accounted for by this calculator. With this on, no thickness is given
                        and the design needs an engineer's assessment.
                      </p>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Step 3: Platform Material */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="font-heading text-lg flex items-center gap-2">
                <StepBadge n={3} />
                Platform Material
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <FieldGroup
                label="Angle of Shearing Resistance (φ'p)"
                unit="°"
                value={phiPlatform}
                onChange={setPhiPlatform}
                hint="Accepted range: 35-45°. Well-graded crushed rock: 40-45°"
                type="number"
                min={35}
                max={45}
              />
              <div className="flex flex-wrap gap-2">
                <QuickBtn label="Crushed Rock (40°)" onClick={() => setPhiPlatform("40")} active={phiPlatform === "40"} />
                <QuickBtn label="Well-graded (45°)" onClick={() => setPhiPlatform("45")} active={phiPlatform === "45"} />
                <QuickBtn label="Gravel (35°)" onClick={() => setPhiPlatform("35")} active={phiPlatform === "35"} />
              </div>
              <FieldGroup
                label="Unit Weight of Platform (γp)"
                unit="kN/m³"
                value={gammaPlatform}
                onChange={setGammaPlatform}
                hint="Typical: 18-22 kN/m³"
                type="number"
                min={0}
                max={30}
              />
              <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
                <Switch checked={useReinforcement} onCheckedChange={setUseReinforcement} />
                <div>
                  <Label className="text-sm font-medium">Geosynthetic Reinforcement</Label>
                  <p className="text-xs text-muted-foreground">Reduces required thickness</p>
                </div>
              </div>
              {useReinforcement && (
                <FieldGroup
                  label="Ultimate Tensile Strength (Tult)"
                  unit="kN/m"
                  value={Tult}
                  onChange={setTult}
                  hint="From manufacturer data sheet"
                  type="number"
                  min={0}
                />
              )}
            </CardContent>
          </Card>

          {/* Step 4: Plant Loading */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="font-heading text-lg flex items-center gap-2">
                <StepBadge n={4} />
                Plant Loading
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Input mode toggle */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setInputMode("rig")}
                  className={`p-3 rounded-lg border-2 text-center transition-all text-sm font-medium ${
                    inputMode === "rig"
                      ? "border-primary bg-primary/5 text-primary"
                      : "border-border hover:border-muted-foreground/30"
                  }`}
                >
                  Select Rig
                </button>
                <button
                  onClick={() => setInputMode("manual")}
                  className={`p-3 rounded-lg border-2 text-center transition-all text-sm font-medium ${
                    inputMode === "manual"
                      ? "border-primary bg-primary/5 text-primary"
                      : "border-border hover:border-muted-foreground/30"
                  }`}
                >
                  Manual Entry
                </button>
              </div>

              {inputMode === "rig" && (
                <RigSelector
                  selectedRigId={selectedRigId}
                  onSelect={handleRigSelect}
                  onClear={handleRigClear}
                />
              )}

              <Separator />

              <FieldGroup label="Track Width (W)" unit="m" value={W} onChange={setW} hint="Width of one track shoe" type="number" min={0} />
              <div className="grid grid-cols-2 gap-3">
                <FieldGroup label="Track Length L1" unit="m" value={L1} onChange={setL1} hint="Overall length" type="number" min={0} />
                <FieldGroup label="Track Length L2" unit="m" value={L2} onChange={setL2} hint="Loaded length" type="number" min={0} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <FieldGroup label="Track Pressure q1k" unit="kPa" value={q1k} onChange={setQ1k} hint="Load case 1, from rig loading data" type="number" min={0} />
                <FieldGroup label="Track Pressure q2k" unit="kPa" value={q2k} onChange={setQ2k} hint="Load case 2, from rig loading data" type="number" min={0} />
              </div>
              <p className="text-xs text-muted-foreground" data-testid="pressure-note">
                Enter the track bearing pressures for each load case from the rig supplier's loading
                data for the configuration and operation on site. The rig list fills track geometry
                only. A rig's weight spread evenly over both tracks is lower than a working rig exerts
                and must not be used here.
              </p>
            </CardContent>
          </Card>

          {/* Calculate Button */}
          <Button
            size="lg"
            onClick={handleCalculate}
            className="w-full h-16 text-lg font-heading font-bold"
          >
            <CalcIcon className="w-6 h-6 mr-2" />
            Calculate Platform Thickness
          </Button>

          {/* Results */}
          {refusal && (
            <div id="results-section" className="space-y-4">
              <Separator />
              <Card className="border-l-4 border-l-destructive">
                <CardContent className="pt-6">
                  <div className="flex items-start gap-3">
                    <XCircle className="w-8 h-8 text-destructive flex-shrink-0" />
                    <div>
                      <h3 className="font-heading text-xl font-bold mb-1">No thickness given</h3>
                      <p className="text-muted-foreground">
                        These inputs are outside what this calculator will put a thickness against.
                        This platform needs an engineer's assessment.
                      </p>
                    </div>
                  </div>
                  <ul className="mt-4 space-y-2 text-sm" data-testid="refusal-reasons">
                    {refusal.map((r) => (
                      <li key={r.code + r.message} className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-warning flex-shrink-0 mt-0.5" />
                        <span>{r.message}</span>
                      </li>
                    ))}
                  </ul>
                  {contact && (
                    <p className="mt-4 text-sm text-muted-foreground">
                      To have this platform designed, contact {contact.designer} at{" "}
                      <a className="underline" href={`mailto:${contact.email}`}>{contact.email}</a> or {contact.phone}.
                    </p>
                  )}
                </CardContent>
              </Card>
              <Button variant="outline" size="lg" onClick={handleReset} className="w-full h-14">
                <RotateCcw className="w-5 h-5 mr-2" />
                New Calculation
              </Button>
            </div>
          )}

          {result && (
            <div id="results-section" className="space-y-4">
              <Separator />

              {/* Draft watermark notice */}
              <div className="rounded-lg border-2 border-dashed border-warning/60 bg-warning/10 px-4 py-3 text-center">
                <p className="font-heading font-bold text-sm tracking-widest text-warning uppercase">
                  Preliminary — Not for Construction
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  This is an automated calculation. It has not been checked by an engineer and is
                  not a design. Do not build or accept plant onto a platform on the strength of it.
                </p>
              </div>

              {/* Summary Card */}
              <Card className={`border-l-4 ${
                result.status === 'pass' ? 'border-l-success' :
                result.status === 'warning' ? 'border-l-warning' :
                'border-l-destructive'
              }`}>
                <CardContent className="pt-6">
                  <div className="flex items-start gap-3">
                    {result.status === 'pass' && <CheckCircle2 className="w-8 h-8 text-success flex-shrink-0" />}
                    {result.status === 'warning' && <AlertTriangle className="w-8 h-8 text-warning flex-shrink-0" />}
                    {result.status === 'fail' && <XCircle className="w-8 h-8 text-destructive flex-shrink-0" />}
                    <div>
                      <h3 className="font-heading text-xl font-bold mb-1">
                        {result.platformRequired ? 'Platform Required' : 'No Platform Required'}
                      </h3>
                      <p className="text-muted-foreground">{result.summary}</p>
                    </div>
                  </div>

                  {result.designThicknessMm > 0 && (
                    <div className="mt-6 p-6 rounded-xl bg-muted/50 text-center">
                      <p className="text-sm text-muted-foreground uppercase tracking-wider font-medium">Calculated Thickness — Preliminary</p>
                      <p className="font-heading text-5xl sm:text-6xl font-bold text-primary mt-2">
                        {result.designThicknessMm}
                        <span className="text-2xl ml-1">mm</span>
                      </p>
                      <p className="text-muted-foreground mt-2">
                        ({result.designThickness} m)
                        {result.reinforcedThickness !== undefined && (
                          <span className="ml-2">| Unreinforced: {Math.ceil((result.unreinforcedThickness * 1000) / 25) * 25} mm</span>
                        )}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Drawings — cross-section and plan */}
              {result.designThicknessMm > 0 && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <CrossSection
                    thickness={result.designThicknessMm}
                    trackWidth={parseFloat(W) || 0.7}
                    subgradeType={subgradeType}
                    useReinforcement={useReinforcement}
                  />
                  <PlanView
                    trackWidth={parseFloat(W) || 0.7}
                    trackLength={parseFloat(L1) || 3.6}
                    thickness={result.designThicknessMm}
                  />
                </div>
              )}

              {/* Risk assessment preview */}
              <RiskPreview
                inputs={{
                  subgradeType,
                  cu: parseFloat(cu) || undefined,
                  phiSubgrade: parseFloat(phiSubgrade) || undefined,
                  waterTableNear,
                  useReinforcement,
                  W: parseFloat(W) || 0,
                  q1k: parseFloat(q1k) || 0,
                  q2k: parseFloat(q2k) || 0,
                }}
                result={{
                  platformRequired: result.platformRequired,
                  designThicknessMm: result.designThicknessMm,
                  status: result.status,
                }}
              />

              {/* Calculation Steps Preview (collapsed, limited for demo) */}
              <Card>
                <CardHeader className="pb-3">
                  <button
                    onClick={() => setShowSteps(!showSteps)}
                    className="flex items-center justify-between w-full"
                  >
                    <CardTitle className="font-heading text-lg flex items-center gap-2">
                      <Info className="w-5 h-5" />
                      Calculation Steps
                    </CardTitle>
                    {showSteps ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                  </button>
                </CardHeader>
                {showSteps && (
                  <CardContent className="space-y-4">
                    {result.steps.map((step) => (
                      <StepCard key={step.title} step={step} />
                    ))}
                  </CardContent>
                )}
              </Card>

              {/* Engineering review: how to get this design checked while online purchase is closed */}
              {!checkoutOpen && (
                <Card className="border-2 border-primary/40">
                  <CardContent className="pt-6 text-center" data-testid="review-request">
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-3">
                      <FileCheck className="w-8 h-8 text-primary" />
                    </div>
                    <h3 className="font-heading text-xl font-bold">Have this design reviewed</h3>
                    <p className="text-muted-foreground mt-1 max-w-md mx-auto">
                      A design pack — drawings, calculations and working platform risk assessment — is
                      issued only after an engineer has checked and approved the design.
                    </p>
                    {contact && (
                      <p className="mt-3 text-sm">
                        Contact {contact.designer}:{" "}
                        <a className="underline" href={`mailto:${contact.email}`}>{contact.email}</a> · {contact.phone}
                      </p>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Purchase Section */}
              {checkoutOpen && (
              <Card className="border-2 border-primary bg-gradient-to-br from-primary/5 to-primary/10">
                <CardContent className="pt-6">
                  <div className="text-center mb-6">
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-3">
                      <FileCheck className="w-8 h-8 text-primary" />
                    </div>
                    <h3 className="font-heading text-xl font-bold">Request an engineer-reviewed design pack</h3>
                    <p className="text-muted-foreground mt-1 max-w-md mx-auto">
                      Design drawings (cross-section &amp; plan), BRE470 calculations and working platform
                      risk assessment. Payment submits this design for engineering review. The pack is
                      issued only once an engineer has checked and approved it; payment alone does not issue it.
                    </p>
                    <div className="mt-3 space-y-1">
                      {appliedPromo?.discountedDesignPrice != null ? (
                        <div className="flex items-center justify-center gap-3">
                          <span className="font-heading text-2xl font-bold text-muted-foreground line-through">£299.99</span>
                          <span className="font-heading text-4xl font-bold text-green-600">
                            £{(appliedPromo.discountedDesignPrice / 100).toFixed(2)}
                          </span>
                        </div>
                      ) : (
                        <span className="font-heading text-4xl font-bold text-primary">£299.99</span>
                      )}
                      {appliedPromo && (
                        <p className="text-sm text-green-600 font-medium">
                          {appliedPromo.discountDescription} applied
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Project Details Form */}
                  <div className="space-y-4 max-w-md mx-auto">
                    <div>
                      <Label className="text-sm font-medium mb-1.5 block">
                        Project Name <span className="text-destructive">*</span>
                      </Label>
                      <Input
                        value={projectName}
                        onChange={(e) => setProjectName(e.target.value)}
                        placeholder="e.g. A14 Piling Works — Plot 7"
                        className="h-12"
                      />
                    </div>
                    <div>
                      <Label className="text-sm font-medium mb-1.5 block">Site Location</Label>
                      <Input
                        value={siteLocation}
                        onChange={(e) => setSiteLocation(e.target.value)}
                        placeholder="e.g. Cambridge, CB1 2AB"
                        className="h-12"
                      />
                    </div>
                    <div>
                      <Label className="text-sm font-medium mb-1.5 block">Client Name</Label>
                      <Input
                        value={clientName}
                        onChange={(e) => setClientName(e.target.value)}
                        placeholder="e.g. Keller Group plc"
                        className="h-12"
                      />
                    </div>

                    {/* Promo code input */}
                    <div>
                      <Label className="text-sm font-medium mb-1.5 block">Promotion Code</Label>
                      <PromoCodeInput
                        appliedPromo={appliedPromo}
                        onApply={setAppliedPromo}
                        onRemove={() => setAppliedPromo(null)}
                        disabled={createCheckout.isPending}
                      />
                    </div>

                    <Button
                      size="lg"
                      onClick={handlePurchase}
                      disabled={createCheckout.isPending}
                      className="w-full h-14 text-lg font-heading font-bold gap-2"
                    >
                      {createCheckout.isPending ? (
                        <>
                          <div className="w-5 h-5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                          Processing...
                        </>
                      ) : appliedPromo?.discountedDesignPrice != null ? (
                        <>
                          <ShoppingCart className="w-5 h-5" />
                          Pay and submit for review — £{(appliedPromo.discountedDesignPrice / 100).toFixed(2)}
                        </>
                      ) : (
                        <>
                          <ShoppingCart className="w-5 h-5" />
                          Pay and submit for review — £299.99
                        </>
                      )}
                    </Button>

                    {!isAuthenticated && (
                      <p className="text-xs text-muted-foreground text-center">
                        You will be asked to sign in before checkout.
                      </p>
                    )}

                    <div className="text-center">
                      <p className="text-xs text-muted-foreground">
                        Secure payment via Stripe (card, Apple/Google Pay or PayPal). You can follow the
                        review status from My Designs.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              )}

              {/* Reset */}
              <Button variant="outline" size="lg" onClick={handleReset} className="w-full h-14">
                <RotateCcw className="w-5 h-5 mr-2" />
                New Calculation
              </Button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

// ─── Sub-components ─────────────────────────────────────────────────────

function StepBadge({ n }: { n: number }) {
  return (
    <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-primary text-primary-foreground text-sm font-bold flex-shrink-0">
      {n}
    </span>
  );
}

function FieldGroup({
  label, unit, value, onChange, hint, type = "number", min, max,
}: {
  label: string;
  unit: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
  type?: string;
  min?: number;
  max?: number;
}) {
  return (
    <div>
      <Label className="text-sm font-medium mb-1.5 block">{label}</Label>
      <div className="relative">
        <Input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="pr-16 text-lg h-12 font-mono"
          min={min}
          max={max}
          step="any"
          inputMode="decimal"
        />
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground font-medium">
          {unit}
        </span>
      </div>
      {hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}
    </div>
  );
}

function QuickBtn({ label, onClick, active }: { label: string; onClick: () => void; active: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded border text-sm transition-colors ${
        active
          ? "border-primary bg-primary/10 text-primary font-medium"
          : "border-border bg-card hover:bg-accent"
      }`}
    >
      {label}
    </button>
  );
}

function StepCard({ step }: { step: CalculationStep }) {
  const statusColors = {
    pass: 'border-l-success bg-success/5',
    fail: 'border-l-destructive bg-destructive/5',
    warning: 'border-l-warning bg-warning/5',
    info: 'border-l-primary bg-primary/5',
  };

  const statusIcons = {
    pass: <CheckCircle2 className="w-4 h-4 text-success" />,
    fail: <XCircle className="w-4 h-4 text-destructive" />,
    warning: <AlertTriangle className="w-4 h-4 text-warning" />,
    info: <Info className="w-4 h-4 text-primary" />,
  };

  return (
    <div className={`rounded-lg border border-border border-l-4 p-4 ${statusColors[step.status]}`}>
      <div className="flex items-center gap-2 mb-2">
        {statusIcons[step.status]}
        <h4 className="font-heading font-semibold text-sm">{step.title}</h4>
      </div>
      <p className="text-sm text-muted-foreground mb-2">{step.description}</p>
      {step.formula && (
        <p className="text-xs font-mono bg-muted/50 rounded px-2 py-1 mb-2 inline-block">{step.formula}</p>
      )}
      <div className="space-y-1">
        {Object.entries(step.values).map(([key, val]) => (
          <div key={key} className="flex justify-between text-sm">
            <span className="text-muted-foreground">{key}</span>
            <span className="font-mono font-medium">{String(val)}</span>
          </div>
        ))}
      </div>
      <div className="mt-2 pt-2 border-t border-border/50 flex justify-between items-center">
        <span className="text-sm font-medium">Result:</span>
        <span className="font-mono font-bold text-base">
          {String(step.result)} {step.unit}
        </span>
      </div>
    </div>
  );
}
