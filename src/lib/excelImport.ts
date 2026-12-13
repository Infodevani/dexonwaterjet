import { Block, carryQuality, num } from "./logic";

const HEAD = ["Date", "Lot No", "Machine No", "Grey Mtr", "Quality", "Defect", "Grade"];

const isoDate = (v: unknown): string | null => {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  const m = String(v).trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/); // dd-mm-yyyy
  const iso = m ? `${m[3]}-${m[2]!.padStart(2, "0")}-${m[1]!.padStart(2, "0")}` : String(v).trim();
  const d = new Date(iso + "T00:00:00Z");
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) && !isNaN(+d) && d.toISOString().startsWith(iso) ? iso : null;
};

export async function readExcel(data: Pick<Blob, "arrayBuffer">): Promise<Block[]> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(await data.arrayBuffer()); }
  catch { throw new Error("This file could not be read. Please use an .xlsx file."); }

  const byDate = new Map<string, Block>();
  let col: Record<string, number> | null = null;
  wb.worksheets[0]?.eachRow((row) => {
    const value = (i: number) => {
      const v: any = i ? row.getCell(i).value : "";
      return v && typeof v === "object" && !(v instanceof Date) ? (v.result ?? v.text ?? "") : (v ?? "");
    };
    if (!col) {
      const names: string[] = [];
      row.eachCell((c, i) => (names[i] = String(c.text).toLowerCase()));
      const find = (re: RegExp) => Math.max(0, names.findIndex((n) => re.test(n ?? "")));
      const c = { date: find(/date/), lot: find(/lot/), machine: find(/machine|m\/c/), meters: find(/mtr|meter|metre|gr[ae]y/), quality: find(/quality/), defect: find(/defect|^tp$/), mark: find(/mark|grade/) };
      if (c.lot && c.machine && c.meters && c.quality) col = c;
      return;
    }
    const lot = String(value(col["lot"] ?? 0)).trim();
    if (!lot || /total/i.test(lot)) return;
    const raw = value(col["date"] ?? 0);
    let date: string | undefined;
    if (raw !== "") {
      const d = isoDate(raw);
      if (!d) throw new Error(`Row ${row.number}: date should be dd-mm-yyyy.`);
      date = d;
    }
    const block = byDate.get(date ?? "") ?? { written_total: null, rows: [], ...(date ? { date } : {}) };
    block.rows.push({ lot_no: lot, machine_no: num(value(col["machine"] ?? 0)), gray_meters: num(value(col["meters"] ?? 0)),
      quality: String(value(col["quality"] ?? 0)).trim(), defect: String(value(col["defect"] ?? 0)).trim(), mark: String(value(col["mark"] ?? 0)).trim(), doubtful: false });
    byDate.set(date ?? "", block);
  });
  if (!byDate.size) throw new Error("No rows found. Columns needed: Lot No, Machine No, Grey Mtr, Quality.");
  return [...byDate.values()].map((b) => ({ ...b, rows: carryQuality(b.rows) }));
}

export async function template(): Promise<File> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Production");
  ws.addRow(HEAD).font = { bold: true };
  ws.columns.forEach((c) => (c.width = 16));
  ws.getColumn(1).numFmt = "dd-mm-yyyy";
  return new File([new Uint8Array(await wb.xlsx.writeBuffer())], "Production_format.xlsx");
}
