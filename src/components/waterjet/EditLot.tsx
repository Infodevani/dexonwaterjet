import { FormEvent, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { splitDefect } from "@/lib/logic";
import type { Entry } from "@/lib/logic";

export default function EditLot({ entry, onClose }: { entry: Entry & { id: string }; onClose: (saved: boolean) => void }) {
  const [msg, setMsg] = useState("");
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const normalized = splitDefect(String(f.get("quality")), String(f.get("defect")));
    if (!normalized.quality) { setMsg("Enter the actual quality. TP belongs in Defect."); return; }
    const { data, error } = await supabase.from("production_entries").update({
      lot_no: String(f.get("lot")).trim(), machine_no: Number(f.get("machine")), gray_meters: Number(f.get("meters")),
      ...normalized, mark: String(f.get("mark")).trim(), production_date: String(f.get("date")),
    }).eq("id", entry.id).select("id");
    if (error) setMsg(error.message);
    else if (!data.length) setMsg("You are not allowed to edit this entry.");
    else onClose(true);
  }
  return (
    <form className="card stack edit" onSubmit={save}>
      <h3>✏️ Edit lot {entry.lot_no}</h3>
      <label>Production date<input name="date" type="date" defaultValue={entry.production_date} required /></label>
      <label>Lot No<input name="lot" defaultValue={entry.lot_no} required /></label>
      <label>Machine No<input name="machine" type="number" min={1} step={1} defaultValue={entry.machine_no} required /></label>
      <label>Grey Mtr<input name="meters" type="number" min={0.01} step="0.01" defaultValue={Number(entry.gray_meters)} required /></label>
      <p>TP is a defect, not a quality.</p>
      <label>Quality<input name="quality" defaultValue={entry.quality} required /></label>
      <label>Defect<select name="defect" defaultValue={entry.defect}><option value="">No defect</option><option value="TP">TP</option></select></label>
      <label>Grade<input name="mark" defaultValue={entry.mark} /></label>
      <button className="btn accent">Save</button>
      <button type="button" onClick={() => onClose(false)}>Cancel</button>
      {msg && <p className="info">{msg}</p>}
    </form>
  );
}
