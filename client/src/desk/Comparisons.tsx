import { useRef, useState } from "react";
import { Download, FolderOpen } from "lucide-react";
import { PRELIMINARY } from "@shared/review";
import { ENGINE_VERSION } from "@shared/bre470-calc";
import type { NumericKey } from "@/lib/calculator-form";
import AuditTrail from "@/components/AuditTrail";
import { inputLabels } from "../trial/brief";
import { downloadText } from "../trial/Project";
import {
  cases,
  caseName,
  caseFileName,
  caseIndex,
  emptyCase,
  expectedLabels,
  quantities,
  compare,
  exportCase,
  readCase,
  type Entry,
} from "./comparison";

type Slot = { data: Entry; report?: ReturnType<typeof compare> };
export default function Comparisons() {
  const [slots, save] = useState<Slot[]>(() =>
    cases.map((_, i) => ({ data: emptyCase(i) }))
  );
  const [i, select] = useState(0),
    [error, fail] = useState(""),
    [clearing, confirmClear] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const output = useRef<HTMLDivElement>(null);
  const { data, report } = slots[i];
  const p = data.form;
  function show(index: number) {
    select(index);
    fail("");
    confirmClear(false);
  }
  function store(index: number, d: Entry, report?: Slot["report"]) {
    save(all =>
      all.map((slot, n) => (n === index ? { data: d, report } : slot))
    );
    show(index);
  }
  function update(d: Partial<Entry>) {
    store(i, { ...data, ...d });
  }
  function run() {
    try {
      store(i, data, compare(data));
      requestAnimationFrame(() => output.current?.focus());
    } catch (e) {
      fail(e instanceof Error ? e.message : "Check the source inputs.");
    }
  }
  const [pending, open] = useState<Entry | null>(null);
  function apply(incoming: Entry) {
    store(caseIndex(incoming), incoming, compare(incoming));
    open(null);
  }
  const input = (key: NumericKey) => (
    <label key={key}>
      {inputLabels[key].replace("kN/m3", "kN/m³").replace("(deg)", "(°)")}
      <input
        name={"example-" + key}
        required
        maxLength={32}
        inputMode="decimal"
        value={p[key]}
        onChange={ev => update({ form: { ...p, [key]: ev.target.value } })}
      />
    </label>
  );
  const ask = (key: "unusualLoading" | "waterTableNear") => (
    <label>
      {inputLabels[key]}
      <select
        name={"example-" + key}
        required
        value={p[key]}
        onChange={ev => update({ form: { ...p, [key]: ev.target.value } })}
      >
        <option value="">Choose one</option>
        <option value="no">No</option>
        <option value="yes">Yes</option>
      </select>
    </label>
  );
  return (
    <div className="comparisons resources">
      <div className="row">
        <h2>Compare independent calculations</h2>
        <input
          hidden
          type="file"
          ref={file}
          accept=".json"
          aria-label="Load comparison JSON"
          onChange={async ev => {
            const f = ev.currentTarget.files?.[0];
            ev.currentTarget.value = "";
            if (!f) return;
            try {
              if (f.size > 32768) throw Error();
              const e = readCase(await f.text());
              open(e);
              fail("");
            } catch {
              fail(
                "Choose a complete preliminary comparison JSON file from this desk."
              );
            }
          }}
        />
        <button
          type="button"
          className="btn secondary"
          onClick={() => file.current?.click()}
        >
          <FolderOpen /> Open comparison
        </button>
      </div>
      <p>
        Use a separate calculation for each ground type, with and without
        reinforcement. Enter the source values before revealing the software
        result. Keep licensed pages and customer details out of the form. Files
        and calculations stay on this device.
      </p>
      {pending && (
        <div className="notice">
          <strong>
            {caseName(caseIndex(pending))} · {pending.source}
          </strong>
          <p>
            Opening this file replaces that case in this tab. Previous
            comparison results are discarded and recalculated.
          </p>
          <div className="actions">
            <button
              className="btn dark"
              type="button"
              onClick={() => apply(pending)}
            >
              Replace and recalculate
            </button>
            <button
              className="btn secondary"
              type="button"
              onClick={() => open(null)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      <div className="case-grid">
        {slots.map(({ data: d, report: r }, index) => (
          <button
            key={index}
            type="button"
            aria-pressed={i === index}
            onClick={() => show(index)}
          >
            {caseName(index)}
            <small>
              {r
                ? r.result.status === "refuse"
                  ? "Refused"
                  : r.rows.some(v => v.difference !== 0)
                    ? "Differences found"
                    : "Compared"
                : d.source || d.revision || d.form.W
                  ? "In progress"
                  : "Awaiting example"}
            </small>
          </button>
        ))}
      </div>
      <form
        className="reader"
        key={i}
        autoComplete="off"
        onSubmit={ev => {
          ev.preventDefault();
          run();
        }}
      >
        <div className="controls">
          <h3>{caseName(i)}</h3>
          <label>
            Source reference
            <input
              required
              name="example-source"
              maxLength={150}
              value={data.source}
              onChange={ev => update({ source: ev.target.value })}
            />
          </label>
          <div className="pair">
            <label>
              Revision and date
              <input
                required
                name="example-revision"
                maxLength={150}
                value={data.revision}
                onChange={ev => update({ revision: ev.target.value })}
              />
            </label>
            <label>
              Prepared by
              <input
                required
                name="example-preparedBy"
                maxLength={150}
                value={data.preparedBy}
                onChange={ev => update({ preparedBy: ev.target.value })}
              />
            </label>
          </div>
          <h3>Plant and ground inputs</h3>
          <div className="pair">
            {input("W")}
            {input("slopePercent")}
            {input("L1")}
            {input("q1k")}
            {input("L2")}
            {input("q2k")}
            {input("phiPlatform")}
            {input("gammaPlatform")}
            {p.subgradeType === "granular" ? (
              <>
                {input("phiSubgrade")}
                {input("gammaSubgrade")}
                {ask("waterTableNear")}
              </>
            ) : (
              input("cu")
            )}
            {ask("unusualLoading")}
            {p.useReinforcement && input("Tult")}
          </div>
        </div>
        <div className="controls">
          <h3>Independent results</h3>
          <p>
            Enter the bearing resistances for the subgrade (Rs) and platform
            (Rp) and the unreinforced depths (Du) for both cases. Use the
            governing depth for the selected configuration, before final
            rounding.
          </p>
          <div className="pair">
            {quantities.map(k => (
              <label key={k}>
                {expectedLabels[k]}
                <input
                  required
                  name={"expected-" + k}
                  maxLength={32}
                  inputMode="decimal"
                  value={data.expected[k]}
                  onChange={ev =>
                    update({
                      expected: { ...data.expected, [k]: ev.target.value },
                    })
                  }
                />
              </label>
            ))}
          </div>
          <div className="actions">
            <button type="submit" className="btn primary">
              Compare values
            </button>
            {clearing ? (
              <>
                <button
                  className="link"
                  type="button"
                  onClick={() => store(i, emptyCase(i))}
                >
                  Confirm clear
                </button>
                <button
                  type="button"
                  className="link"
                  onClick={() => confirmClear(false)}
                >
                  Keep values
                </button>
              </>
            ) : (
              <button
                className="link"
                type="button"
                onClick={() => confirmClear(true)}
              >
                Clear case
              </button>
            )}
          </div>
          {error && (
            <p className="notice" role="alert">
              {error}
            </p>
          )}
          <p className="hint">
            No tolerance is assumed. Investigate differences, refusals and
            warnings with reference to the licensed guidance. Matching numbers
            alone cannot validate the method, authorise issue or enable
            checkout.
          </p>
          <p className="hint">
            Save each completed comparison to protected storage before closing
            or refreshing the tab.
          </p>
        </div>
      </form>
      {report && (
        <div className="record" ref={output} tabIndex={-1}>
          <div className="stamp">{PRELIMINARY}</div>
          <div className="row">
            <h3>
              {caseName(i)} · {data.source}
            </h3>
            <button
              type="button"
              className="btn dark"
              onClick={() => downloadText(caseFileName(i), exportCase(data))}
            >
              <Download /> Save comparison
            </button>
          </div>
          <p>
            {data.revision} · {data.preparedBy} · {ENGINE_VERSION}
          </p>
          {report.result.status === "refuse" ? (
            <p className="notice">
              {report.result.reason} No numerical comparison available.
            </p>
          ) : (
            <>
              <p>
                Difference is the software value minus the independent value.
                The table displays the underlying numeric precision. Check the
                full calculation trail, including the factors, any search steps
                and rounding.
              </p>
              <div
                className="matrix"
                role="region"
                aria-label="Calculation comparison"
                tabIndex={0}
              >
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Quantity</th>
                      <th scope="col">Independent</th>
                      <th scope="col">Software</th>
                      <th scope="col">Difference</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.rows.map(r => (
                      <tr key={r.key}>
                        <th scope="row">{r.label}</th>
                        <td>{r.expected}</td>
                        <td>{r.actual}</td>
                        <td className={r.difference ? "changed" : ""}>
                          {r.difference}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {report.result.warnings.map(w => (
                <p key={w} className="notice">
                  {w}
                </p>
              ))}
              <AuditTrail result={report.result} />
            </>
          )}
        </div>
      )}
    </div>
  );
}
