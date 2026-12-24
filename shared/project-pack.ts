// The reviewer supplies project-specific content. These questions and control
// points are a record structure. No inferred margins, test limits or pass marks.
export const packFields = [
  [
    "evidence",
    "Design basis and records",
    "Identify the ground report, supplier load sheet, plant configuration, survey and their revisions. Record the assumptions and limitations.",
  ],
  [
    "extent",
    "Site plan and working limits",
    "Give the controlled plan reference, working area, levels, edge constraints, crossings, buried services and any exclusion zones.",
  ],
  [
    "risks",
    "Risk assessment and controls",
    "Identify those at risk, site hazards, control owners, residual risks and the project assessment reference. Include adjacent excavations, plant movement and drainage.",
  ],
  [
    "method",
    "Method statement",
    "Specify the safe sequence, materials, formation preparation, installation, plant, compaction and any reinforcement details. Identify responsibilities and supervision.",
  ],
  [
    "stop",
    "Changes and emergencies",
    "Give the stop-work triggers, isolation, emergency contacts, escalation, repair and authority to resume.",
  ],
  [
    "testing",
    "Inspection and test criteria",
    "Specify the inspection and test methods, locations, frequency, acceptance criteria, responsible parties, witness requirements and record references.",
  ],
  [
    "release",
    "Hold points and handover",
    "Identify who signs each release, required independent checks, handover records, maintenance and repeat inspections. Include the Working Platform Certificate.",
  ],
] as const;
export type PackKey = (typeof packFields)[number][0];
export type PackRecord = Record<PackKey, string>;
export function emptyPack(): PackRecord {
  return {
    evidence: "",
    extent: "",
    risks: "",
    method: "",
    stop: "",
    testing: "",
    release: "",
  };
}
export const inspectionStages = [
  [
    "Design inputs",
    "Designer / TWC",
    "Match plant, operating cases, supplier records, ground investigation and current plan to the reviewed revision.",
    "Design register and source records",
  ],
  [
    "Formation",
    "Site manager / TWC",
    "Confirm location, condition, levels, drainage, services and any unexpected ground against the design.",
    "Inspection record and survey",
  ],
  [
    "Materials and layers",
    "Site supervisor",
    "Check material records, layer construction, dimensions and any reinforcement before covering.",
    "Delivery tickets, layer log and photographs",
  ],
  [
    "Verification",
    "Testing team / TWC",
    "Record specified tests, locations, frequency, results and any corrective work against the project criteria.",
    "Test reports and close-out records",
  ],
  [
    "Handover",
    "Authorised signatory",
    "Confirm working limits, outstanding actions and signed Working Platform Certificate before plant is accepted.",
    "As-built survey and signed certificate",
  ],
  [
    "In service",
    "Platform custodian",
    "Log inspections, alterations, deterioration and repairs. Refer changed conditions for fresh review.",
    "Inspection and maintenance log",
  ],
] as const;
export const riskQuestions = [
  [
    "Ground variability",
    "Which investigation records cover the full footprint? Who stops work and reports an unexpected soft spot?",
  ],
  [
    "Plant and platform edges",
    "Where can the identified rig travel, set up and turn? How will edge limits and adjacent excavations be controlled?",
  ],
  [
    "Construction sequence",
    "How will the team check the formation, materials and layer installation, including any reinforcement?",
  ],
  [
    "Water, damage and changes",
    "Who inspects after deterioration or a change of plant, and who authorises any return to use?",
  ],
] as const;
