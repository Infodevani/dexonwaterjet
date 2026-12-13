import {describe,it,expect} from 'vitest';
import {blankRow,blockTotal,cleanBlocks,mergeBlocks,problems,summarise,splitDefect,type Entry} from '@/lib/logic';
import {buildReports,monthReport,mtdRanges} from '@/lib/reports';
import {readExcel,template} from '@/lib/excelImport';
import {excelFile,pdfFile} from '@/lib/export';
import ExcelJS from 'exceljs';
import {File,Blob} from 'node:buffer';
// Vitest runs in jsdom; use native byte-preserving File/Blob for the export helpers.
describe('Waterjet source rules',()=>{
 it('merges overlapping photos and preserves the written total',()=>{
  const data:[number,number,string][]=[[11,159,'Banglori'],[9,230,'Banglori'],[9,230,'Banglori'],[13,200,'Banglori'],[13,200,'Banglori'],[10,250,'Banglori'],[10,160,'Banglori'],[24,100,'Roto TP'],[24,100,'TP'],[26,250,'Roto'],[26,262,'Roto'],[9,184,'TP'],[34,230,'TP'],[34,230,'TP'],[24,100,'TP'],[24,100,'TP'],[13,211,'Banglori']];
  const rows=data.map(([machine_no,gray_meters,quality],i)=>({lot_no:String(16035+i),machine_no,gray_meters,quality}));
  const blocks=mergeBlocks(cleanBlocks({blocks:[{rows:rows.slice(0,12),written_total:null}]}),cleanBlocks({blocks:[{rows:rows.slice(8),written_total:3196}]}));
  expect(blocks).toHaveLength(1);expect(blocks[0]?.rows).toHaveLength(17);expect(blockTotal(blocks[0]!)).toBe(3196);expect(blocks[0]?.written_total).toBe(3196);expect(problems(blocks)).toEqual([]);
 });
 it('carries ditto quality but never carries TP defects',()=>{const got=cleanBlocks({blocks:[{rows:[{quality:'Banglori'},{quality:'TP 11'},{quality:'11'},{quality:'Roto TP'},{quality:'',defect:'TP'}]}]});expect(got[0]?.rows.map(r=>[r.quality,r.defect])).toEqual([['Banglori',''],['Banglori','TP'],['Banglori',''],['Roto','TP'],['Roto','TP']]);});
 it('moves manually typed TP into Defect and requires the actual quality',()=>{
  expect(splitDefect('Roto TP')).toEqual({quality:'Roto',defect:'TP'});
  const row={...blankRow(),lot_no:'1',machine_no:1,gray_meters:100,quality:'TP'};
  expect(problems([{rows:[row],written_total:null}])).toEqual(['1: quality missing (TP is a defect)']);
 });
 it('never reports TP as a quality',()=>{const row={lot_no:'1',machine_no:1,gray_meters:100,quality:'Roto TP',defect:'',mark:'',production_date:'2026-12-13'};const tables=buildReports([row],'2026-12-13','2026-12-13');expect(tables.find(t=>t.name==='Quality wise')?.body).toEqual([['Roto',1,100]]);expect(tables.find(t=>t.name==='Register')?.body[0]?.slice(4,6)).toEqual(['Roto','TP']);});
 it('includes TP meters once in the main quantity of every production summary',()=>{
  const base={lot_no:'1',machine_no:1,gray_meters:100,quality:'Roto',defect:'TP',mark:'',production_date:'2026-12-13'};
  const tables=buildReports([base,{...base,lot_no:'2',gray_meters:50,defect:''}],'2026-12-13','2026-12-13');
  for(const name of ['Day wise','Machine wise','Quality wise']){
   const table=tables.find(t=>t.name===name)!;
   expect(table.head).toHaveLength(3);
   expect(table.body[0]?.slice(1)).toEqual([2,150]);
   expect(table.foot).toEqual(['TOTAL',2,150]);
  }
  const register=tables.find(t=>t.name==='Register')!;
  expect(register.body[0]?.slice(3,6)).toEqual([100,'Roto','TP']);
  expect(register.foot).toEqual(['TOTAL','2 lots','',150,'','','']);
 });
 it('rejects invalid row values' ,()=>{expect(problems([{rows:[blankRow()],written_total:null}])).toHaveLength(4);});
 it('restarts lot numbers in April but rejects same financial year duplicates',()=>{const row={...blankRow(),lot_no:'1',machine_no:1,gray_meters:1,quality:'Roto'};const blk=(date:string)=>({date,rows:[row],written_total:null});expect(problems([blk('2026-03-31'),blk('2026-04-01')])).toEqual([]);expect(problems([blk('2026-04-01'),blk('2027-03-31')])).toHaveLength(1);});
 const entry=(production_date:string,machine_no:number,gray_meters:number,quality:string):Entry=>({lot_no:'1',mark:'',defect:'',production_date,machine_no,gray_meters,quality});
 const list=[entry('2026-11-05',2,100,'Roto'),entry('2026-12-01',2,150,'Roto'),entry('2026-12-02',3,200,'Banglori'),entry('2026-11-20',2,999,'Banglori')];
 it('compares equal month-to-date ranges, including short months',()=>{expect(monthReport(list,'2026-12-12').foot).toEqual(['TOTAL',350,100,250,'250%']);expect(mtdRanges('2026-03-31').prevTo).toBe('2026-02-28');expect(mtdRanges('2026-01-15').prevFrom).toBe('2025-12-01');});
 it('keeps machine/quality totals consistent',()=>{const rows=list.slice(1,3);expect(buildReports(rows,'2026-12-01','2026-12-02')[3]?.foot).toEqual(['TOTAL',200,150,350]);expect(summarise(rows,'quality').reduce((s,r)=>s+r.meters,0)).toBe(350);});
 it('calculates TP percentage and marked-grade totals',()=>{const tables=buildReports([{...list[1]!,defect:'TP'},list[2]!],'2026-12-01','2026-12-02');expect(tables.find(t=>t.name==='Defect wise')?.foot).toEqual(['TOTAL',1,150,350,'42.86%']);expect(buildReports([{...list[0]!,mark:'s'}],'2026-11-01','2026-11-30').find(t=>t.name==='Grade wise')?.foot[2]).toBe(100);});
 it('imports dated Excel rows and rejects invalid dates',async()=>{const originalFile=globalThis.File;globalThis.File=File as typeof globalThis.File;try{const wb=new ExcelJS.Workbook();await wb.xlsx.load(await(await template()).arrayBuffer());const ws=wb.worksheets[0]!;ws.addRow(['12-12-2026',16035,11,159,'Banglori']);ws.addRow([new Date(Date.UTC(2026,11,11)),16036,9,230,'Roto']);const blocks=await readExcel(new Blob([new Uint8Array(await wb.xlsx.writeBuffer())]));expect(blocks.map(b=>[b.date,b.rows[0]?.lot_no,b.rows[0]?.gray_meters])).toEqual([['2026-12-12','16035',159],['2026-12-11','16036',230]]);ws.addRow(['31-02-2026',1,1,1,'x']);await expect(readExcel(new Blob([new Uint8Array(await wb.xlsx.writeBuffer())]))).rejects.toThrow(/date/);}finally{globalThis.File=originalFile;}});
 it('produces Excel sheets and a nonempty PDF',async()=>{const originalFile=globalThis.File;globalThis.File=File as typeof globalThis.File;try{const tables=buildReports(list.slice(1,3),'2026-12-01','2026-12-02');const excel=await excelFile(tables);const wb=new ExcelJS.Workbook();await wb.xlsx.load(await excel.arrayBuffer());expect(wb.worksheets).toHaveLength(7);const pdf=await pdfFile([tables[0]!]);expect(pdf.size).toBeGreaterThan(1000);expect(pdf.type).toBe('application/pdf');}finally{globalThis.File=originalFile;}});
});
