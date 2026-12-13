export type Row = { lot_no: string; machine_no: number | null; gray_meters: number | null; quality: string; defect: string; mark: string; doubtful: boolean };
export type Block = { written_total: number | null; rows: Row[]; date?: string };
export type Role = "pending" | "operator" | "supervisor" | "owner";
export type Entry = { lot_no: string; machine_no: number; gray_meters: number; quality: string; defect: string; mark: string; production_date: string };

export const blankRow = (): Row => ({ lot_no: "", machine_no: null, gray_meters: null, quality: "", defect: "", mark: "", doubtful: false });

export const num = (v: unknown) => (v === null || v === "" || v === undefined || !Number.isFinite(Number(v)) ? null : Number(v));

const DITTO = /^(?:["'”“〃.,\-]+|11|1 1|\/\/)$/;

/** Safety net: "TP" is a defect, so it is moved out of the quality text. */
export function splitDefect(quality: string, defect = "") {
  const hasTp = /\bTP\b/i.test(`${quality} ${defect}`);
  const rest = quality.replace(/\bTP\b/gi, " ").replace(/\s+/g, " ").trim();
  return { quality: DITTO.test(rest) ? "" : rest, defect: hasTp ? "TP" : defect.trim() };
}

/** Rows without a quality (only TP or ditto) take the quality of the row above. */
export function carryQuality(rows: Row[]): Row[] {
  let last = "";
  return rows.map((r) => {
    const s = splitDefect(r.quality, r.defect);
    last = s.quality || last;
    return { ...r, quality: last, defect: s.defect };
  });
}

export function cleanBlocks(raw: unknown): Block[] {
  const blocks = (raw as { blocks?: unknown[] })?.blocks;
  if (!Array.isArray(blocks)) return [];
  return blocks.map((b: any) => ({
    written_total: num(b?.written_total),
    rows: carryQuality((Array.isArray(b?.rows) ? b.rows : []).map((r: any) => ({
      lot_no: String(r?.lot_no ?? "").trim(),
      machine_no: num(r?.machine_no),
      gray_meters: num(r?.gray_meters),
      quality: String(r?.quality ?? "").trim(),
      defect: String(r?.defect ?? "").trim(),
      mark: String(r?.mark ?? "").trim(),
      doubtful: !!r?.doubtful,
    }))),
  })).filter((b) => b.rows.length || b.written_total !== null);
}

/** Overlapping photos of one page: blocks sharing a lot number are joined; conflicting values are flagged. */
export function mergeBlocks(existing: Block[], incoming: Block[]): Block[] {
  const out = existing.map((b) => ({ ...b, rows: [...b.rows] }));
  for (const inc of incoming) {
    const lots = new Set(inc.rows.map((r) => r.lot_no).filter(Boolean));
    const target = out.find((b) => b.rows.some((r) => lots.has(r.lot_no)));
    if (!target) { out.push({ ...inc, rows: [...inc.rows] }); continue; }
    target.written_total = target.written_total ?? inc.written_total;
    for (const r of inc.rows) {
      const i = target.rows.findIndex((x) => r.lot_no && x.lot_no === r.lot_no);
      if (i < 0) { target.rows.push(r); continue; }
      const a = target.rows[i];
      if (!a) continue;
      const differs = a.machine_no !== r.machine_no || a.gray_meters !== r.gray_meters || a.defect !== r.defect;
      target.rows[i] = { ...a, quality: a.quality || r.quality, defect: a.defect || r.defect, doubtful: a.doubtful || differs };
    }
    target.rows.sort((a, b) => a.lot_no.localeCompare(b.lot_no, undefined, { numeric: true }));
  }
  return out;
}

export const blockTotal = (b: Block) => Math.round(b.rows.reduce((s, r) => s + (r.gray_meters ?? 0), 0) * 100) / 100;

export function problems(blocks: Block[], date = today()): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const rows = blocks.flatMap((b) => b.rows.map((r) => ({ ...r, day: b.date ?? date })));
  if (!rows.length) out.push("No rows to save.");
  rows.forEach((r, i) => {
    const id = r.lot_no || `row ${i + 1}`;
    if (!r.lot_no) out.push(`${id}: lot number missing`);
    else if (seen.has(lotKey(r.day, r.lot_no))) out.push(`${id}: lot number repeated`);
    seen.add(lotKey(r.day, r.lot_no));
    if (!r.machine_no || r.machine_no < 1 || !Number.isInteger(r.machine_no)) out.push(`${id}: check machine number`);
    if (!r.gray_meters || r.gray_meters <= 0) out.push(`${id}: check meters`);
    if (!splitDefect(r.quality, r.defect).quality) out.push(`${id}: quality missing (TP is a defect)`);
  });
  return out;
}

export type Group = "day" | "machine" | "quality";
export type Summary = { key: string; lots: number; meters: number };

export function summarise(entries: Entry[], by: Group): Summary[] {
  const map = new Map<string, Summary>();
  for (const e of entries) {
    const label = by === "day" ? e.production_date : by === "machine" ? String(e.machine_no) : e.quality.trim().replace(/\s+/g, " ");
    const id = label.toLowerCase();
    const s = map.get(id) ?? { key: label, lots: 0, meters: 0 };
    s.lots += 1;
    s.meters = Math.round((s.meters + Number(e.gray_meters)) * 100) / 100;
    map.set(id, s);
  }
  return [...map.values()].sort((a, b) => a.key.localeCompare(b.key, undefined, { numeric: true }));
}

export const finYear = (iso: string) => Number(iso.slice(0, 4)) - (Number(iso.slice(5, 7)) < 4 ? 1 : 0);
export const lotKey = (date: string, lot: string) => `${finYear(date)}|${lot}`;

export const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
export const dmy = (iso: string) => iso.split("-").reverse().join("-");
