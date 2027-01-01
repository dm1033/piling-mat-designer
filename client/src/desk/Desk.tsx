import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ClipboardCheck,
  FileText,
  FileInput,
  FolderOpen,
  Save,
  X,
  Download,
  Mail,
  Columns2,
  CircleAlert,
} from "lucide-react";
import { calculateDesign, ENGINE_VERSION } from "@shared/bre470-calc";
import { readInputs } from "@/lib/calculator-form";
import AuditTrail from "@/components/AuditTrail";
import { PLATFORM_NOTICE, PRELIMINARY, PROCEDURE_NOTICE } from "@shared/review";
import { packFields, inspectionStages } from "@shared/project-pack";
import { SheetViewer } from "../trial/Sheet";
import { describeBrief } from "../trial/brief";
import { downloadText } from "../trial/Project";
import {
  draftRecord,
  loadWork,
  saveWork,
  trainingBrief,
  MAX_SIZE,
  type WorkingFile,
} from "./record";
import { Invitations, Guide, publicUrl } from "./Resources";
import Comparisons from "./Comparisons";

function Reader({ open }: { open: (v: WorkingFile) => void }) {
  const [body, setBody] = useState("");
  const [msg, setMsg] = useState("");
  function read(text: string) {
    try {
      open(loadWork(text));
    } catch {
      setMsg(
        "This brief is incomplete or has changed. Ask for the original saved text file or open an unchanged working file. Never guess missing values."
      );
    }
  }
  return (
    <div className="reader">
      <div className="controls">
        <h2>Open a brief</h2>
        <p>
          Choose the customer’s saved text file or one of your own working
          files. You can also paste the full enquiry from the email.
        </p>
        <label className="file">
          Project brief or working file
          <input
            type="file"
            accept=".txt,.json"
            onChange={async e => {
              const file = e.currentTarget.files?.[0];
              e.currentTarget.value = "";
              if (!file) return;
              if (file.size > MAX_SIZE) {
                setMsg("Select a text or working file under 128 KB.");
                return;
              }
              try {
                read(await file.text());
              } catch {
                setMsg("Could not open the file. Paste the brief instead.");
              }
            }}
          />
        </label>
        <label>
          Enquiry text
          <textarea
            value={body}
            onChange={e => {
              setBody(e.target.value);
              setMsg("");
            }}
            maxLength={MAX_SIZE}
            rows={7}
            autoComplete="off"
            spellCheck={false}
            placeholder="Paste from PILING MAT ENQUIRY through the matching END line."
          />
        </label>
        {msg && (
          <p className="notice" role="alert">
            {msg}
          </p>
        )}
        <div className="actions">
          <button
            className="btn primary"
            disabled={!body.trim()}
            onClick={() => read(body)}
          >
            <FileInput /> Read enquiry
          </button>
          <button
            className="btn secondary"
            onClick={() => read(describeBrief(trainingBrief))}
          >
            <FolderOpen /> Try a sample
          </button>
        </div>
      </div>
      <aside className="instructions">
        <span className="kicker">For David Miller</span>
        <h2>Check the source first</h2>
        <p>
          Verify the sender, project, original supplier sheet, ground
          investigation and site plan. Treat every imported field as a customer
          statement.
        </p>
        <p>
          The desk runs the shared calculation again. Compare it with your
          independent checks and the licensed BR 470 (BRE 2004) reference.
        </p>
        <p className="notice">
          The calculation method still needs validation. This workspace cannot
          approve, stamp or issue a construction design.
        </p>
        <h3>Keep project data private</h3>
        <p>
          Entries stay in this browser tab. Save your working file to protected
          project storage before you leave. The file includes personal details
          and private notes.
        </p>
      </aside>
    </div>
  );
}
function Working({
  initial,
  close,
}: {
  initial: WorkingFile;
  close: () => void;
}) {
  const [w, set] = useState(initial),
    [confirm, ask] = useState(false),
    [msg, say] = useState("");
  const raw = describeBrief(w.brief),
    id = w.brief.reference;
  const input = readInputs(w.brief.form);
  const outcome = calculateDesign(input);
  const result = outcome.status === "refuse" ? null : outcome;
  const dirty = useRef(false);
  function change(fields: Partial<WorkingFile>) {
    set({ ...w, ...fields });
    dirty.current = true;
    say("");
  }
  useEffect(() => {
    function leave(e: BeforeUnloadEvent) {
      if (dirty.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener("beforeunload", leave);
    return () => window.removeEventListener("beforeunload", leave);
  }, []);
  const count = packFields.filter(([k]) => w.pack[k].trim()).length;
  return (
    <article className="working">
      <div className="stamp">{PRELIMINARY}</div>
      <div className="row">
        <div>
          <span className="tag">
            {id} &nbsp; / &nbsp;{" "}
            {id === trainingBrief.reference
              ? "Training example"
              : "Customer enquiry"}
          </span>
          <h2>{w.brief.info.project}</h2>
          <p>
            {w.brief.info.company} · {w.brief.info.location}
          </p>
        </div>
        <div className="actions">
          <button
            className="btn dark"
            onClick={() => {
              downloadText(id + "-private.json", saveWork(w));
              dirty.current = false;
              say(
                "Working file prepared. Confirm the download and store it securely."
              );
            }}
          >
            <Save /> Save working file
          </button>
          <button
            className="btn secondary"
            onClick={() => (dirty.current ? ask(true) : close())}
          >
            <X /> Close
          </button>
        </div>
      </div>
      {msg && (
        <p role="status" className="notice">
          {msg}
        </p>
      )}
      {confirm && (
        <div className="notice actions" role="alert">
          Discard unsaved changes?
          <button className="link" onClick={close}>
            Discard and close
          </button>
          <button className="link" onClick={() => ask(false)}>
            Keep working
          </button>
        </div>
      )}
      <div className="reader">
        <aside className="controls review-inputs">
          <h3>Customer’s brief</h3>
          <pre tabIndex={0}>{raw}</pre>
          <p className="hint">
            Confirm these values against the source records. If anything
            changes, request a revised enquiry.
          </p>
        </aside>
        <div className="board">
          <div className="result">
            <div>
              <span className="eyeline">Unverified working calculation</span>
              <h3>
                {result ? (
                  <>
                    <b>{result.designThicknessMm}</b> mm
                  </>
                ) : (
                  "Bespoke assessment"
                )}
              </h3>
            </div>
          </div>
          <SheetViewer input={input} thickness={result?.designThicknessMm} />
          {outcome.status === "refuse" ? (
            <p className="notice">{outcome.reason}</p>
          ) : (
            <>
              {outcome.warnings.map(warn => (
                <p className="notice" key={warn}>
                  {warn}
                </p>
              ))}
              <AuditTrail result={outcome} />
            </>
          )}
          <p className="privacy-note">
            Engine {ENGINE_VERSION}. No independent verification is recorded. A
            site plan must establish working positions, boundaries and actual
            track geometry.
          </p>
        </div>
      </div>
      <div className="record">
        <div className="row">
          <h2>Review worksheet</h2>
          <strong>
            {count} of {packFields.length} sections drafted
          </strong>
        </div>
        <p>
          Use the evidence for this revision. Record unresolved items
          explicitly. Completion of the worksheet cannot release a design.
        </p>
        <div className="desk-fields">
          <label>
            Working revision
            <input
              maxLength={24}
              value={w.revision}
              onChange={e => change({ revision: e.target.value })}
            />
          </label>
          <label>
            Private notes<span>These stay in the working file.</span>
            <textarea
              rows={4}
              maxLength={3000}
              value={w.notes}
              onChange={e => change({ notes: e.target.value })}
            />
          </label>
          {packFields.map(([k, label, hint]) => (
            <label key={k}>
              {label}
              <span>{hint}</span>
              <textarea
                rows={6}
                maxLength={1200}
                value={w.pack[k]}
                aria-label={label}
                onChange={e =>
                  change({ pack: { ...w.pack, [k]: e.target.value } })
                }
              />
            </label>
          ))}
        </div>
        <details className="inspection">
          <summary>Inspection and test plan prompts</summary>
          {inspectionStages.map(([label, who, what, record]) => (
            <div key={label}>
              <b>
                {label} · {who}
              </b>
              <p>{what}</p>
              <small>{record}</small>
            </div>
          ))}
        </details>
        <div className="actions">
          <button
            className="btn secondary"
            onClick={() => downloadText(id + "-draft.txt", draftRecord(w))}
          >
            <Download /> Save draft sections
          </button>
          <span className="hint">
            The draft text excludes private notes. It contains no signature or
            check certificate.
          </span>
        </div>
        <p className="notice">
          {PROCEDURE_NOTICE} {PLATFORM_NOTICE}
        </p>
      </div>
    </article>
  );
}
function Desk() {
  const [tab, set] = useState("review");
  const [file, show] = useState<WorkingFile | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  function open(work: WorkingFile | null) {
    show(work);
    requestAnimationFrame(() => title.current?.focus());
  }
  return (
    <div className="desk">
      <header>
        <div className="wrap row">
          <div className="identity">
            <img src="/brand/logo.webp" width="48" height="48" alt="" />
            Temporary Works <span>Consulting &amp; Design Ltd</span>
          </div>
          <a href={publicUrl} rel="noreferrer" target="_blank">
            Public trial
          </a>
        </div>
      </header>
      <main className="wrap">
        <span className="kicker">Private workspace</span>
        <h1 tabIndex={-1} ref={title}>
          Piling mat review desk
        </h1>
        <nav className="tabs" aria-label="Workspace">
          <button aria-pressed={tab === "review"} onClick={() => set("review")}>
            <ClipboardCheck /> Project review
          </button>
          <button
            aria-pressed={tab === "outreach"}
            onClick={() => set("outreach")}
          >
            <Mail /> Contractor invitations
          </button>
          <button aria-pressed={tab === "checks"} onClick={() => set("checks")}>
            <FileText /> Release checks
          </button>
          <button
            aria-pressed={tab === "examples"}
            onClick={() => set("examples")}
          >
            <Columns2 /> Worked examples
          </button>
        </nav>
        <section hidden={tab !== "review"}>
          {file ? (
            <Working initial={file} close={() => open(null)} />
          ) : (
            <Reader open={open} />
          )}
        </section>
        <section hidden={tab !== "outreach"}>
          <Invitations />
        </section>
        <section hidden={tab !== "checks"}>
          <Guide />
        </section>
        <section hidden={tab !== "examples"}>
          <Comparisons />
        </section>
      </main>
      <footer className="wrap">
        <CircleAlert /> Preliminary work only. No online checkout or document
        issue.
      </footer>
      <div className="print-only">
        {PRELIMINARY} · Use the protected working file. No construction document
        has been issued.
      </div>
    </div>
  );
}
createRoot(document.getElementById("app")!).render(<Desk />);
