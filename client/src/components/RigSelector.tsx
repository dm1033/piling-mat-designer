import {
  getManufacturers,
  getRigsByManufacturer,
  getRigById,
  rigProvenance,
} from "@shared/rig-database";
import { selectGeometry, type UpdateForm } from "@/lib/calculator-form";

export default function RigSelector({
  rigId,
  update,
}: {
  rigId: string;
  update: UpdateForm;
}) {
  const rig = getRigById(rigId);
  return (
    <div className="space-y-2">
      <label className="calc-label" htmlFor="rigId">
        Rig model
      </label>
      <select
        className="calc-control"
        id="rigId"
        value={rigId}
        onChange={e => update(selectGeometry(e.target.value))}
      >
        <option value="">Enter geometry manually</option>
        {getManufacturers().map(m => (
          <optgroup label={m} key={m}>
            {getRigsByManufacturer(m).map(r => (
              <option key={r.id} value={r.id}>
                {m} {r.model}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      {rig && (
        <p className="text-sm leading-relaxed text-slate-700" role="status">
          {rigProvenance(rig)}. Check all three dimensions for this
          configuration.
        </p>
      )}
    </div>
  );
}
