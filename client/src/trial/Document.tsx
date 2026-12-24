import type { ReactNode } from "react";
import { Sheet } from "./Sheet";
import { COMPANY, CONTACT, PRICE } from "@shared/service";
import {
  PRELIMINARY,
  GROUND_NOTICE,
  PROCEDURE_NOTICE,
  PLATFORM_NOTICE,
} from "@shared/review";
import { riskQuestions, inspectionStages } from "@shared/project-pack";
import { calculateDesign } from "@shared/bre470-calc";
import { example } from "./brief";

function Page({
  id,
  title,
  sub,
  children,
}: {
  id: string;
  title: string;
  sub: string;
  children: ReactNode;
}) {
  return (
    <section className="paper">
      <header>
        <span>TWCD &nbsp; / &nbsp; WORKING PLATFORMS</span>
        <strong>SAMPLE</strong>
      </header>
      <div className="status">{PRELIMINARY}</div>
      <h1>{title}</h1>
      <p className="sub">{sub}</p>
      <div className="body">{children}</div>
      <footer>
        <div>
          <b>{COMPANY}</b>
          <span>{CONTACT}</span>
        </div>
        <div>
          <b>PM-SAMPLE-{id}</b>
          <span>REV S0 &nbsp; / &nbsp; NTS</span>
        </div>
        <div>
          <b>FOR DISCUSSION</b>
          <span>NO CHECK RECORDED</span>
        </div>
      </footer>
    </section>
  );
}

export function SampleDocument() {
  const input = example(false, false, false);
  const outcome = calculateDesign(input);
  if (outcome.status === "refuse" || input.subgradeType !== "cohesive")
    throw new Error("Unexpected sample");
  return (
    <>
      <Page
        id="01"
        title="Piling mat design pack"
        sub="Free software example · With reference to BR 470 (BRE 2004)"
      >
        <div className="lead">
          <div>
            <small>Example output only</small>
            <b>{outcome.designThicknessMm} mm</b>
          </div>
          <p>
            This software fixture has no site or supplier verification. The
            method still needs independent checks. Never use this thickness to
            order material, construct a mat or operate plant.
          </p>
        </div>
        <h2>Calculation inputs</h2>
        <table>
          <tbody>
            <tr>
              <th>Ground</th>
              <td>Cohesive · undrained strength {input.cu} kPa</td>
            </tr>
            <tr>
              <th>Platform material</th>
              <td>
                Friction angle {input.phiPlatform}° · unit weight{" "}
                {input.gammaPlatform} kN/m³
              </td>
            </tr>
            <tr>
              <th>Load case 1</th>
              <td>
                Effective length {input.L1} m · characteristic pressure{" "}
                {input.q1k} kPa
              </td>
            </tr>
            <tr>
              <th>Load case 2</th>
              <td>
                Effective length {input.L2} m · characteristic pressure{" "}
                {input.q2k} kPa
              </td>
            </tr>
            <tr>
              <th>Geometry and scope</th>
              <td>
                Width {input.W} m · level ground · routine loading ·
                unreinforced
              </td>
            </tr>
          </tbody>
        </table>
        <h2>Calculation record</h2>
        <p>
          Engine <b>{outcome.engineVersion}</b>. The interactive example shows
          the formulae and substituted values for both cases. This sample
          summarises the calculation. The issued project record includes the
          full trace.
        </p>
        <div className="topics">
          {outcome.steps.map(s => (
            <div key={s.id}>{s.title}</div>
          ))}
        </div>
        <h2>Before project issue</h2>
        <p>
          {GROUND_NOTICE} David Miller CEng MSc must check the evidence, working
          limits, calculation, method and inspection plan, then record a
          decision against a specific revision.
        </p>
        <div className="warning">
          <b>Free example and enquiry · {PRICE} standard pack</b>
          <p>
            Agree the scope and programme with David before work begins. This
            sample contains no check certificate, signature, payment request or
            permission to load.
          </p>
        </div>
      </Page>
      <Page
        id="02"
        title="Working platform section"
        sub="Transverse section through one effective track area · Dimensions as labelled"
      >
        <div className="drawing">
          <Sheet
            input={input}
            view="section"
            thickness={outcome.designThicknessMm}
          />
        </div>
        <h2>Reading the section</h2>
        <table>
          <tbody>
            <tr>
              <th>W · width</th>
              <td>
                {input.W} m is the width in the software example. Verify both
                load cases against the supplier’s sheet for the actual
                configuration.
              </td>
            </tr>
            <tr>
              <th>D · thickness</th>
              <td>
                {outcome.designThicknessMm} mm is the unverified software output
                for this example only. No site-specific thickness is given.
              </td>
            </tr>
            <tr>
              <th>Extents</th>
              <td>
                Break lines omit the platform boundary. Confirm edges, levels,
                working zones and access routes on the controlled site plan.
              </td>
            </tr>
            <tr>
              <th>Materials</th>
              <td>
                The hatching is schematic. Obtain the ground investigation,
                specified platform material and any reinforcement details for
                the project.
              </td>
            </tr>
          </tbody>
        </table>
        <div className="warning">
          {PROCEDURE_NOTICE} {PLATFORM_NOTICE}
        </div>
      </Page>
      <Page
        id="03"
        title="Effective contact plans"
        sub="Two load cases · Each footprint shows one effective track area"
      >
        <div className="drawing">
          <Sheet input={input} view="case1" />
        </div>
        <div className="drawing">
          <Sheet input={input} view="case2" />
        </div>
        <div className="warning">
          Do not scale these diagrams. The project team must confirm the plant
          arrangement, operating positions, track centres and supporting
          platform boundary.
        </div>
      </Page>
      <Page
        id="04"
        title="Risk assessment & method statement"
        sub="RAMS · Example review questions for the designer, contractor and site team"
      >
        <h2>Risk assessment</h2>
        <p>
          The project team must identify exposed people, site hazards, control
          owners and residual risks. This example contains no project risk
          scores.
        </p>
        <table>
          <tbody>
            {riskQuestions.map(([a, b]) => (
              <tr key={a}>
                <th>{a}</th>
                <td>{b}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <h2>Method statement</h2>
        <p>
          Record the site-specific method, responsible people, plant, briefing
          arrangements, emergency response and required permits. The contractor
          must agree and adopt the method before work.
        </p>
        <table>
          <tbody>
            <tr>
              <th>Before work</th>
              <td>
                Reference the current plan, services, exclusions, formation
                inspection and control of plant movements. Name the person
                releasing each hold point.
              </td>
            </tr>
            <tr>
              <th>Installation</th>
              <td>
                Describe the sequence and specify materials, equipment, layer
                placement and compaction. Reference any reinforcement or
                drainage details and verification records.
              </td>
            </tr>
            <tr>
              <th>Handover</th>
              <td>
                Identify how the team records the as-built condition, resolves
                departures, briefs users and obtains the signed Working Platform
                Certificate.
              </td>
            </tr>
            <tr>
              <th>Change or incident</th>
              <td>
                Identify stop-work triggers, the isolation procedure, emergency
                contacts, repair method, fresh review and who may authorise a
                return to use.
              </td>
            </tr>
          </tbody>
        </table>
        <div className="warning">
          This is a prompt sheet. The contractor must assess the actual work and
          complete project-specific arrangements.
        </div>
      </Page>
      <Page
        id="05"
        title="Inspection & test plan"
        sub="ITP · Example control points and records · All stages remain open"
      >
        <p>
          Specify acceptance criteria, test locations, methods, frequency and
          witness or hold points for the actual project. Assign named people and
          retain signed evidence. TWC means Temporary Works Coordinator.
        </p>
        <table className="itp">
          <thead>
            <tr>
              <th>Stage / role</th>
              <th>What to verify</th>
              <th>Evidence</th>
            </tr>
          </thead>
          <tbody>
            {inspectionStages.map(([a, b, c, d]) => (
              <tr key={a}>
                <th>
                  {a}
                  <small>{b}</small>
                </th>
                <td>{c}</td>
                <td>{d}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <h2>How to close each stage</h2>
        <p>
          Record the location, inspection date, test result and evidence
          reference. Compare with the agreed criteria. Resolve any departure and
          record who authorised release, when and against which revision.
        </p>
        <div className="warning">
          <b>Plant acceptance remains on hold.</b>
          <p>
            {PLATFORM_NOTICE} The design check is separate from the site
            handover.
          </p>
        </div>
      </Page>
    </>
  );
}
