import { describe, expect, it } from "vitest";
import {
  PILING_RIGS,
  getManufacturers,
  getRigsByManufacturer,
  getRigById,
  rigProvenance,
  searchRigs,
} from "./rig-database";

describe("track geometry catalogue", () => {
  it("retains unique manufacturer and model selections", () => {
    expect(PILING_RIGS).toHaveLength(23);
    expect(new Set(PILING_RIGS.map(r => r.id)).size).toBe(PILING_RIGS.length);
    expect(getManufacturers()).toEqual(["Liebherr", "Bauer", "Soilmec"]);
    for (const m of getManufacturers())
      expect(getRigsByManufacturer(m).every(r => r.manufacturer === m)).toBe(
        true
      );
    expect(getRigById("unknown")).toBeUndefined();
    expect(getRigsByManufacturer("unknown")).toHaveLength(0);
    expect(searchRigs("bg 28")).toContain(getRigById("bg28"));
    expect(searchRigs("SOILMEC")).toEqual(getRigsByManufacturer("Soilmec"));
  });
  it.each(PILING_RIGS)(
    "$id has provenance, geometry and no loading opinion",
    rig => {
      expect(Object.keys(rig).sort()).toEqual(
        [
          "id",
          "manufacturer",
          "model",
          "source",
          "recordedOn",
          "supplierSheetDate",
          "W",
          "L1",
          "L2",
        ].sort()
      );
      expect(rig.W).toBeGreaterThan(0);
      expect(rig.L1).toBeGreaterThanOrEqual(rig.W);
      expect(rig.L2).toBeGreaterThanOrEqual(rig.W);
      expect(rigProvenance(rig)).toContain(rig.model);
      expect(rigProvenance(rig)).toContain(rig.source);
      expect(rigProvenance(rig)).toContain(rig.recordedOn);
      expect(rigProvenance(rig)).toContain(
        rig.supplierSheetDate || "unverified"
      );
    }
  );
  it("keeps original dimensions when removing legacy load estimates", () => {
    expect(getRigById("lb36")).toMatchObject({
      model: "LB 36-410",
      W: 0.9,
      L1: 5.2,
      L2: 4.4,
    });
    expect(getRigById("lb20")).toMatchObject({ model: "LB 20-230", W: 0.7 });
    expect(getRigById("bg46")?.W).toBe(1);
    expect(getRigById("sr75")?.model).toBe("SR-75");
  });
});
