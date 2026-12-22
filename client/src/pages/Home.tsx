import { REVIEW_NOTICE } from "@shared/review";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import {
  Calculator, BookOpen, HardHat, ArrowRight, Shield, Zap, FileText,
  CheckCircle2, Phone, Mail, Award, Clock, PoundSterling, FileCheck,
  Share2, Linkedin, Copy, ExternalLink, GraduationCap, Building2
} from "lucide-react";

const HERO_IMG = "https://d2xsxph8kpxj0f.cloudfront.net/310519663349554749/hMJrHrZWZ2XC9JAvjXeKjs/hero-construction-7yCmYE7gTL3hM6e2YBcmpd.webp";
const CROSS_SECTION_IMG = "https://d2xsxph8kpxj0f.cloudfront.net/310519663349554749/hMJrHrZWZ2XC9JAvjXeKjs/platform-layers-PcjvRgwvXBiEZzaTKeBrTN.webp";

export default function Home() {
  const { isAuthenticated, user } = useAuth();

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-card/95 backdrop-blur border-b border-border">
        <div className="container flex items-center justify-between h-14">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded bg-primary flex items-center justify-center">
              <HardHat className="w-5 h-5 text-primary-foreground" />
            </div>
            <span className="font-heading font-bold text-lg tracking-tight">BRE470</span>
          </div>
          <nav className="flex items-center gap-2">
            <Link href="/status" className="underline text-sm px-2">Check status</Link>
            <Link href="/blog">
              <Button variant="ghost" size="sm" className="text-sm">
                <BookOpen className="w-4 h-4 mr-1" /> Blog
              </Button>
            </Link>
            <Link href="/cpd">
              <Button variant="ghost" size="sm" className="text-sm">
                <GraduationCap className="w-4 h-4 mr-1" /> CPD
              </Button>
            </Link>
            <Link href="/for-contractors">
              <Button variant="ghost" size="sm" className="text-sm">
                <Building2 className="w-4 h-4 mr-1" /> For Contractors
              </Button>
            </Link>
            {isAuthenticated && (
              <>
                <Link href="/reference">
                  <Button variant="ghost" size="sm" className="text-sm">
                    <BookOpen className="w-4 h-4 mr-1" /> Reference
                  </Button>
                </Link>
                <Link href="/my-designs">
                  <Button variant="ghost" size="sm" className="text-sm">
                    <FileCheck className="w-4 h-4 mr-1" /> My Designs
                  </Button>
                </Link>
                {user?.role === "admin" && (
                  <Link href="/admin">
                    <Button variant="ghost" size="sm" className="text-sm text-primary">
                      <Shield className="w-4 h-4 mr-1" /> Admin
                    </Button>
                  </Link>
                )}
              </>
            )}
            <Link href="/calculator">
              <Button size="sm" className="text-sm font-semibold">
                <Calculator className="w-4 h-4 mr-1" /> Design Tool
              </Button>
            </Link>
            {!isAuthenticated && (
              <Button variant="ghost" size="sm" className="text-sm" onClick={() => window.location.href = getLoginUrl()}>
                Sign In
              </Button>
            )}
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 z-0">
          <img src={HERO_IMG} alt="Construction site" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/60 to-black/40" />
        </div>
        <div className="relative z-10 container py-16 sm:py-24">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 bg-primary/20 border border-primary/30 rounded-full px-4 py-1.5 mb-6">
              <Shield className="w-4 h-4 text-primary" />
              <span className="text-sm font-medium text-primary">With reference to BR 470 (BRE 2004)</span>
            </div>
            <h1 className="font-heading text-4xl sm:text-5xl lg:text-6xl font-bold text-white leading-tight">
              Design Your Piling Mat
              <span className="text-primary block mt-1">Free preliminary calculation</span>
            </h1>
            <p className="text-lg sm:text-xl text-gray-300 mt-4 max-w-xl leading-relaxed">
              {REVIEW_NOTICE}
            </p>
            <p className="text-3xl sm:text-4xl font-heading font-bold text-white mt-6">
              £299.99 <span className="text-lg text-gray-400 font-normal">per engineering review — designing is free</span>
            </p>
            <div className="flex flex-col sm:flex-row gap-3 mt-8">
              <Link href="/calculator">
                <Button size="lg" className="h-14 px-8 text-lg font-heading font-bold gap-2 w-full sm:w-auto">
                  <Calculator className="w-5 h-5" />
                  Start Designing — Free
                  <ArrowRight className="w-5 h-5" />
                </Button>
              </Link>
              <a href="#pricing">
                <Button variant="outline" size="lg" className="h-14 px-8 text-lg font-heading border-white/30 text-white hover:bg-white/10 w-full sm:w-auto">
                  What's in the Pack?
                </Button>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* What You Get */}
      <section className="py-16 bg-background">
        <div className="container">
          <div className="text-center mb-12">
            <h2 className="font-heading text-3xl sm:text-4xl font-bold">What You Get for £299.99</h2>
            <p className="text-muted-foreground mt-3 max-w-2xl mx-auto text-lg">
              {REVIEW_NOTICE}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <FeatureCard
              icon={<FileText className="w-7 h-7" />}
              title="Full Interpretive Design"
              description="Complete BR 470 (BRE 2004) Appendix A calculations with all parameters, partial factors, and bearing capacity checks clearly presented."
            />
            <FeatureCard
              icon={<CheckCircle2 className="w-7 h-7" />}
              title="Check Certificate"
              description="Only issued packs contain a check certificate with a named reviewer, reference and revision."
            />
            <FeatureCard
              icon={<Calculator className="w-7 h-7" />}
              title="23 Pre-loaded Rigs"
              description="Select from Liebherr, Bauer, and Soilmec piling rigs for indicative track geometry. Enter both pressures from the supplier."
            />
            <FeatureCard
              icon={<Shield className="w-7 h-7" />}
              title="With reference to BR 470 (BRE 2004)"
              description="Cohesive and granular subgrade calculations with optional geosynthetic reinforcement."
            />
            <FeatureCard
              icon={<Zap className="w-7 h-7" />}
              title="Design Drawings"
              description="Platform cross-section and plan drawings with title blocks — see them free on screen; issued versions in the PDF pack."
            />
            <FeatureCard
              icon={<Award className="w-7 h-7" />}
              title="Risk Assessment + Emailed PDF"
              description="A site-specific working platform risk assessment, delivered with the drawings and calculations as a professional PDF pack, following engineering review."
            />
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-16 bg-muted/30">
        <div className="container">
          <div className="text-center mb-12">
            <h2 className="font-heading text-3xl sm:text-4xl font-bold">How It Works</h2>
            <p className="text-muted-foreground mt-3 text-lg">From preliminary calculation to review</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            <StepCard number={1} title="Design Free" description="Select your piling rig, enter ground conditions and platform material properties. Run as many calculations as you like — no charge, no login needed." />
            <StepCard number={2} title="Review On Screen" description="See the platform thickness, cross-section and plan drawings, calculation breakdown and risk assessment preview instantly — marked as draft." />
            <StepCard number={3} title="Request engineering review" description={REVIEW_NOTICE} />
          </div>
        </div>
      </section>

      {/* Cross-Section Visual */}
      <section className="py-16 bg-background">
        <div className="container">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="font-heading text-3xl font-bold mb-4">Professional Design Output</h2>
              <p className="text-muted-foreground text-lg mb-6">
                An issued pack includes the calculations, drawings and risk assessment. It requires competent review under the project temporary works procedure.
              </p>
              <ul className="space-y-3">
                {[
                  "Unique design reference",
                  "Project name, site location, and client details",
                  "Full BR 470 (BRE 2004) Appendix A calculation steps",
                  "Design thickness with 25mm rounding",
                  "Cross-section diagram with dimensions",
                  "Named reviewer, review date and revision",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl overflow-hidden border border-border shadow-lg">
              <img src={CROSS_SECTION_IMG} alt="Platform cross-section" className="w-full" />
            </div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-16 bg-muted/30">
        <div className="container">
          <div className="max-w-lg mx-auto">
            <Card className="border-2 border-primary shadow-xl">
              <CardContent className="pt-8 pb-8 text-center">
                <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <FileCheck className="w-8 h-8 text-primary" />
                </div>
                <h3 className="font-heading text-2xl font-bold">Engineer-reviewed design pack</h3>
                <p className="text-muted-foreground mt-2">
                  {REVIEW_NOTICE}
                </p>
                <div className="mt-6">
                  <span className="font-heading text-5xl font-bold text-primary">£299.99</span>
                  <span className="text-muted-foreground ml-2">per design pack</span>
                </div>
                <div className="mt-4 text-sm text-muted-foreground">
                  Designing on the site is <span className="font-semibold text-foreground">free</span> — traditional consultancy: <span className="line-through">£500–£1,000</span>
                </div>
                <ul className="text-left space-y-2 mt-6 max-w-sm mx-auto">
                  {[
                    "Design drawings — cross-section & plan",
                    "Full BR 470 (BRE 2004) Appendix A calculations",
                    "Working platform risk assessment",
                    "Check certificate after engineering review",
                    "Unique reference number",
                    "Cohesive & granular subgrades",
                    "Geometry for 23 rigs",
                    "Emailed as a print-ready A4 PDF",
                  ].map((f) => (
                    <li key={f} className="flex items-center gap-2 text-sm">
                      <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                      {f}
                    </li>
                  ))}
                </ul>
                <Link href="/calculator">
                  <Button size="lg" className="w-full h-14 text-lg font-heading font-bold mt-8 gap-2">
                    <Calculator className="w-5 h-5" />
                    Start Designing — Free
                  </Button>
                </Link>
                <p className="mt-3 text-sm text-muted-foreground">
                  No payment needed until you submit for engineering review.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* David Miller Consultation */}
      <section className="py-16 bg-background">
        <div className="container">
          <div className="max-w-3xl mx-auto">
            <Card className="border border-border overflow-hidden">
              <CardContent className="p-0">
                <div className="p-8 sm:p-10">
                  <div className="flex items-start gap-4 mb-6">
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <HardHat className="w-8 h-8 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-heading text-2xl font-bold">David Miller</h3>
                      <p className="text-primary font-medium">Temporary Works Designer</p>
                      <p className="text-muted-foreground text-sm">Temporary Works Consulting Ltd</p>
                    </div>
                  </div>
                  <p className="text-muted-foreground mb-6 leading-relaxed">
                    Need specialist guidance beyond the preliminary calculation? David offers one-to-one coaching and consultation for complex temporary works scenarios, including slopes greater than 1 in 10, unusual loading conditions, and bespoke platform designs.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <a href="mailto:temporaryworksconsultingltd@outlook.com" className="block">
                      <Button variant="outline" size="lg" className="w-full h-14 gap-2">
                        <Mail className="w-5 h-5" />
                        Email David
                      </Button>
                    </a>
                    <a href="tel:+4407900984900" className="block">
                      <Button variant="outline" size="lg" className="w-full h-14 gap-2">
                        <Phone className="w-5 h-5" />
                        Call to Book
                      </Button>
                    </a>
                  </div>
                  <p className="text-xs text-muted-foreground mt-4 text-center">
                    Consultation services are separate from the design tool and priced individually.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Share / Referral Section */}
      <section className="py-16 bg-primary/5 border-t border-primary/10">
        <div className="container">
          <div className="max-w-3xl mx-auto text-center">
            <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <Share2 className="w-7 h-7 text-primary" />
            </div>
            <h2 className="font-heading text-3xl font-bold mb-3">Know Someone Who Needs This?</h2>
            <p className="text-muted-foreground text-lg mb-8 max-w-xl mx-auto">
              Share the BRE470 Piling Mat Designer with colleagues, contractors, and TWCs. The free calculation is preliminary.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button
                size="lg"
                className="h-12 px-6 gap-2"
                onClick={() => {
                  const url = "https://www.bre470pilingmatdesign.com";
                  window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`, "_blank");
                }}
              >
                <Linkedin className="w-5 h-5" />
                Share on LinkedIn
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="h-12 px-6 gap-2"
                onClick={() => {
                  const subject = encodeURIComponent("BRE470 Piling Mat Designer — Professional Working Platform Designs");
                  const body = encodeURIComponent(
                    "Try the free preliminary calculator. Engineering review is available for £299.99. https://www.bre470pilingmatdesign.com/"
                  );
                  window.open(`mailto:?subject=${subject}&body=${body}`);
                }}
              >
                <Mail className="w-5 h-5" />
                Share via Email
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="h-12 px-6 gap-2"
                onClick={() => {
                  navigator.clipboard.writeText("https://www.bre470pilingmatdesign.com");
                  const btn = document.getElementById("copy-link-btn");
                  if (btn) { btn.textContent = "Copied!"; setTimeout(() => { btn.textContent = "Copy Link"; }, 2000); }
                }}
              >
                <Copy className="w-5 h-5" />
                <span id="copy-link-btn">Copy Link</span>
              </Button>
            </div>
            <p className="text-sm text-muted-foreground mt-6">
              www.bre470pilingmatdesign.com
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-card border-t border-border py-10">
        <div className="container">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
            <div>
              <div className="flex items-center gap-2 mb-3">
                <div className="w-6 h-6 rounded bg-primary flex items-center justify-center">
                  <HardHat className="w-4 h-4 text-primary-foreground" />
                </div>
                <span className="font-heading font-bold text-sm">BRE470 Piling Mat Designer</span>
              </div>
              <p className="text-sm text-muted-foreground">Temporary Works Consulting Ltd</p>
              <p className="text-sm text-muted-foreground mt-1">
                <a href="mailto:temporaryworksconsultingltd@outlook.com" className="hover:text-primary transition-colors">
                  temporaryworksconsultingltd@outlook.com
                </a>
              </p>
              <p className="text-sm text-muted-foreground">
                <a href="tel:+4407900984900" className="hover:text-primary transition-colors">
                  07900 984900
                </a>
              </p>
            </div>
            <div>
              <h4 className="font-heading font-bold text-sm mb-3">Quick Links</h4>
              <ul className="space-y-1.5 text-sm text-muted-foreground">
                <li><Link href="/calculator" className="hover:text-primary transition-colors">Design Tool</Link></li>
                <li><Link href="/blog" className="hover:text-primary transition-colors">Knowledge Base</Link></li>
                <li><Link href="/reference" className="hover:text-primary transition-colors">BRE470 Reference (Login Required)</Link></li>
                <li><Link href="/cpd" className="hover:text-primary transition-colors">CPD Presentation</Link></li>
                <li><Link href="/for-contractors" className="hover:text-primary transition-colors">For Piling Contractors</Link></li>
                <li><Link href="/partner" className="hover:text-primary transition-colors">Work With Us</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-heading font-bold text-sm mb-3">Popular Articles</h4>
              <ul className="space-y-1.5 text-sm text-muted-foreground">
                <li><Link href="/blog/what-is-bre470" className="hover:text-primary transition-colors">What Is BRE470?</Link></li>
                <li><Link href="/blog/how-to-design-working-platform" className="hover:text-primary transition-colors">How to Design a Working Platform</Link></li>
                <li><Link href="/blog/piling-mat-design-calculator" className="hover:text-primary transition-colors">Piling Mat Design Calculator</Link></li>
                <li><Link href="/blog/digitising-bre470-platform-design" className="hover:text-primary transition-colors">BRE470 in the Digital Age</Link></li>
              </ul>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

// ─── Sub-components ─────────────────────────────────────────────────────

function FeatureCard({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <Card className="border border-border hover:shadow-lg transition-shadow">
      <CardContent className="pt-6">
        <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center text-primary mb-4">
          {icon}
        </div>
        <h3 className="font-heading text-lg font-bold mb-2">{title}</h3>
        <p className="text-muted-foreground text-sm leading-relaxed">{description}</p>
      </CardContent>
    </Card>
  );
}

function StepCard({ number, title, description }: { number: number; title: string; description: string }) {
  return (
    <div className="text-center">
      <div className="w-14 h-14 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-2xl font-heading font-bold mx-auto mb-4">
        {number}
      </div>
      <h3 className="font-heading text-lg font-bold mb-2">{title}</h3>
      <p className="text-muted-foreground text-sm">{description}</p>
    </div>
  );
}
