/** Track geometry only. Never derive loading from the machine model. */
export interface PilingRig {
  id: string;
  manufacturer: "Liebherr" | "Bauer" | "Soilmec";
  model: string;
  W: number;
  L1: number;
  L2: number;
  source: string;
  recordedOn: string;
  supplierSheetDate: string | null;
}

// The data provenance currently ends at this repository revision. A date in
// the git log is not a manufacturer sheet date or verification by an engineer.
const catalogue = {
  source: "BRE470 geometry catalogue · revision 11b6af5",
  recordedOn: "2026-03-31",
  supplierSheetDate: null,
} as const;

export const PILING_RIGS: readonly PilingRig[] = [
  // ─── LIEBHERR LB SERIES ──────────────────────────────────────────────
  {
    ...catalogue,
    id: "lb16",
    manufacturer: "Liebherr",
    model: "LB 16-180",
    W: 0.6,
    L1: 3.8,
    L2: 3.2,
  },
  {
    ...catalogue,
    id: "lb20",
    manufacturer: "Liebherr",
    model: "LB 20-230",
    W: 0.7,
    L1: 4.2,
    L2: 3.6,
  },
  {
    ...catalogue,
    id: "lb24",
    manufacturer: "Liebherr",
    model: "LB 24-270",
    W: 0.8,
    L1: 4.5,
    L2: 3.8,
  },
  {
    ...catalogue,
    id: "lb28",
    manufacturer: "Liebherr",
    model: "LB 28-320",
    W: 0.9,
    L1: 4.8,
    L2: 4.1,
  },
  {
    ...catalogue,
    id: "lb36",
    manufacturer: "Liebherr",
    model: "LB 36-410",
    W: 0.9,
    L1: 5.2,
    L2: 4.4,
  },
  {
    ...catalogue,
    id: "lb44",
    manufacturer: "Liebherr",
    model: "LB 44-510",
    W: 1.0,
    L1: 5.8,
    L2: 5.0,
  },
  {
    ...catalogue,
    id: "lrb155",
    manufacturer: "Liebherr",
    model: "LRB 155",
    W: 0.6,
    L1: 3.8,
    L2: 3.2,
  },
  {
    ...catalogue,
    id: "lrb255",
    manufacturer: "Liebherr",
    model: "LRB 255",
    W: 0.8,
    L1: 4.5,
    L2: 3.8,
  },

  // ─── BAUER BG SERIES ─────────────────────────────────────────────────
  {
    ...catalogue,
    id: "bg15",
    manufacturer: "Bauer",
    model: "BG 15 H",
    W: 0.6,
    L1: 3.6,
    L2: 3.0,
  },
  {
    ...catalogue,
    id: "bg20",
    manufacturer: "Bauer",
    model: "BG 20 H",
    W: 0.6,
    L1: 3.8,
    L2: 3.2,
  },
  {
    ...catalogue,
    id: "bg24",
    manufacturer: "Bauer",
    model: "BG 24 H",
    W: 0.7,
    L1: 4.5,
    L2: 3.8,
  },
  {
    ...catalogue,
    id: "bg28",
    manufacturer: "Bauer",
    model: "BG 28 H",
    W: 0.7,
    L1: 4.6,
    L2: 3.9,
  },
  {
    ...catalogue,
    id: "bg33",
    manufacturer: "Bauer",
    model: "BG 33",
    W: 0.8,
    L1: 5.0,
    L2: 4.2,
  },
  {
    ...catalogue,
    id: "bg36",
    manufacturer: "Bauer",
    model: "BG 36",
    W: 0.8,
    L1: 5.7,
    L2: 4.8,
  },
  {
    ...catalogue,
    id: "bg36h",
    manufacturer: "Bauer",
    model: "BG 36 H",
    W: 0.8,
    L1: 5.7,
    L2: 4.8,
  },
  {
    ...catalogue,
    id: "bg40",
    manufacturer: "Bauer",
    model: "BG 40",
    W: 0.9,
    L1: 6.0,
    L2: 5.1,
  },
  {
    ...catalogue,
    id: "bg46",
    manufacturer: "Bauer",
    model: "BG 46",
    W: 1.0,
    L1: 6.5,
    L2: 5.5,
  },

  // ─── SOILMEC SR SERIES ───────────────────────────────────────────────
  {
    ...catalogue,
    id: "sr30",
    manufacturer: "Soilmec",
    model: "SR-30",
    W: 0.6,
    L1: 3.4,
    L2: 2.9,
  },
  {
    ...catalogue,
    id: "sr45",
    manufacturer: "Soilmec",
    model: "SR-45",
    W: 0.6,
    L1: 4.7,
    L2: 4.0,
  },
  {
    ...catalogue,
    id: "sr50",
    manufacturer: "Soilmec",
    model: "SR-50",
    W: 0.7,
    L1: 5.2,
    L2: 4.4,
  },
  {
    ...catalogue,
    id: "sr65",
    manufacturer: "Soilmec",
    model: "SR-65",
    W: 0.7,
    L1: 5.7,
    L2: 4.8,
  },
  {
    ...catalogue,
    id: "sr75",
    manufacturer: "Soilmec",
    model: "SR-75",
    W: 0.75,
    L1: 5.5,
    L2: 4.7,
  },
  {
    ...catalogue,
    id: "sr100",
    manufacturer: "Soilmec",
    model: "SR-100",
    W: 0.9,
    L1: 5.8,
    L2: 4.9,
  },
];

export function getManufacturers() {
  return Array.from(new Set(PILING_RIGS.map(r => r.manufacturer)));
}
export function getRigsByManufacturer(manufacturer: string) {
  return PILING_RIGS.filter(r => r.manufacturer === manufacturer);
}
export function getRigById(id?: string) {
  return PILING_RIGS.find(r => r.id === id);
}
export function searchRigs(query: string) {
  const search = query.toLowerCase().trim();
  return PILING_RIGS.filter(r =>
    (r.manufacturer + " " + r.model).toLowerCase().includes(search)
  );
}
export function rigProvenance(rig: PilingRig) {
  const supplierDate = rig.supplierSheetDate || "unverified";
  return (
    rig.manufacturer +
    " " +
    rig.model +
    " · " +
    rig.source +
    " · recorded " +
    rig.recordedOn +
    " · supplier sheet date " +
    supplierDate
  );
}
