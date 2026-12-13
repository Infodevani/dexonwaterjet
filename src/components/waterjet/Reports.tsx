import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { dmy, Entry, Role, today } from "@/lib/logic";
import { download, excelFile, pdfFile, share } from "@/lib/export";
import EditLot from "./EditLot";
import { buildReports, monthReport } from "@/lib/reports";

import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { productionQuery, type SavedEntry } from "@/lib/production";

const GU: Record<string, string> = { "Day wise": "દિવસ મુજબ", "Machine wise": "મશીન મુજબ", "Quality wise": "ક્વોલિટી મુજબ",
  "Machine x Quality": "મશીન × ક્વોલિટી", "Defect wise": "ડિફેક્ટ (TP)", "Grade wise": "ગ્રેડ મુજબ", Register: "રજિસ્ટર", "Month to date": "આ મહિનો" };

type Saved = SavedEntry;
const indiaDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
export default function Reports({ date, role, uid, from, to, tab, change }: { date: string; role: Role; uid: string; from:string;to:string;tab:string;change:(patch:{from?:string;to?:string;tab?:string})=>void }) {
 const [editing,setEditing]=useState<Saved|null>(null);
 const [msg,setMsg]=useState("");
 const queryClient=useQueryClient();
 const {data:{rows,month}}=useSuspenseQuery(productionQuery(date,from,to));
 const loading=false;
 const refresh=()=>queryClient.invalidateQueries({queryKey:["production"]});
  async function remove(r: Saved) {
    if (!confirm(`Delete lot ${r.lot_no}?`)) return;
    const { error } = await supabase.from("production_entries").delete().eq("id", r.id);
    if (error) setMsg(error.message); else refresh();
  }

  const tables = [...buildReports(rows, from, to), monthReport(month, date)];
  const table = tables.find((t) => t.name === tab)!;
  const register = tab === "Register";
  const canEdit = (r: Saved) => role !== "operator" || (r.created_by === uid && indiaDay(new Date(r.created_at)) === indiaDay(new Date()));
  const bars = ["Day wise", "Machine wise", "Quality wise", "Grade wise"].includes(tab);
  const max = bars ? Math.max(1, ...table.body.map((l) => Number(l[2]))) : 1;

  return (
    <>
      <div className="actions">
        <label>From / થી<input type="date" value={from} onChange={(e) => e.target.value && change({from:e.target.value})} /></label>
        <label>To / સુધી<input type="date" value={to} onChange={(e) => e.target.value && change({to:e.target.value})} /></label>
      </div>
      <div className="actions wrap">
        {tables.map((t) => <button key={t.name} className={"btn" + (t.name === tab ? "" : " plain")} onClick={() => change({tab:t.name})}>{t.name}<small>{GU[t.name]}</small></button>)}
      </div>
      {msg && <p className="info">{msg}</p>}
      {!loading && (
        <div className="stats">
          <div><b>{Math.round(rows.reduce((s, r) => s + Number(r.gray_meters), 0) * 100) / 100}</b>Meters / મીટર</div>
          <div><b>{rows.length}</b>Lots / લોટ</div>
          <div><b>{new Set(rows.map((r) => r.machine_no)).size}</b>Machines / મશીન</div>
        </div>
      )}
      {editing && <EditLot key={editing.id} entry={editing} onClose={(saved) => { setEditing(null); if (saved) refresh(); }} />}
      {loading ? <p className="info">Loading…</p> : (
        <>
          <h3>{table.title}</h3>
          {table.body.length === 0 && <p className="info">No production saved for this period (check dates {dmy(from)} to {dmy(to)}).</p>}
          <div className="scroll">
            <table>
              <thead><tr>{table.head.map((h) => <th key={h}>{h}</th>)}{register && <th />}</tr></thead>
              <tbody>{table.body.map((line, i) => (
                <tr key={i}>{line.map((c, j) => <td key={j} style={bars && j === 2 ? { background: `linear-gradient(90deg, var(--report-bar) ${(Number(c) / max) * 100}%, transparent 0)` } : undefined}>{c}</td>)}
                  {register && <td className="nowrap">
                    {rows[i] && canEdit(rows[i]) && <button aria-label="Edit" onClick={() => setEditing(rows[i] ?? null)}>✏️</button>}
                    {role === "owner" && <button aria-label="Delete" onClick={() => rows[i] && remove(rows[i])}>🗑</button>}
                  </td>}</tr>
              ))}</tbody>
              <tfoot><tr>{table.foot.map((c, j) => <th key={j}>{c}</th>)}{register && <th />}</tr></tfoot>
            </table>
          </div>
          <div className="actions">
            <button className="btn" onClick={async () => share(await pdfFile([table]))}>Share PDF / મોકલો</button>
            <button className="btn" onClick={async () => share(await excelFile([table]))}>Share Excel</button>
            <button className="btn plain" onClick={async () => download(await excelFile(tables))}>All reports</button>
          </div>
        </>
      )}
    </>
  );
}
