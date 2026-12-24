import { Sheet } from "./Sheet";
import { example } from "./brief";
import { calculateDesign } from "@shared/bre470-calc";
import { PRELIMINARY } from "@shared/review";
import { CONTACT, COMPANY } from "@shared/service";

// One-sheet tender discussion example. It can only use the regression
// fixture. There is no customer-data argument or certificate rendering.
export function SamplePlot() {
  const p = example(false, false, false);
  const result = calculateDesign(p);
  if (p.subgradeType !== "cohesive" || result.status === "refuse")
    throw Error("Check the sample inputs.");
  return (
    <div className="border">
      {["top", "bottom", "left", "right"].map(side => (
        <div key={side} className={"ticks " + side}>
          {(side === "top" || side === "bottom"
            ? ["1", "2", "3", "4", "5", "6", "7", "8"]
            : ["A", "B", "C", "D", "E", "F"]
          ).map(s => (
            <span key={s}>{s}</span>
          ))}
        </div>
      ))}
      <div className="page">
        <header>
          <strong>Working platform for tracked plant</strong>
          <span>BR 470 (BRE 2004) &nbsp; / &nbsp; SAMPLE</span>
        </header>
        <main>
          <div className="plans">
            <div className="view">
              <Sheet view="case1" input={p} />
            </div>
            <div className="view">
              <Sheet view="case2" input={p} />
            </div>
          </div>
          <div className="right-col">
            <div className="view">
              <Sheet
                view="section"
                input={p}
                thickness={result.designThicknessMm}
              />
            </div>
            <section>
              <h2>Load schedule</h2>
              <table>
                <thead>
                  <tr>
                    <th>Contact area</th>
                    <th>Width W</th>
                    <th>Length L</th>
                    <th>Pressure qk</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    [p.L1, p.q1k],
                    [p.L2, p.q2k],
                  ].map(([l, q], i) => (
                    <tr key={i}>
                      <td>Case {i + 1}</td>
                      <td>{p.W} m</td>
                      <td>{l} m</td>
                      <td>{q} kPa</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p>
                <b>Sample basis</b> &nbsp; Level ground, routine loading,
                unreinforced platform. Cohesive subgrade with cu {p.cu} kPa.
                Platform material friction angle {p.phiPlatform}° and unit
                weight {p.gammaPlatform} kN/m³.
              </p>
              <h2>Limits of this sheet</h2>
              <p>
                These are software test values. Never use the example thickness
                for a site. The calculation method still needs independent
                verification.
              </p>
              <p>
                Use the supplier’s loading sheet for the actual configuration.
                Confirm the ground investigation, working zones, levels and edge
                constraints on the project plan. No site layout, track centres
                or clearances are assumed.
              </p>
            </section>
          </div>
        </main>
        <aside>
          {PRELIMINARY} &nbsp; · &nbsp; SAMPLE ONLY &nbsp; · &nbsp; NO
          ENGINEERING CHECK
        </aside>
        <footer>
          <div>
            <span>Consultancy</span>
            <b>{COMPANY}</b>
            <small>{CONTACT}</small>
          </div>
          <div>
            <span>Drawing title</span>
            <b>Effective contact plans and section A–A</b>
            <small>Example only · No project or site assigned</small>
          </div>
          <div>
            <span>Drawing reference</span>
            <b>PM-SAMPLE-D01</b>
            <small>For discussion</small>
          </div>
          <div>
            <span>Revision</span>
            <b>S0</b>
            <small>Sample</small>
          </div>
          <div>
            <span>Sheet / scale</span>
            <b>A3 · NTS</b>
            <small>Do not scale</small>
          </div>
        </footer>
      </div>
    </div>
  );
}
