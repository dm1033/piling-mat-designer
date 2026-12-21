import { Link } from "wouter";
import {
  ENGINE_VERSION,
  LIMITS,
  N_GAMMA_TABLE,
  KP_TAN_DELTA_TABLE,
} from "@shared/bre470-calc";
import {
  GROUND_NOTICE,
  PROCEDURE_NOTICE,
  PLATFORM_NOTICE,
} from "@shared/review";

export default function Reference() {
  return (
    <main className="min-h-screen bg-slate-100 text-[#0B192C]">
      <div className="max-w-3xl mx-auto px-5 py-10 space-y-7">
        <Link
          href="/calculator"
          className="underline font-semibold py-3 inline-block"
        >
          Back to the calculator
        </Link>
        <h1 className="text-4xl font-bold">Calculation method and scope</h1>
        <p>
          The preliminary calculator uses a method with reference to BR 470 (BRE
          2004) Appendix A. {GROUND_NOTICE}
        </p>
        <section className="bg-white rounded-lg p-6 space-y-4 border">
          <h2 className="text-xl font-bold">What the software accepts</h2>
          <p>
            Use the investigation, material specification and supplier loading
            sheet. The ranges below are software limits. They do not supply
            design properties for your site.
          </p>
          <ul className="list-disc ml-6 space-y-2">
            <li>
              Routine tracked plant, two load cases, slope up to 1 in 10. Both
              contact lengths must be at least the track width.
            </li>
            <li>
              Cohesive ground with undrained shear strength of{" "}
              {LIMITS.cu.join("–")} kPa.
            </li>
            <li>
              Granular ground with an angle of {LIMITS.phiSubgrade.join("–")}°,
              without a high water table.
            </li>
            <li>
              Platform angle of {LIMITS.phiPlatform.join("–")}°. Enter unit
              weights in kN/m³.
            </li>
            <li>
              For geosynthetic reinforcement supply the product tensile strength
              in kN/m.
            </li>
          </ul>
          <p>
            If the ground is uncertain, loads are unusual or a check fails,
            request a bespoke assessment.
          </p>
        </section>
        <section className="bg-white rounded-lg border p-6 space-y-4">
          <h2 className="text-xl font-bold">Calculation audit</h2>
          <p>
            The audit shows the bearing and shape factors, two ground checks,
            platform checks and punching depths. It also shows the trial depths
            used to check resistance while ignoring the reinforcement, if
            selected.
          </p>
          <p>
            Engine {ENGINE_VERSION}. The following are the existing software
            coefficients. Their published references, interpolation and worked
            examples await verification against a licensed copy. The audit
            labels these references “TO CONFIRM”.
          </p>
          <table className="w-full text-left">
            <caption className="text-left font-bold py-2">
              Factor lookups in the current engine
            </caption>
            <thead>
              <tr>
                <th scope="col">Angle</th>
                <th scope="col">Nγ</th>
                <th scope="col">Kp·tanδ</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(N_GAMMA_TABLE).map(([angle, value]) => (
                <tr className="border-t" key={angle}>
                  <th className="py-3" scope="row">
                    {angle}°
                  </th>
                  <td>{value}</td>
                  <td>{KP_TAN_DELTA_TABLE[Number(angle)] ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <p>
          {PROCEDURE_NOTICE} {PLATFORM_NOTICE}
        </p>
        <Link
          href="/calculator"
          className="font-bold underline py-3 inline-block"
        >
          Start free calculation
        </Link>
      </div>
    </main>
  );
}
