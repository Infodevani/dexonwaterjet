import type { Table } from "./reports";

const fileName = (tables: Table[], ext: string) =>
  `${tables.length === 1 ? tables[0]!.name.replace(/ /g, "_") : "All_reports"}_${new Date().toISOString().slice(0, 10)}.${ext}`;

export async function excelFile(tables: Table[]): Promise<File> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  for (const t of tables) {
    const ws = wb.addWorksheet(t.name);
    ws.addRow([`Waterjet Production: ${t.title}`]).font = { bold: true };
    ws.addRow(t.head).font = { bold: true };
    t.body.forEach((r) => ws.addRow(r));
    ws.addRow(t.foot).font = { bold: true };
    ws.columns.forEach((c) => (c.width = 16));
  }
  const data = await wb.xlsx.writeBuffer();
  return new File([new Uint8Array(data)], fileName(tables, "xlsx"), { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

export async function pdfFile(tables: Table[]): Promise<File> {
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");
  const doc = new jsPDF({ orientation: tables.some((t) => t.head.length > 6) ? "landscape" : "portrait" });
  tables.forEach((t, i) => {
    if (i) doc.addPage();
    doc.setFontSize(11);
    doc.text(`Waterjet Production: ${t.title}`, 14, 14);
    autoTable(doc, { startY: 20, head: [t.head], body: t.body, foot: [t.foot], showFoot: "lastPage", horizontalPageBreak: true, horizontalPageBreakRepeat: 0 });
  });
  return new File([new Uint8Array(doc.output("arraybuffer"))], fileName(tables, "pdf"), { type: "application/pdf" });
}

export function download(file: File) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

export async function share(file: File) {
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: file.name }); }
    catch (e) { if ((e as Error).name !== "AbortError") download(file); }
  } else download(file);
}
