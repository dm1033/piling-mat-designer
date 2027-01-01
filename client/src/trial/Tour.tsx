import {
  Calculator,
  ArrowUpRight,
  ArrowRight,
  Link2,
  Play,
  Mail,
  Download,
} from "lucide-react";
import {
  COMPANY,
  CONTACT,
  PRICE,
  REGISTERED_OFFICE,
  CONSULTANCY,
} from "@shared/service";
import {
  GROUND_NOTICE,
  PROCEDURE_NOTICE,
  PLATFORM_NOTICE,
  PRELIMINARY,
} from "@shared/review";
import { Brand } from "./Trial";

const chapters = [
  [
    0,
    "The brief",
    "Start with the loading sheet for the exact rig and configuration. This demonstration uses fictional project data.",
  ],
  [
    4,
    "Example",
    "Compare a section with the two load case plans. The example shows how the effective contact length changes. When the ground case needs a bespoke assessment, the calculator withholds the thickness. Ask an engineer about that job.",
  ],
  [
    15,
    "Plant loads",
    "Enter the track width, both effective loaded lengths and both characteristic track pressures from the supplier’s sheet.",
  ],
  [
    21,
    "Ground",
    "Check the site investigation, slope, platform material and any unusual loading. Give the document references and revisions for the project.",
  ],
  [
    25,
    "Enquiry",
    "Prepare the free enquiry. Open the draft, check its contents, attach the evidence you have permission to share and press Send in your own email app.",
  ],
  [
    32,
    "Review & pack",
    "David Miller checks the loads, ground and layout before any issue. One agreed standard pack includes calculations, drawings, project RAMS and an inspection and test plan. The trial is free without an account or card. The standard pack costs " +
      PRICE +
      ".",
  ],
] as const;
const stamp = (seconds: number) => "0:" + String(seconds).padStart(2, "0");
export function Tour({ origin }: { origin: string }) {
  const email =
    "mailto:?subject=" +
    encodeURIComponent("Free piling mat calculator and 45-second demo") +
    "&body=" +
    encodeURIComponent(
      [
        "Here’s a free piling mat example for our estimating and temporary works teams.",
        "Try the calculator\n" + origin + "/calculator/",
        "Watch the 45-second demo\n" + origin + "/demo/",
        "It’s preliminary and cannot be used for construction. The first enquiry is free. For an agreed standard pack (" +
          PRICE +
          "), David Miller checks the design before issue.",
      ].join("\n\n")
    );
  return (
    <>
      <a className="skip" href="#film">
        Skip to demo
      </a>
      <header className="tour-head">
        <div className="wrap row">
          <Brand href="/" />
          <a href="/calculator/" className="btn dark">
            <Calculator aria-hidden /> Try it free
          </a>
        </div>
      </header>
      <main>
        <section className="cinema" aria-labelledby="headline">
          <div className="wrap">
            <div className="tour-copy">
              <span className="kicker">45-second demo</span>
              <h1 id="headline">Pricing a piling job?</h1>
              <p>
                See which figures to take from the rig loading sheet, compare
                both load cases and send David Miller a brief for review.
              </p>
              <div className="tour-start">
                <a className="btn primary" href="/calculator/">
                  Try the free calculator <ArrowRight aria-hidden />
                </a>
                <small>No account or card needed</small>
              </div>
            </div>
            <div className="tour-screen" id="film">
              <div className="tour-player">
                <video
                  width={1440}
                  height={810}
                  controls
                  playsInline
                  muted
                  preload="none"
                  poster="/demo/poster.jpg"
                  src="/demo/piling-mat-demo.mp4"
                  aria-label="Piling mat designer, a 45-second silent demo with text on screen"
                  aria-describedby="film-help"
                >
                  <track
                    src="/demo/chapters.vtt"
                    kind="chapters"
                    srcLang="en"
                    label="Chapters"
                  />
                  <a href="/demo/piling-mat-demo.mp4">Open the MP4</a>
                </video>
                <button
                  id="play"
                  hidden
                  type="button"
                  aria-label="Play 45-second demo"
                >
                  <Play aria-hidden fill="currentColor" />
                </button>
              </div>
              <p id="film-help">
                Silent video with on-screen text.{" "}
                <a href="#transcript">Read the transcript</a>
              </p>
              <p id="loading" role="status" hidden>
                Loading the demo…
              </p>
              <p id="no-video" role="status" hidden>
                Video unavailable here.{" "}
                <a href="/demo/piling-mat-demo.mp4">Open the MP4</a> or read the
                transcript.
              </p>
            </div>
            <div
              className="jump"
              role="group"
              aria-label="Jump to a chapter"
              hidden
            >
              {chapters.map(([time, name]) => (
                <button key={time} type="button" data-time={time}>
                  <span>{stamp(time)}</span> {name}
                </button>
              ))}
            </div>
            <p className="tour-warning">{PRELIMINARY}</p>
          </div>
        </section>
        <div className="share-strip">
          <div className="wrap row">
            <strong>Share with your team</strong>
            <div className="actions">
              <button type="button" id="copy" hidden>
                <Link2 aria-hidden /> Copy both links
              </button>
              <a href={email}>
                <Mail aria-hidden /> Email links
              </a>
              <a href="/demo/piling-mat-demo.mp4" download>
                <Download aria-hidden /> Download MP4
              </a>
            </div>
          </div>
          <p className="wrap" role="status" id="copied"></p>
        </div>
        <section className="wrap section tour-pack">
          <div>
            <span className="kicker">Your project</span>
            <h2>Bring the load sheet, ground report and site plan.</h2>
            <p>
              Your first enquiry is free. Reference the actual plant, loading,
              ground data and proposed fill. Check the email draft and send it
              from your own account. David will confirm scope, timing and any
              missing information before work starts.
            </p>
            <a href="/project/" className="btn dark">
              Prepare a free enquiry <ArrowRight aria-hidden />
            </a>
            <div className="tour-docs">
              <a href="/piling-mat-checklist.pdf" download>
                <Download aria-hidden /> Fillable checklist (PDF)
              </a>
              <a href="/piling-mat-guide.pdf">
                Estimator’s guide (PDF) <ArrowUpRight aria-hidden />
              </a>
            </div>
          </div>
          <aside aria-label="Standard pack">
            <strong>{PRICE}</strong> <span>per standard pack</span>
            <p>
              One agreed project and plant configuration. David Miller CEng MSc
              checks the design before any pack is issued.
            </p>
            <ul>
              <li>Calculations and dimensioned drawings</li>
              <li>Risk assessment and method statement (RAMS)</li>
              <li>Inspection and test plan (ITP)</li>
            </ul>
            <div className="actions">
              <a href="/piling-mat-sample.pdf">
                Five-page sample <ArrowUpRight aria-hidden />
              </a>
              <a href="/piling-mat-drawing-a3.pdf">
                A3 drawing <ArrowUpRight aria-hidden />
              </a>
            </div>
          </aside>
        </section>
        <section className="wrap tour-notes">
          <h2>Before using any design</h2>
          <p>
            This example is for discussion only, with reference to BR 470 (BRE
            2004). Independent verification is outstanding. Never use trial
            figures for construction, ordering or plant operation.{" "}
            {GROUND_NOTICE} {PROCEDURE_NOTICE} {PLATFORM_NOTICE}
          </p>
          <details id="transcript">
            <summary>Video transcript</summary>
            {chapters.map(([time, label, words]) => (
              <div key={time}>
                <h3>
                  {stamp(time)} &nbsp; {label}
                </h3>
                <p>{words}</p>
              </div>
            ))}
          </details>
        </section>
      </main>
      <footer>
        <div className="wrap">
          <div>
            <b>{COMPANY}</b>
            <p>Registered in England and Wales · 17198188</p>
            <p>{REGISTERED_OFFICE}</p>
          </div>
          <div className="footer-links">
            <a href={"mailto:" + CONTACT}>{CONTACT}</a>
            <a href={CONSULTANCY + "/privacy.html"}>Privacy</a>
            <a href="/">Piling mat designer</a>
          </div>
        </div>
      </footer>
    </>
  );
}
