import { Suspense, useState, useEffect } from "react";
import {
  Calculator,
  CirclePlay,
  FileText,
  Download,
  Menu,
  X,
  Mail,
  DraftingCompass,
  ClipboardCheck,
  ShieldCheck,
  Layers3,
  CircleAlert,
  Check,
  Ruler,
  RotateCcw,
} from "lucide-react";
import { calculateDesign, type DesignInputs } from "@shared/bre470-calc";
import {
  COMPANY,
  PRICE,
  CONTACT,
  REGISTERED_OFFICE,
  CONSULTANCY,
  QUOTE_URL,
  TRUSTPILOT_URL,
} from "@shared/service";
import {
  PLATFORM_NOTICE,
  PROCEDURE_NOTICE,
  GROUND_NOTICE,
} from "@shared/review";
import AuditTrail from "@/components/AuditTrail";
import { SheetViewer } from "./Sheet";
import { Project } from "./Project";
import { example } from "./brief";
import { riskQuestions, inspectionStages } from "@shared/project-pack";

export const sampleFile = "/piling-mat-sample.pdf";
export const faq = [
  [
    "Is the first project free?",
    "You can try the calculator and prepare your first project enquiry free of charge. There’s no card or subscription. David confirms scope, timing and the " +
      PRICE +
      " fee for one standard project pack before work begins. Additional or unusual cases need a separate quote.",
  ],
  [
    "What do I need from my rig supplier?",
    "Obtain the loading sheet for the exact plant and configuration. Provide track width, both effective loaded lengths and both characteristic pressures. The rig catalogue suggests geometry only. Verify it against the supplier’s current sheet.",
  ],
  [
    "Can I build from the trial result?",
    "No. The figures in the demonstration are software examples. Independent worked examples and reference checks are still outstanding. Real project thicknesses are withheld pending engineering review. " +
      GROUND_NOTICE +
      " " +
      PROCEDURE_NOTICE,
  ],
  [
    "What if the calculator cannot give a result?",
    "Check the units against the original records. A steep slope, unusual loading or unsuitable ground can require a bespoke assessment. Send David the actual information so he can advise. Never change a value to force a result.",
  ],
  [
    "What must happen before the rig arrives?",
    "The site team must complete the project’s temporary works procedure, including any independent check, construction controls, inspections and testing. A Working Platform Certificate must be signed before plant is accepted onto the platform.",
  ],
  [
    "Where do my project details go?",
    "The calculator works in your browser. It stores no project records on this website and sets no analytics cookies. An enquiry opens in your own email app. You control what you send to the consultancy. A download remains on your device. The hosting provider may log requests to serve and secure the site.",
  ],
];
export function Brand({ href = "#top" }: { href?: string }) {
  return (
    <a className="brand" href={href}>
      <img src="/brand/logo.webp" alt="" width="52" height="52" />
      <span>
        Temporary Works <small>Consulting &amp; Design Ltd</small>
      </span>
    </a>
  );
}
function Navigation() {
  const [open, set] = useState(false);
  useEffect(() => {
    const close = () => set(false);
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("hashchange", close);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("hashchange", close);
      window.removeEventListener("keydown", esc);
    };
  }, []);
  return (
    <header className="nav">
      <div className="wrap">
        <Brand />
        <nav
          id="links"
          className={open ? "links show" : "links"}
          aria-label="Primary"
          onClick={() => set(false)}
        >
          <a href="#calculator">Free calculator</a>
          <a href="#pack">Design pack</a>
          <a href="#process">How it works</a>
          <a href="#questions">FAQs</a>
        </nav>
        <a href="#project" className="btn dark" onClick={() => set(false)}>
          <span>Start a project</span>
          <i>Start now</i>
        </a>
        <button
          type="button"
          className="menu"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-controls="links"
          aria-expanded={open}
          onClick={() => set(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  );
}
function Option({
  title,
  a,
  b,
  current,
  change,
}: {
  title: string;
  a: string;
  b: string;
  current: boolean;
  change: (v: boolean) => void;
}) {
  return (
    <fieldset>
      <legend>{title}</legend>
      <div className="switcher">
        <button
          type="button"
          aria-pressed={!current}
          onClick={() => change(false)}
        >
          {a}
        </button>
        <button
          type="button"
          aria-pressed={current}
          onClick={() => change(true)}
        >
          {b}
        </button>
      </div>
    </fieldset>
  );
}
export function InputReadout({ input: p }: { input: DesignInputs }) {
  return (
    <dl className="readings">
      <div>
        <dt>Track width</dt>
        <dd>{p.W} m</dd>
      </div>
      <div>
        <dt>Load case 1</dt>
        <dd>
          {p.L1} m · {p.q1k} kPa
        </dd>
      </div>
      <div>
        <dt>Load case 2</dt>
        <dd>
          {p.L2} m · {p.q2k} kPa
        </dd>
      </div>
      <div>
        <dt>Subgrade</dt>
        <dd>
          {p.subgradeType === "cohesive"
            ? "cu " + p.cu + " kPa"
            : p.phiSubgrade + "° · " + p.gammaSubgrade + " kN/m³"}
        </dd>
      </div>
      <div>
        <dt>Platform</dt>
        <dd>
          {p.phiPlatform}° · {p.gammaPlatform} kN/m³
        </dd>
      </div>
      {p.useReinforcement && (
        <div>
          <dt>Tult</dt>
          <dd>{p.Tult} kN/m</dd>
        </div>
      )}
    </dl>
  );
}
function Demo() {
  const [granular, setG] = useState(false),
    [reinforced, setR] = useState(false),
    [comparison, setB] = useState(false);
  const input = example(granular, reinforced, comparison);
  const result = calculateDesign(input);
  const ok = result.status !== "refuse";
  return (
    <div className="workbench">
      <div className="controls">
        <div className="row">
          <h3>Example inputs</h3>
          <button
            className="reset"
            type="button"
            onClick={() => {
              setG(false);
              setR(false);
              setB(false);
            }}
          >
            <RotateCcw /> Reset
          </button>
        </div>
        <Option
          title="Ground type"
          a="Cohesive"
          b="Granular"
          current={granular}
          change={setG}
        />
        <Option
          title="Platform"
          a="Unreinforced"
          b="Reinforced"
          current={reinforced}
          change={setR}
        />
        <Option
          title="Example pressures"
          a="Load set A"
          b="Load set B"
          current={comparison}
          change={setB}
        />
        <InputReadout input={input} />
        <p className="hint">
          Both examples use level ground and routine loading. Set B increases
          both example pressures by 50%. These are software test data only.
        </p>
        <a className="sample-tour" href="/demo/">
          <CirclePlay aria-hidden /> Watch the 45-second demo
        </a>
      </div>
      <div className="board">
        <div className={"result" + (!ok ? " caution" : "")} role="status">
          <div>
            <span className="eyeline">
              {ok ? "Example thickness" : "No thickness returned"}
            </span>
            {ok ? (
              <h3>
                <b>{result.designThicknessMm}</b> mm
              </h3>
            ) : (
              <h3>Ask an engineer</h3>
            )}
          </div>
          <span className="sample-badge">
            {ok ? <Layers3 /> : <CircleAlert />} Sample
          </span>
        </div>
        <SheetViewer
          input={input}
          thickness={ok ? result.designThicknessMm : undefined}
        />
        {!ok ? (
          <p className="notice">{result.reason}</p>
        ) : (
          <>
            {result.warnings.map(s => (
              <p className="notice" key={s}>
                {s}
              </p>
            ))}
            <Suspense fallback={null}>
              <AuditTrail result={result} deferSteps />
            </Suspense>
          </>
        )}
        <p className="privacy-note">
          These figures illustrate the software. Independent verification is
          outstanding. Never use them to specify a site.
        </p>
      </div>
    </div>
  );
}
function Pack() {
  const [panel, setPanel] = useState(0);
  const panels = [
    [
      DraftingCompass,
      "Calculations & drawings",
      "Trace both load cases through the calculation, then check the dimensioned section and each effective track footprint.",
    ],
    [
      ShieldCheck,
      "Risk assessment & method statement",
      "RAMS record hazards, the planned sequence of work, control owners and the actions to take when conditions change.",
    ],
    [
      ClipboardCheck,
      "Inspection & test plan",
      "The ITP sets out inspection stages, who checks the work, the agreed acceptance criteria and what evidence to keep.",
    ],
    [
      FileText,
      "Review & issue record",
      "David Miller must check the project evidence, calculations, drawings and site requirements. The issued record identifies the reviewer, date, revision and limitations.",
    ],
  ] as const;
  return (
    <section id="pack" className="pack section">
      <div className="wrap">
        <div className="pack-top">
          <div>
            <span className="kicker">Engineering review</span>
            <h2>
              One design pack. <em>{PRICE}</em>
            </h2>
            <p>
              For one working platform, one plant configuration and the agreed
              load cases. David confirms the scope and fee before work starts.
            </p>
          </div>
          <div className="pack-downloads">
            <a
              className="btn primary"
              href={sampleFile}
              target="_blank"
              rel="noreferrer"
            >
              <Download /> View sample PDF
            </a>
            <a
              className="plot-link"
              target="_blank"
              rel="noreferrer"
              href="/piling-mat-drawing-a3.pdf"
            >
              <DraftingCompass /> Open A3 drawing
            </a>
          </div>
        </div>
        <div className="pack-grid">
          <div className="panel-list">
            {panels.map(([Icon, title, desc], i) => (
              <button
                type="button"
                key={title}
                aria-pressed={panel === i}
                onClick={() => setPanel(i)}
              >
                <Icon />
                <span>
                  {title}
                  {panel === i && <small>{desc}</small>}
                </span>
              </button>
            ))}
          </div>
          <div className="preview" aria-live="polite">
            <div className="paper-head">
              <span>
                TWCD &nbsp; / &nbsp;{" "}
                {["DRAWINGS", "RAMS", "ITP", "REVIEW"][panel]}
              </span>
              <b>SAMPLE</b>
            </div>
            {panel === 0 ? (
              <SheetViewer
                input={example(false, false, false)}
                thickness={sampleThickness()}
              />
            ) : (
              <div className="paper-text">
                <h3>{panels[panel][1]}</h3>
                {panel === 1 ? (
                  riskQuestions.map(([t, q]) => (
                    <div key={t}>
                      <b>{t}</b>
                      <p>{q}</p>
                    </div>
                  ))
                ) : panel === 2 ? (
                  inspectionStages.map(([t, , , r]) => (
                    <div key={t}>
                      <b>{t}</b>
                      <p>{r}</p>
                    </div>
                  ))
                ) : (
                  <>
                    <div>
                      <b>Review status</b>
                      <p>Sample only. No engineering check has taken place.</p>
                    </div>
                    <div>
                      <b>Evidence required</b>
                      <p>
                        Ground investigation, supplier loading sheet, plant
                        configuration, site plan and material specification.
                      </p>
                    </div>
                    <div>
                      <b>Before issue</b>
                      <p>
                        Resolve questions, record the named reviewer’s decision
                        and confirm the exact project revision.
                      </p>
                    </div>
                  </>
                )}
                <div className="stamp">PRELIMINARY — NOT FOR CONSTRUCTION</div>
              </div>
            )}
          </div>
        </div>
        <p className="footnote">
          The contractor owns site implementation and must adopt
          project-specific RAMS and inspection arrangements. The design pack
          does not replace a separate independent check or a Working Platform
          Certificate.
        </p>
      </div>
    </section>
  );
}
function sampleThickness() {
  const result = calculateDesign(example(false, false, false));
  return result.status === "refuse" ? undefined : result.designThicknessMm;
}
function Process() {
  return (
    <section id="process" className="process section">
      <div className="wrap">
        <div className="bio">
          <img
            alt="David Miller"
            loading="lazy"
            width="105"
            height="105"
            src="/brand/david-miller.webp"
          />
          <div>
            <span className="kicker">Your reviewer</span>
            <h2>
              David Miller <small>CEng MSc</small>
            </h2>
            <p>Chartered civil engineer and director of {COMPANY}.</p>
          </div>
        </div>
        <div className="steps-copy">
          <div>
            <h3>Try a free example</h3>
            <p>
              Switch the ground type, reinforcement or loading. See the section,
              both plans and the calculation steps.
            </p>
          </div>
          <div>
            <h3>Send a project brief</h3>
            <p>
              Use your own data. Review the draft, attach your evidence and send
              it to David from your email account.
            </p>
          </div>
          <div>
            <h3>Get a named check</h3>
            <p>
              Agree the scope and fee. David reviews the evidence and resolves
              questions before he can issue a revision.
            </p>
          </div>
        </div>
        <div className="actions">
          <a href="#project" className="btn dark">
            Prepare my enquiry
          </a>
          <a
            className="btn secondary"
            href={
              "mailto:" +
              CONTACT +
              "?subject=15-minute%20piling%20mat%20walkthrough"
            }
          >
            <Mail /> Request a 15-minute walkthrough
          </a>
        </div>
      </div>
    </section>
  );
}
export function Trial({
  initial = "home",
}: {
  initial?: "home" | "calculator" | "project";
}) {
  const [project, set] = useState(initial === "project");
  const [tried, activate] = useState(project);
  useEffect(() => {
    function onHash() {
      const id = location.hash.slice(1);
      if (id === "project" || id === "calculator") {
        set(id === "project");
        if (id === "project") activate(true);
        requestAnimationFrame(() =>
          document
            .getElementById("calculator")
            ?.scrollIntoView({ block: "start" })
        );
      }
    }
    onHash();
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  return (
    <div id="top">
      <a href="#calculator" className="skip">
        Skip to calculator
      </a>
      <Navigation />
      <main>
        {initial === "home" && (
          <section className="hero">
            <img
              className="panorama"
              src="/brand/working-platform.webp"
              srcSet="/brand/working-platform-640.webp 640w, /brand/working-platform-900.webp 900w, /brand/working-platform.webp 1664w"
              sizes="100vw"
              alt="Tracked piling rig on a working platform at sunset"
              width={1664}
              height={936}
              fetchPriority="high"
            />
            <div className="wrap">
              <span className="kicker">
                <span>Working platforms &nbsp; /</span> BR 470 (BRE 2004)
              </span>
              <h1>Piling mat designer</h1>
              <p>
                Try a free calculation, then send your project to David Miller
                CEng MSc for checking. The <strong>{PRICE}</strong> pack
                includes dimensioned drawings, RAMS and an inspection and test
                plan.
              </p>
              <div className="actions">
                <a className="btn primary" href="#calculator">
                  <Calculator /> Try free calculator
                </a>
                <a className="btn ghost" href="/demo/">
                  <CirclePlay aria-hidden /> Watch 45-second demo
                </a>
              </div>
              <div className="hero-extra">
                <Check /> No account or card needed
              </div>
            </div>
          </section>
        )}
        <section id="calculator" className="calc section">
          <div id="project" />
          <div className="wrap">
            <div className="calc-heading">
              <div>
                <span className="kicker">
                  {project ? "Free enquiry" : "Interactive example"}
                </span>
                {initial === "home" ? (
                  <h2>
                    {project ? "Prepare your project" : "Try the calculator"}
                  </h2>
                ) : (
                  <h1>
                    {project ? "Prepare your project" : "Piling mat calculator"}
                  </h1>
                )}
              </div>
              <div className="switcher modes">
                <a
                  href="#calculator"
                  aria-current={!project ? "page" : undefined}
                >
                  <Calculator /> Free example
                </a>
                <a href="#project" aria-current={project ? "page" : undefined}>
                  <Ruler /> Your project
                </a>
              </div>
            </div>
            {initial !== "home" && (
              <h2 className="for-readers">
                {project
                  ? "Project information and enquiry"
                  : "Sample inputs and results"}
              </h2>
            )}
            <div hidden={project}>
              <Demo />
            </div>
            {tried && (
              <div hidden={!project}>
                <Project />
              </div>
            )}
            {!project && (
              <div className="cta-line">
                <p>
                  <strong>Have a site in mind?</strong> Enter your own plant and
                  ground data to prepare a free enquiry.
                </p>
                <a className="btn dark" href="#project">
                  Start a project
                </a>
              </div>
            )}
          </div>
        </section>
        <Suspense fallback={null}>
          <Pack />
        </Suspense>
        <Process />
        <section className="questions section" id="questions">
          <div className="wrap">
            <div>
              <span className="kicker">Before you begin</span>
              <h2>Common questions</h2>
              <p>Need help choosing the right route?</p>
              <a className="link" href={QUOTE_URL}>
                Ask for a bespoke quote
              </a>
            </div>
            <div>
              {faq.map(([q, a]) => (
                <details key={q}>
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>
      <footer>
        <div className="wrap">
          <Brand />
          <div className="legal">
            <p>{COMPANY} · Registered in England and Wales, no. 17198188</p>
            <p>{REGISTERED_OFFICE}</p>
          </div>
          <div className="footer-links">
            <a href={"mailto:" + CONTACT}>{CONTACT}</a>
            <a href="tel:+447900984900">07900 984900</a>
            <a href="/demo/">Watch the demo</a>
            <a href="/piling-mat-guide.pdf">Estimator’s guide (PDF)</a>
            <a href="/piling-mat-checklist.pdf">Brief checklist (PDF)</a>
            <a href="/piling-mat-invitation.pdf">Share the trial (PDF)</a>
          </div>
          <div className="under">
            <p>
              With reference to BR 470 (BRE 2004). {PROCEDURE_NOTICE}{" "}
              {PLATFORM_NOTICE}
            </p>
            <div>
              <a href={CONSULTANCY + "/privacy.html"}>Privacy</a>
              <a href={TRUSTPILOT_URL}>Trustpilot</a>
              <a href={CONSULTANCY}>Consultancy</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
