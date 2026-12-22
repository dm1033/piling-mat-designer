import { useState } from "react";
import { PRELIMINARY } from "@shared/review";
import CrossSection from "./CrossSection";

const samples = [
  { title: "Drawing", heading: "Working platform section", code: "D01" },
  { title: "Calculation", heading: "Calculation record", code: "A01" },
  { title: "Risk", heading: "Working platform risks", code: "R01" },
];

const sampleRows = [
  ["Track width", "W", "m"],
  ["Effective lengths", "L1, L2", "m"],
  ["Supplier pressures", "q1k, q2k", "kPa"],
  ["Platform thickness", "D", "mm"],
];

// An illustrative layout only. No customer data, example soil properties,
// project calculations, reviewer sign-off or PDF generation are used here.
export default function PackPreview() {
  const [index, setIndex] = useState(0);
  const sample = samples[index];
  return (
    <div className="pack-sample" role="group" aria-label="Example pack preview">
      <div
        className="sample-choices"
        role="group"
        aria-label="Choose a sample page"
      >
        {samples.map(({ title }, i) => (
          <button
            key={title}
            type="button"
            aria-pressed={index === i}
            aria-controls="sample-page"
            onClick={() => setIndex(i)}
          >
            {title}
          </button>
        ))}
      </div>
      <figure className="sample-sheet" id="sample-page">
        <figcaption>
          <span>
            <img
              src="/brand/logo.webp"
              alt=""
              width="36"
              height="36"
              loading="lazy"
            />
            BRE470
          </span>
          <span>Sample / {sample.code}</span>
        </figcaption>
        <h3 aria-live="polite">{sample.heading}</h3>
        <div className="sample-body">
          {index === 0 ? (
            <CrossSection
              trackWidth={Number.NaN}
              subgradeType="cohesive"
              useReinforcement={false}
            />
          ) : index === 1 ? (
            <table>
              <caption>BR 470 (BRE 2004) Appendix A</caption>
              <thead>
                <tr>
                  <th scope="col">Entry</th>
                  <th scope="col">Symbol</th>
                  <th scope="col">Unit</th>
                </tr>
              </thead>
              <tbody>
                {sampleRows.map(([label, symbol, unit]) => (
                  <tr key={symbol}>
                    <th scope="row">{label}</th>
                    <td>{symbol}</td>
                    <td>{unit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <dl>
              <div>
                <dt>Hazard</dt>
                <dd>Ground conditions differ from the investigation.</dd>
              </div>
              <div>
                <dt>People at risk</dt>
                <dd>Plant operators and the site team.</dd>
              </div>
              <div>
                <dt>Review prompts</dt>
                <dd>
                  Who checks the formation and records changes? Who reviews the
                  platform after a repair?
                </dd>
              </div>
            </dl>
          )}
          <strong aria-hidden="true">SAMPLE</strong>
        </div>
        <div className="sample-warning">{PRELIMINARY}</div>
        <p>Illustrative extract · No project values · Not to scale</p>
      </figure>
    </div>
  );
}
