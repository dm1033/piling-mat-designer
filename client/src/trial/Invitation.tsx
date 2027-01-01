// Compiled by the print build only. All content, including the QR modules,
// is produced locally and the typed URLs work without a tracking service.
import qrcode from "qrcode-generator";
import { COMPANY, CONTACT, PRICE } from "@shared/service";
import { PRELIMINARY } from "@shared/review";
import { calculateDesign } from "@shared/bre470-calc";
import { example } from "./brief";
import { Sheet } from "./Sheet";

function QR({ href }: { href: string }) {
  const code = qrcode(0, "M");
  code.addData(href, "Byte");
  code.make();
  const n = code.getModuleCount();
  let path = "";
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      if (code.isDark(y, x)) path += "M" + x + " " + y + "h1v1h-1z";
  return (
    <svg
      className="qr"
      role="img"
      aria-label="Scan to open the free piling mat example"
      viewBox={"-4 -4 " + (n + 8) + " " + (n + 8)}
      shapeRendering="crispEdges"
    >
      <rect x={-4} y={-4} width={n + 8} height={n + 8} fill="white" />
      <path d={path} fill="#061627" />
    </svg>
  );
}
export function Invitation({
  origin,
  logo,
  hero,
}: {
  origin: string;
  logo: string;
  hero: string;
}) {
  const sample = example(false, false, false),
    result = calculateDesign(sample);
  if (result.status === "refuse") throw Error("Check the regression fixture");
  const target = origin + "/calculator/?utm_source=flyer&utm_medium=";
  return (
    <article>
      <header>
        <img src={logo} alt="" />
        <strong>
          Temporary Works <small>Consulting &amp; Design Ltd</small>
        </strong>
        <span>For piling and estimating teams</span>
      </header>
      <section className="hero">
        <img src={hero} alt="Piling rig on a working platform" />
        <div>
          <b>Working platforms &nbsp;/&nbsp; BR 470 (BRE 2004)</b>
          <h1>Pricing a piling job?</h1>
          <p>
            Try our free piling mat calculator. Compare two load cases, read the
            drawing and see which details to request from the rig supplier.
          </p>
          <a href={target + "pdf"}>
            Try the free example <span>→</span>
          </a>
          <small>No account or card required</small>
        </div>
      </section>
      <section className="body">
        <div className="example">
          <b>01 &nbsp; Explore the drawing</b>
          <div className="frame">
            <Sheet
              input={sample}
              view="section"
              thickness={result.designThicknessMm}
            />
            <div className="stamp">Sample only · {PRELIMINARY}</div>
          </div>
          <p>
            Switch between cohesive and granular ground, try reinforcement and
            inspect each track contact plan.
          </p>
        </div>
        <div className="pack">
          <b>02 &nbsp; Bring your project</b>
          <h2>
            {PRICE} <span>per standard pack</span>
          </h2>
          <p>
            Your first enquiry is free. David Miller CEng MSc confirms scope and
            timing, then checks the design before any pack is issued.
          </p>
          <ul>
            <li>Calculations and dimensioned drawings</li>
            <li>Risk assessment and method statement (RAMS)</li>
            <li>Inspection and test plan (ITP)</li>
          </ul>
          <a href={origin + "/piling-mat-sample.pdf"}>
            View the five-page sample →
          </a>
          <br />
          <a href={origin + "/piling-mat-drawing-a3.pdf"}>
            Open the A3 drawing →
          </a>
        </div>
      </section>
      <aside>
        <a href={target + "pdf"}>
          <QR href={target + "qr"} />
        </a>
        <div>
          <b>Scan to try the example</b>
          <h2>What would help your team?</h2>
          <p>
            <a href={origin + "/demo/"}>Watch the 45-second demo</a> or ask
            David for a walkthrough.
          </p>
          <a href={"mailto:" + CONTACT + "?subject=Piling%20mat%20trial"}>
            {CONTACT}
          </a>
          <a className="address" href={origin + "/demo/"}>
            {new URL(origin).hostname}/demo/
          </a>
        </div>
      </aside>
      <footer>
        <p>
          The example uses software test data. Independent verification is
          outstanding. Never build from it. Real designs require
          project-specific ground investigation, verified plant loads and
          competent review under the project temporary works procedure. A
          Working Platform Certificate must be signed before plant is accepted
          onto the platform.
        </p>
        <strong>{COMPANY}</strong>
        <span>England and Wales · 17198188</span>
      </footer>
    </article>
  );
}
