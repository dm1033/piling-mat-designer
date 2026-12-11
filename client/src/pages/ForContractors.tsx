/**
 * For Piling Contractors — Permanent Marketing Landing Page
 * Based on the outreach email content, targeting Technical Directors,
 * Contracts Managers, and TWCs at UK piling & ground improvement specialists.
 * SEO-optimised with structured data and meta tags.
 */
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "wouter";
import {
  HardHat,
  ArrowRight,
  Shield,
  Calculator,
  Clock,
  PoundSterling,
  FileCheck,
  CheckCircle2,
  Phone,
  Mail,
  BookOpen,
  GraduationCap,
  Building2,
  Users,
  TrendingDown,
  Zap,
  Award,
  FileText,
  Target,
  Truck,
  AlertTriangle,
} from "lucide-react";

const HERO_IMG = "https://d2xsxph8kpxj0f.cloudfront.net/310519663349554749/hMJrHrZWZ2XC9JAvjXeKjs/hero-construction-7yCmYE7gTL3hM6e2YBcmpd.webp";

const TARGET_COMPANIES = [
  "Keller Group",
  "Cementation Skanska",
  "Balfour Beatty Ground Engineering",
  "Van Elle",
  "Roger Bullivant",
  "FK Lowry Piling",
  "Bauer Technologies",
  "Aarsleff Ground Engineering",
  "Expanded Piling",
  "Martello Piling",
  "Vibro Menard",
  "Murphy Ground Engineering",
  "Franki Foundations",
  "Dawson WAM",
  "Stent Foundations",
];

export default function ForContractors() {
  useEffect(() => {
    document.title = "For Piling Contractors — Working Platform Calculator and Design Review | BRE470 Piling Mat Designer";
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute("content", "Free preliminary working platform thickness calculator for UK piling and ground improvement contractors, based on the BR 470 method. Design packs are issued only after engineering review.");
    }
    // Add JSON-LD structured data
    const jsonLd = document.createElement("script");
    jsonLd.type = "application/ld+json";
    jsonLd.id = "contractors-jsonld";
    jsonLd.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "Service",
      name: "Working platform design review",
      provider: {
        "@type": "Organization",
        name: "Temporary Works Consulting Ltd",
        url: "https://www.bre470pilingmatdesign.com",
      },
      description: "Free preliminary working platform thickness calculator based on the BR 470 method. Design packs are issued only after an engineer has checked and approved the design.",
      areaServed: { "@type": "Country", name: "United Kingdom" },
    });
    document.head.appendChild(jsonLd);
    return () => {
      const el = document.getElementById("contractors-jsonld");
      if (el) el.remove();
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-card/95 backdrop-blur border-b border-border">
        <div className="container flex items-center justify-between h-14">
          <Link href="/">
            <div className="flex items-center gap-2 cursor-pointer">
              <div className="w-8 h-8 rounded bg-primary flex items-center justify-center">
                <HardHat className="w-5 h-5 text-primary-foreground" />
              </div>
              <span className="font-heading font-bold text-lg tracking-tight">BRE470</span>
            </div>
          </Link>
          <nav className="flex items-center gap-2 min-w-0 overflow-x-auto ml-3">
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
            <Link href="/calculator">
              <Button size="sm" className="text-sm font-semibold">
                <Calculator className="w-4 h-4 mr-1" /> Design Tool
              </Button>
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero Section — Pain Point → Solution */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 z-0">
          <img src={HERO_IMG} alt="Piling rig on working platform" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/70 to-black/50" />
        </div>
        <div className="relative z-10 container py-20 sm:py-28">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 bg-red-500/20 border border-red-500/30 rounded-full px-4 py-1.5 mb-6">
              <AlertTriangle className="w-4 h-4 text-red-400" />
              <span className="text-sm font-medium text-red-300">The Problem Every Piling Contractor Knows</span>
            </div>
            <h1 className="font-heading text-3xl sm:text-4xl lg:text-5xl font-bold text-white leading-tight">
              Mobilisation is Next Week.
              <span className="text-primary block mt-2">The Platform Design Isn't Done.</span>
            </h1>
            <p className="text-lg sm:text-xl text-gray-300 mt-6 max-w-xl leading-relaxed">
              A working platform has to be designed and checked before the rig tracks onto it. Knowing early roughly what thickness the ground is likely to need helps you plan stone, programme and the design itself.
            </p>
            <p className="text-lg sm:text-xl text-white font-medium mt-4">
              Use the free calculator for a preliminary thickness, then have the design reviewed by an engineer. Preliminary results are not for construction.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 mt-8">
              <Link href="/calculator">
                <Button size="lg" className="h-14 px-8 text-lg font-heading font-bold gap-2 w-full sm:w-auto">
                  <Calculator className="w-5 h-5" />
                  Open the Calculator
                  <ArrowRight className="w-5 h-5" />
                </Button>
              </Link>
              <Link href="/calculator?demo=true">
                <Button variant="outline" size="lg" className="h-14 px-8 text-lg font-heading border-white/30 text-white hover:bg-white/10 w-full sm:w-auto">
                  Try a Calculation
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Banner */}
      <section className="bg-primary text-primary-foreground py-5">
        <div className="container">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-center">
            <StatItem icon={<Calculator className="w-6 h-6" />} value="Free" label="preliminary calculator" />
            <StatItem icon={<AlertTriangle className="w-6 h-6" />} value="Not for Construction" label="until checked by an engineer" />
            <StatItem icon={<FileCheck className="w-6 h-6" />} value="Engineer Review" label="design packs on request" />
            <StatItem icon={<Award className="w-6 h-6" />} value="25+ Years" label="David Miller TWD experience" />
          </div>
        </div>
      </section>

      {/* The Problem (expanded) */}
      <section className="py-16 bg-background">
        <div className="container">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-12">
              <h2 className="font-heading text-3xl sm:text-4xl font-bold">
                Why It Pays to Start Early
              </h2>
              <p className="text-muted-foreground mt-3 text-lg max-w-2xl mx-auto">
                Every piling contractor knows the scenario. The rig is booked, the site is ready, and the working platform design was started too late.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <ProblemCard
                icon={<Clock className="w-7 h-7" />}
                title="Design Takes Time"
                description="A platform design needs ground investigation data, the rig's loading and an independent check. Starting late puts pressure on all three."
              />
              <ProblemCard
                icon={<PoundSterling className="w-7 h-7" />}
                title="Stone Is a Real Cost"
                description="Platform thickness drives stone quantity. An early figure lets you price and order on a realistic basis, before the design is final."
              />
              <ProblemCard
                icon={<FileText className="w-7 h-7" />}
                title="The TWC Needs a Clear Record"
                description="A design that sets out its inputs, its calculation and who checked it is quicker for a Temporary Works Coordinator to review."
              />
            </div>
          </div>
        </div>
      </section>

      {/* The Solution — How It Works */}
      <section className="py-16 bg-muted/30">
        <div className="container">
          <div className="text-center mb-12">
            <div className="inline-flex items-center gap-2 bg-primary/10 border border-primary/20 rounded-full px-4 py-1.5 mb-4">
              <Zap className="w-4 h-4 text-primary" />
              <span className="text-sm font-medium text-primary">The Solution</span>
            </div>
            <h2 className="font-heading text-3xl sm:text-4xl font-bold">
              A Preliminary Figure Now, a Reviewed Design to Follow
            </h2>
            <p className="text-muted-foreground mt-3 text-lg max-w-2xl mx-auto">
              Your team enters the parameters. The calculator shows every step. An engineer reviews the design before any pack is issued.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            <StepCard
              number={1}
              title="Enter Your Parameters"
              description="Enter the rig's track dimensions and load-case pressures from the supplier's loading data, the ground conditions and the platform material."
            />
            <StepCard
              number={2}
              title="Review the Calculation"
              description="See the calculation steps, the preliminary thickness and a cross-section. Inputs outside the calculator's range are refused, with the reason."
            />
            <StepCard
              number={3}
              title="Ask for a Review"
              description="Contact us to have the design reviewed. A design pack is issued only after an engineer has checked and approved it."
            />
          </div>
          <div className="text-center mt-10">
            <Link href="/calculator?demo=true">
              <Button size="lg" className="h-14 px-8 text-lg font-heading font-bold gap-2">
                Open the Calculator — Free
                <ArrowRight className="w-5 h-5" />
              </Button>
            </Link>
            <p className="text-sm text-muted-foreground mt-3">No login required. Results are preliminary and not for construction.</p>
          </div>
        </div>
      </section>

      {/* What Your TWC Gets */}
      <section className="py-16 bg-background">
        <div className="container">
          <div className="text-center mb-12">
            <h2 className="font-heading text-3xl sm:text-4xl font-bold">
              What Your TWC Gets
            </h2>
            <p className="text-muted-foreground mt-3 text-lg max-w-2xl mx-auto">
              A design pack is issued only after engineering review. It gives the TWC a consistent record to review.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-5xl mx-auto">
            <FeatureCard icon={<FileCheck className="w-7 h-7" />} title="Named Designer, Checker and Approver" description="Each pack records who designed, checked and approved that revision, with dates and the check category." />
            <FeatureCard icon={<Calculator className="w-7 h-7" />} title="Calculation Steps and Inputs" description="The calculation steps with the parameters, factors and bearing checks used, so they can be followed and checked." />
            <FeatureCard icon={<Shield className="w-7 h-7" />} title="Independent Check" description="The checker is a different person from the designer, at the check category the designer sets for the design." />
            <FeatureCard icon={<Target className="w-7 h-7" />} title="Cohesive & Granular Subgrades" description="Separate calculation methodologies for clay and granular soils, with optional geosynthetic reinforcement." />
            <FeatureCard icon={<Truck className="w-7 h-7" />} title="Rig Track Dimensions" description="Track dimensions for a list of Liebherr, Bauer and Soilmec rigs. Track pressures come from the supplier's loading data, not from a list." />
            <FeatureCard icon={<FileText className="w-7 h-7" />} title="Print-Ready A4 Format" description="Professional layout ready for printing, filing, or attaching to the temporary works register." />
          </div>
        </div>
      </section>

      {/* Why This Matters to Your Business */}
      <section className="py-16 bg-muted/30">
        <div className="container">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-12">
              <h2 className="font-heading text-3xl sm:text-4xl font-bold">
                Why This Matters to Your Business
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <BenefitCard
                title="For Your Contracts Team"
                items={[
                  "Free preliminary thickness for early pricing of stone",
                  "No account or payment needed to run calculations",
                  "A consistent starting point across projects",
                  "Design review is arranged directly with us",
                ]}
              />
              <BenefitCard
                title="For Your Site Agents"
                items={[
                  "Run a calculation the day the question comes up",
                  "See every calculation step, not just a number",
                  "Out-of-range cases are refused, with the reason",
                  "Preliminary results are not for construction",
                ]}
              />
              <BenefitCard
                title="For Your TWC"
                items={[
                  "Consistent format every time",
                  "Inputs and calculation steps set out for checking",
                  "Unique reference and revision for the TW register",
                  "Designer, checker and approver named on an issued pack",
                ]}
              />
              <BenefitCard
                title="For Your Business"
                items={[
                  "An earlier view of likely platform thickness",
                  "Fewer surprises when the design is done",
                  "A clear route from preliminary figure to reviewed design",
                  "One record of what was designed, checked and approved",
                ]}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Who Is This For */}
      <section className="py-16 bg-background">
        <div className="container">
          <div className="text-center mb-12">
            <h2 className="font-heading text-3xl sm:text-4xl font-bold">
              Built for UK Piling & Ground Improvement
            </h2>
            <p className="text-muted-foreground mt-3 text-lg max-w-2xl mx-auto">
              For the companies that need a working platform on every project.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-w-4xl mx-auto">
            {[
              { icon: <Building2 className="w-5 h-5" />, label: "CFA & Bored Piling Contractors" },
              { icon: <Truck className="w-5 h-5" />, label: "Driven Piling Specialists" },
              { icon: <Target className="w-5 h-5" />, label: "Mini Piling & Restricted Access" },
              { icon: <Building2 className="w-5 h-5" />, label: "Ground Improvement Contractors" },
              { icon: <Users className="w-5 h-5" />, label: "Principal Contractors with Piling Divisions" },
              { icon: <HardHat className="w-5 h-5" />, label: "Temporary Works Coordinators" },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-3 p-4 rounded-lg border border-border bg-card">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary shrink-0">
                  {item.icon}
                </div>
                <span className="font-medium text-sm">{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Trusted By / Industry Names */}
      <section className="py-12 bg-muted/20 border-y border-border">
        <div className="container">
          <p className="text-center text-sm text-muted-foreground mb-6 font-medium uppercase tracking-wider">
            Designed for companies like
          </p>
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-3 max-w-4xl mx-auto">
            {TARGET_COMPANIES.map((name) => (
              <span key={name} className="text-sm text-muted-foreground/70 font-medium whitespace-nowrap">
                {name}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* CPD Upsell */}
      <section className="py-16 bg-background">
        <div className="container">
          <div className="max-w-3xl mx-auto">
            <Card className="border-2 border-primary/30 overflow-hidden">
              <CardContent className="p-0">
                <div className="bg-primary/5 p-6 sm:p-8 border-b border-primary/10">
                  <div className="flex items-start gap-4">
                    <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <GraduationCap className="w-7 h-7 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-heading text-2xl font-bold">CPD for Your Team</h3>
                      <p className="text-primary font-medium mt-1">"BRE470 Compliance Made Simple" — 1 Hour</p>
                    </div>
                  </div>
                </div>
                <div className="p-6 sm:p-8">
                  <p className="text-muted-foreground leading-relaxed mb-6">
                    I deliver a 1-hour CPD presentation covering the BRE470 design methodology, common failure modes, and how to use the design tool. Aimed at TWCs, site agents, piling managers, and graduate engineers. Online or in-person, at a time that suits your team.
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
                    <MiniStat label="Duration" value="1 Hour" />
                    <MiniStat label="Format" value="Online / In-Person" />
                    <MiniStat label="Cost" value="£19.99/person" />
                    <MiniStat label="CPD Hours" value="1 CPD Hour" />
                  </div>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <Link href="/cpd">
                      <Button size="lg" className="w-full sm:w-auto gap-2">
                        <GraduationCap className="w-5 h-5" />
                        Book a CPD Presentation
                      </Button>
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* About David Miller */}
      <section className="py-16 bg-muted/30">
        <div className="container">
          <div className="max-w-3xl mx-auto">
            <Card className="border border-border overflow-hidden">
              <CardContent className="p-8 sm:p-10">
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
                <p className="text-muted-foreground leading-relaxed mb-4">
                  Over 25 years of experience in UK temporary works design, including piling platforms, crane bases, excavation support, and falsework.
                </p>
                <p className="text-muted-foreground leading-relaxed mb-6">
                  Need a design, or specialist guidance beyond what the calculator covers? I offer one-to-one consultation for complex scenarios — slopes greater than 1 in 10, unusual loading conditions, multi-rig platforms, and bespoke designs.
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
                      07900 984900
                    </Button>
                  </a>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-20 bg-primary text-primary-foreground">
        <div className="container text-center">
          <h2 className="font-heading text-3xl sm:text-4xl font-bold">
            Start With a Preliminary Figure.
          </h2>
          <p className="text-lg mt-4 max-w-xl mx-auto opacity-90">
            Free to use. Not for construction until an engineer has checked and approved the design.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center mt-8">
            <Link href="/calculator">
              <Button size="lg" variant="secondary" className="h-14 px-8 text-lg font-heading font-bold gap-2">
                <Calculator className="w-5 h-5" />
                Open the Calculator
                <ArrowRight className="w-5 h-5" />
              </Button>
            </Link>
            <a href="mailto:temporaryworksconsultingltd@outlook.com">
              <Button size="lg" variant="outline" className="h-14 px-8 text-lg font-heading border-white/30 text-white hover:bg-white/10 gap-2">
                Ask for a Design Review
              </Button>
            </a>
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
                <li><Link href="/cpd" className="hover:text-primary transition-colors">CPD Presentation</Link></li>
                <li><Link href="/blog" className="hover:text-primary transition-colors">Knowledge Base</Link></li>
                <li><Link href="/" className="hover:text-primary transition-colors">Home</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-heading font-bold text-sm mb-3">Resources</h4>
              <ul className="space-y-1.5 text-sm text-muted-foreground">
                <li><Link href="/blog/what-is-bre470" className="hover:text-primary transition-colors">What Is BRE470?</Link></li>
                <li><Link href="/blog/how-to-design-working-platform" className="hover:text-primary transition-colors">How to Design a Working Platform</Link></li>
                <li><Link href="/blog/temporary-works-coordinator-guide" className="hover:text-primary transition-colors">TWC Guide to Platform Certificates</Link></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-border mt-8 pt-6 text-center text-xs text-muted-foreground">
            © {new Date().getFullYear()} Temporary Works Consulting Ltd. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}

// ─── Sub-components ─────────────────────────────────────────────────────

function StatItem({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <div className="flex items-center justify-center gap-3">
      {icon}
      <div>
        <div className="text-xl sm:text-2xl font-heading font-bold">{value}</div>
        <div className="text-xs sm:text-sm opacity-90">{label}</div>
      </div>
    </div>
  );
}

function ProblemCard({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <Card className="border border-red-500/20 bg-red-500/5">
      <CardContent className="pt-6">
        <div className="w-12 h-12 rounded-lg bg-red-500/10 flex items-center justify-center text-red-500 mb-4">
          {icon}
        </div>
        <h3 className="font-heading text-lg font-bold mb-2">{title}</h3>
        <p className="text-muted-foreground text-sm leading-relaxed">{description}</p>
      </CardContent>
    </Card>
  );
}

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

function BenefitCard({ title, items }: { title: string; items: string[] }) {
  return (
    <Card className="border border-border">
      <CardContent className="pt-6">
        <h3 className="font-heading text-lg font-bold mb-4">{title}</h3>
        <ul className="space-y-2.5">
          {items.map((item) => (
            <li key={item} className="flex items-start gap-2 text-sm">
              <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 shrink-0" />
              <span className="text-muted-foreground">{item}</span>
            </li>
          ))}
        </ul>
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

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-center p-3 rounded-lg bg-muted/50">
      <div className="text-xs text-muted-foreground mb-1">{label}</div>
      <div className="text-sm font-bold">{value}</div>
    </div>
  );
}
