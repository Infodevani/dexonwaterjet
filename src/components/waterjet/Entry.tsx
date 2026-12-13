import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toJpeg } from "@/lib/image";
import { Block, blankRow, blockTotal, cleanBlocks, dmy, mergeBlocks, problems, Row, finYear, lotKey, splitDefect } from "@/lib/logic";
import { readExcel, template } from "@/lib/excelImport";
import { download } from "@/lib/export";

import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { extractRegister } from "@/lib/waterjet.functions";

type Photo = { id: number; file: File; turns: number; url: string; read: boolean };

export default function EntryPage({ date, onDateChange }: { date: string; onDateChange: (date: string) => void }) {
  const queryClient = useQueryClient();
  const extract = useServerFn(extractRegister);
  const extraction = useMutation({ mutationFn: extract });
  const [confirmedDate, setConfirmedDate] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");

  async function add(files: FileList | null) {
    try {
      const next = await Promise.all(Array.from(files ?? []).map(async (file, i) =>
        ({ id: Date.now() + i, file, turns: 0, url: await toJpeg(file), read: false })));
      setPhotos((p) => [...p, ...next]);
      setMsg("");
    } catch { setMsg("This file could not be opened. Use a JPG or PNG photo."); }
  }

  async function importExcel(file?: File) {
    if (!file) return;
    try {
      const found = await readExcel(file);
      setBlocks((b) => [...b, ...found]);
      setMsg(`${found.reduce((n, x) => n + x.rows.length, 0)} rows read from Excel. Please check and save.`);
    } catch (e) { setMsg((e as Error).message); }
  }

  async function rotate(p: Photo) {
    const turns = (p.turns + 1) % 4;
    const url = await toJpeg(p.file, turns);
    setPhotos((all) => all.map((x) => (x.id === p.id ? { ...x, turns, url } : x)));
  }

  async function read() {
    setMsg("");
    const todo = photos.filter((p) => !p.read);
    for (let i = 0; i < todo.length; i++) {
      setBusy(`Reading photo ${i + 1} of ${todo.length}…`);
      const photo = todo[i];
      if (!photo) continue;
      let data: unknown;
      try { data = await extraction.mutateAsync({ data: { image: photo.url } }); }
      catch (error) { setMsg(error instanceof Error ? error.message : "Photo reading failed. Please try again."); break; }
      const found = cleanBlocks(data);
      if (!found.length) { setMsg("No rows found. Rotate or retake the photo."); break; }
      setBlocks((b) => mergeBlocks(b, found));
      setPhotos((all) => all.map((x) => (x.id === photo.id ? { ...x, read: true } : x)));
    }
    setBusy("");
  }

  const edit = (bi: number, ri: number, patch: Partial<Row>) =>
    setBlocks((all) => all.map((b, i) => i !== bi ? b : { ...b, rows: b.rows.map((r, j) => (j === ri ? { ...r, ...patch, doubtful: false } : r)) }));
  const setRows = (bi: number, fn: (rows: Row[]) => Row[]) =>
    setBlocks((all) => all.map((b, i) => (i === bi ? { ...b, rows: fn(b.rows) } : b)));

  async function save() {
    if (confirmedDate !== date) return setMsg("Choose the production date before saving.");
    const issues = problems(blocks, date);
    if (issues.length) return setMsg(issues.slice(0, 6).join("; "));
    const rows = blocks.flatMap((b) => b.rows);
    const doubtful = rows.filter((r) => r.doubtful).length;
    const mismatch = blocks.some((b) => b.written_total !== null && blockTotal(b) !== b.written_total);
    if ((doubtful || mismatch) && !confirm(`${doubtful} doubtful row(s)${mismatch ? " and a total mismatch" : ""}. Save anyway?`)) return;

    setBusy("Saving…");
    const lots = rows.map((r) => r.lot_no);
    const saved: string[] = [];
    const wanted = new Set(blocks.flatMap((b) => b.rows.map((r) => lotKey(b.date ?? date, r.lot_no))));
    const years = [...new Set(blocks.map((b) => finYear(b.date ?? date)))];
    for (let i = 0; i < lots.length; i += 200) {
      const old = await supabase.from("production_entries").select("lot_no, production_date").in("fy", years).in("lot_no", lots.slice(i, i + 200));
      if (old.error) { setBusy(""); return setMsg(old.error.message); }
      saved.push(...old.data.filter((x) => wanted.has(lotKey(x.production_date, x.lot_no))).map((x) => x.lot_no));
    }
    if (saved.length) {
      const list = saved.slice(0, 5).join(", ");
      if (!confirm(`${saved.length} lot(s) already saved (${list}). Replace them?`)) return setBusy("");
    }
    const records = blocks.flatMap((b) => b.rows.map(({ doubtful: _, ...r }) => ({ ...r, ...splitDefect(r.quality, r.defect), machine_no: r.machine_no!, gray_meters: r.gray_meters!, production_date: b.date ?? date })));
    const { error } = await supabase.from("production_entries").upsert(records, { onConflict: "fy,lot_no" });
    setBusy("");
    if (error) return setMsg(/row-level security/i.test(error.message) ? "Some lots were saved earlier or by another user. Ask the supervisor to correct them." : error.message);
    await queryClient.invalidateQueries({queryKey:["production"]});
    setBlocks([]); setPhotos([]);
    setMsg(`Saved ${rows.length} lots.`);
  }

  if (confirmedDate !== date) return (
    <form className="card stack" onSubmit={(e) => { e.preventDefault(); if (!selectedDate) return; onDateChange(selectedDate); setConfirmedDate(selectedDate); }}>
      <h3>Which date is this production for?</h3>
      <p>Select the actual production date before adding photos, importing Excel, or entering lots.</p>
      <label>Production date / ઉત્પાદન તારીખ<input type="date" required value={selectedDate} onChange={e => setSelectedDate(e.target.value)} /></label>
      <button className="btn accent" disabled={!selectedDate}>Continue to entry</button>
    </form>
  );

  return (
    <>
      <div className="info"><b>Production date: {dmy(date)}</b> <button onClick={() => { setSelectedDate(date); setConfirmedDate(""); }}>Change production date</button></div>
      <p className="info">Quality and Defect are separate. TP is a defect, not a quality.</p>
      <div className="actions">
        <label className="btn">📷 Take photo / ફોટો પાડો
          <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
        </label>
        <label className="btn">🖼 Upload / અપલોડ
          <input type="file" accept="image/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
        </label>
        <button className="btn plain" onClick={() => setBlocks((b) => [...b, { written_total: null, rows: [blankRow()] }])}>✎ Manual / હાથથી</button>
      </div>
      <div className="actions">
        <label className="btn plain">📊 Import Excel / એક્સેલ
          <input type="file" accept=".xlsx" hidden onChange={(e) => { importExcel(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        <button className="btn plain" onClick={async () => download(await template())}>Excel format</button>
      </div>

      <div className="photos">
        {photos.map((p) => (
          <figure key={p.id}>
            <a href={p.url} onClick={(e) => { e.preventDefault(); window.open()?.document.write(`<img src="${p.url}" style="width:100%">`); }}>
              <img src={p.url} alt="Register page" width={140} height={160} />
            </a>
            <figcaption>
              {p.read ? "✓ Read" : <button onClick={() => rotate(p)}>⟳ Rotate</button>}
              <button onClick={() => setPhotos((a) => a.filter((x) => x.id !== p.id))}>Remove</button>
            </figcaption>
          </figure>
        ))}
      </div>
      {photos.some((p) => !p.read) && <button className="btn accent wide" disabled={!!busy} onClick={read}>Read photos / ફોટો વાંચો</button>}
      {busy && <p className="info">{busy}</p>}
      {msg && <p className="info" role="status">{msg}</p>}

      {blocks.map((b, bi) => {
        const sum = blockTotal(b);
        return (
          <section key={bi}>
            <h3>Report {bi + 1} · {b.rows.length} lots · {dmy(b.date ?? date)}</h3>
            <button type="button" className="btn plain" disabled={!!busy} aria-label={`Delete added report ${bi + 1}`} onClick={() => {
              if (!confirm(`Delete added report ${bi + 1} and its ${b.rows.length} row(s)? This only removes unsaved entries.`)) return;
              setBlocks((all) => all.filter((_, i) => i !== bi));
              setMsg("Added report deleted. Saved production records were not changed.");
            }}>Delete added report / રિપોર્ટ કાઢો</button>
            <div className="grid head"><span>Lot<br />લોટ</span><span>M/c<br />મશીન</span><span>Grey Mtr<br />મીટર</span><span>Quality<br />ક્વોલિટી</span><span>Defect (TP)<br />ડિફેક્ટ</span><span>Grade<br />ગ્રેડ</span><span /></div>
            {b.rows.map((r, ri) => (
              <div className={"grid" + (r.doubtful ? " doubt" : "")} key={ri}>
                <input aria-label="Lot number" value={r.lot_no} inputMode="numeric" onChange={(e) => edit(bi, ri, { lot_no: e.target.value.trim() })} />
                <input aria-label="Machine number" type="number" value={r.machine_no ?? ""} onChange={(e) => edit(bi, ri, { machine_no: e.target.value ? Number(e.target.value) : null })} />
                <input aria-label="Grey meters" type="number" value={r.gray_meters ?? ""} onChange={(e) => edit(bi, ri, { gray_meters: e.target.value ? Number(e.target.value) : null })} />
                <input aria-label="Quality" value={r.quality} onChange={(e) => edit(bi, ri, { ...splitDefect(e.target.value, r.defect) })} />
                <select aria-label="Defect" value={r.defect} onChange={(e) => edit(bi, ri, { defect: e.target.value })}>
                  <option value="">-</option><option value="TP">TP</option>
                  {r.defect && r.defect !== "TP" && <option>{r.defect}</option>}
                </select>
                <input aria-label="Grade" value={r.mark} onChange={(e) => edit(bi, ri, { mark: e.target.value })} />
                <button aria-label="Delete row" onClick={() => setRows(bi, (rows) => rows.filter((_, j) => j !== ri))}>✕</button>
              </div>
            ))}
            <button onClick={() => setRows(bi, (rows) => [...rows, blankRow()])}>+ Add row</button>
            <p className={"total " + (b.written_total === null ? "" : sum === b.written_total ? "ok" : "bad")}>
              App total / એપ તોટલ: <b>{sum}</b> · Register total / રજિસ્ટર તોટલ:{" "}
              <input aria-label="Register total" type="number" value={b.written_total ?? ""}
                onChange={(e) => setBlocks((all) => all.map((x, i) => i === bi ? { ...x, written_total: e.target.value ? Number(e.target.value) : null } : x))} />
              {b.written_total !== null && (sum === b.written_total ? " ✓ Matched" : ` ✗ Difference ${Math.round((sum - b.written_total) * 100) / 100}`)}
            </p>
          </section>
        );
      })}
      {blocks.length > 0 && <button className="btn accent wide" disabled={!!busy} onClick={save}>Save production / સેવ કરો</button>}
    </>
  );
}
