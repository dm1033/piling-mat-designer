import { emptyForm } from "@/lib/calculator-form";
import { emptyPack, packFields, type PackRecord } from "@shared/project-pack";
import { describeBrief, importBrief, type Brief } from "../trial/brief";
import { ENGINE_VERSION } from "@shared/bre470-calc";
import { PRELIMINARY } from "@shared/review";

export type WorkingFile = {
  brief: Brief;
  notes: string;
  pack: PackRecord;
  revision: string;
};
export const trainingBrief: Brief = {
  reference: "PM-000000000000",
  form: {
    ...emptyForm,
    cu: "40",
    slopePercent: "0",
    unusualLoading: "no",
    phiPlatform: "40",
    gammaPlatform: "20",
    W: "0.7",
    L1: "3.6",
    L2: "3.1",
    q1k: "140",
    q2k: "190",
  },
  info: {
    name: "Synthetic example",
    company: "Example contractor",
    email: "example@example.test",
    project: "Training example",
    location: "No actual site",
    configuration: "Software example only",
    loading: "No supplier evidence",
    ground: "No GI supplied",
    layout: "No site plan",
    material: "No specification",
    notes: "For training only.",
  },
};
export const MAX_SIZE = 128 * 1024;
export function loadWork(text: string): WorkingFile {
  if (text.length > MAX_SIZE) throw Error("File too large.");
  if (!text.trimStart().startsWith("{"))
    return {
      brief: importBrief(text),
      notes: "",
      pack: emptyPack(),
      revision: "",
    };
  const work = JSON.parse(text);
  if (
    !work ||
    work.format !== "PM-working-1" ||
    work.status !== PRELIMINARY ||
    work.engine !== ENGINE_VERSION ||
    typeof work.source !== "string" ||
    typeof work.notes !== "string" ||
    work.notes.length > 3000 ||
    typeof work.revision !== "string" ||
    work.revision.length > 24 ||
    !work.pack ||
    typeof work.pack !== "object"
  )
    throw Error("Invalid working file");
  const pack = emptyPack();
  for (const [k] of packFields) {
    if (typeof work.pack[k] !== "string" || work.pack[k].length > 1200)
      throw Error("Invalid section");
    pack[k] = work.pack[k];
  }
  return {
    brief: importBrief(work.source),
    pack,
    notes: work.notes,
    revision: work.revision,
  };
}
export function saveWork(work: WorkingFile) {
  return JSON.stringify(
    {
      format: "PM-working-1",
      status: PRELIMINARY,
      engine: ENGINE_VERSION,
      source: describeBrief(work.brief),
      notes: work.notes,
      revision: work.revision,
      pack: work.pack,
    },
    null,
    2
  );
}
export function draftRecord(work: WorkingFile) {
  return [
    PRELIMINARY,
    work.brief.reference +
      " / " +
      (work.revision.trim() || "No working revision"),
    "Unpaid working notes. No decision, signature or issue.",
    ...packFields.map(
      ([key, label]) => label + "\n" + (work.pack[key].trim() || "Outstanding")
    ),
    PRELIMINARY,
  ].join("\n\n");
}
