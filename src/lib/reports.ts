import { dmy, Entry, summarise, splitDefect } from "./logic";

export type Table = { name: string; title: string; head: string[]; body: (string | number)[][]; foot: (string | number)[] };

const round = (n: number) => Math.round(n * 100) / 100;
const sum = (list: Entry[]) => round(list.reduce((s, e) => s + Number(e.gray_meters), 0));

export function buildReports(entries: Entry[], from: string, to: string): Table[] {
  entries = entries.map(e => ({ ...e, ...splitDefect(e.quality, e.defect) }));
  const period = `${dmy(from)} to ${dmy(to)}`;
  const simple = (name: string, by: "day" | "machine" | "quality", label: string): Table => ({
    name, title: `${name} (${period})`, head: [label, "Lots", "Grey Mtr", "TP Mtr"],
    body: summarise(entries, by).map((s) => [by === "day" ? dmy(s.key) : s.key, s.lots, s.meters,
      summarise(entries.filter((e) => e.defect), by).find((d) => d.key.toLowerCase() === s.key.toLowerCase())?.meters ?? 0]),
    foot: ["TOTAL", entries.length, sum(entries), sum(entries.filter((e) => e.defect))],
  });

  const qualities = summarise(entries, "quality").map((s) => s.key);
  const same = (a: string, b: string) => a.trim().replace(/\s+/g, " ").toLowerCase() === b.toLowerCase();
  const pivot: Table = {
    name: "Machine x Quality", title: `Machine x Quality, grey meters (${period})`,
    head: ["Machine No", ...qualities, "Total"],
    body: summarise(entries, "machine").map((m) => {
      const own = entries.filter((e) => String(e.machine_no) === m.key);
      return [m.key, ...qualities.map((q) => sum(own.filter((e) => same(e.quality, q)))), m.meters];
    }),
    foot: ["TOTAL", ...qualities.map((q) => sum(entries.filter((e) => same(e.quality, q)))), sum(entries)],
  };

  const tp = entries.filter((e) => e.defect);
  const register: Table = {
    name: "Register", title: `Production register (${period})`,
    head: ["Date", "Lot No", "Machine No", "Grey Mtr", "Quality", "Defect", "Grade"],
    body: entries.map((e) => [dmy(e.production_date), e.lot_no, e.machine_no, Number(e.gray_meters), e.quality, e.defect, e.mark]),
    foot: ["TOTAL", `${entries.length} lots`, "", sum(entries), "", `TP ${sum(tp)}`, ""],
  };
  const share = (part: number, whole: number) => (whole ? `${round((part / whole) * 100)}%` : "-");
  const defects: Table = {
    name: "Defect wise", title: `Defect (TP) by machine (${period})`, head: ["Machine No", "TP Lots", "TP Mtr", "Total Mtr", "TP %"],
    body: summarise(tp, "machine").map((m) => {
      const total = sum(entries.filter((e) => String(e.machine_no) === m.key));
      return [m.key, m.lots, m.meters, total, share(m.meters, total)];
    }),
    foot: ["TOTAL", tp.length, sum(tp), sum(entries), share(sum(tp), sum(entries))],
  };
  const marked = entries.filter((e) => e.mark.trim());
  const grades = [...new Set(marked.map((e) => e.mark.trim().toUpperCase()))].sort();
  const grade: Table = {
    name: "Grade wise", title: `Grade wise, marked lots only (${period})`, head: ["Grade", "Lots", "Grey Mtr"],
    body: grades.map((g) => { const own = marked.filter((e) => e.mark.trim().toUpperCase() === g); return [g, own.length, sum(own)]; }),
    foot: ["TOTAL", marked.length, sum(marked)],
  };
  return [simple("Day wise", "day", "Date"), simple("Machine wise", "machine", "Machine No"), simple("Quality wise", "quality", "Quality"), pivot, defects, grade, register];
}

/** 1st of the month to the chosen date, against the same days of the previous month. */
export function mtdRanges(date: string) {
  const [y = 0, m = 1, d = 1] = date.split("-").map(Number);
  const iso = (yy: number, mm: number, dd: number) => new Date(Date.UTC(yy, mm, dd)).toISOString().slice(0, 10);
  const lastDay = new Date(Date.UTC(y, m - 1, 0)).getUTCDate();
  return { from: iso(y, m - 1, 1), to: date, prevFrom: iso(y, m - 2, 1), prevTo: iso(y, m - 2, Math.min(d, lastDay)) };
}

/** `entries` must cover both ranges. */
export function monthReport(entries: Entry[], date: string): Table {
  entries = entries.map(e => ({ ...e, ...splitDefect(e.quality, e.defect) }));
  const r = mtdRanges(date);
  const within = (a: string, b: string) => entries.filter((e) => e.production_date >= a && e.production_date <= b);
  const now = within(r.from, r.to), before = within(r.prevFrom, r.prevTo);
  const line = (label: string, a: number, b: number) => [label, a, b, round(a - b), b ? `${round(((a - b) / b) * 100)}%` : "-"];
  const keys = summarise([...now, ...before], "quality").map((s) => s.key);
  const meters = (list: Entry[], q: string) => summarise(list, "quality").find((s) => s.key.toLowerCase() === q.toLowerCase())?.meters ?? 0;
  return {
    name: "Month to date",
    title: `Month to date: ${dmy(r.from)} to ${dmy(r.to)} vs ${dmy(r.prevFrom)} to ${dmy(r.prevTo)}`,
    head: ["Quality", "This month", "Last month", "Difference", "Change"],
    body: keys.map((q) => line(q, meters(now, q), meters(before, q))),
    foot: line("TOTAL", sum(now), sum(before)),
  };
}
