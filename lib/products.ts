import {z} from 'zod';
import {AISLES} from './map.ts';

export const productInput = z.object({
  id:z.string().trim().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/, 'Use up to 64 letters, numbers, dots, underscores or hyphens.'),
  name:z.string().trim().min(2).max(180),brand:z.string().trim().min(1).max(100),
  category:z.string().trim().min(1).max(100),subcategory:z.string().trim().max(100).default(''),
  aisle:z.string().refine(v=>AISLES.some(a=>a.id===v),'Choose a mapped aisle (A01–A24).'),
  shelf:z.string().trim().min(1).max(24),
  referencePrice:z.number().finite().min(0).max(1000000).refine(v=>Math.abs(v*100-Math.round(v*100))<0.00001,'Use at most two decimal places.'),
  aliases:z.string().trim().max(240).default(''),active:z.boolean().default(true),
});
export type ProductInput=z.infer<typeof productInput>;
export type Product=ProductInput&{source:string;locationSource:string;sourceIndex:number|null;revision:number;updatedAt:string};
export type CatalogueSnapshot={products:Product[];revision:number};
export const CSV_HEADERS=['id','name','brand','category','subcategory','aisle','shelf','reference_price','aliases','active'];
export type ImportPreview={rows:ProductInput[];errors:{row:number;message:string}[];total:number;creates:number;updates:number};

// Quoted commas, escaped quotes, BOMs and multiline fields are handled explicitly.
export function parseCSV(text:string):string[][]{
  if(text.length>1000000)throw new Error('CSV files must be smaller than 1 MB.');
  text=text.replace(/^\uFEFF/,'');
  const rows:string[][]=[];let row:string[]=[],field='',quoted=false,afterQuote=false;
  const addField=()=>{row.push(field);field='';afterQuote=false};
  const addRow=()=>{addField();if(row.some(x=>x.trim()))rows.push(row);row=[];if(rows.length>501)throw new Error('Import at most 500 product rows at a time.');};
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++}else{quoted=false;afterQuote=true}}else field+=c;continue;}
    if(c==='"'){if(field||afterQuote)throw new Error('Unexpected quote. Enclose the whole field in double quotes.');quoted=true;continue;}
    if(c===','){addField();continue;}
    if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;addRow();continue;}
    if(afterQuote)throw new Error('Unexpected text after a quoted field.');
    field+=c;
  }
  if(quoted)throw new Error('A quoted field was not closed.');
  if(field||row.length||afterQuote)addRow();
  return rows;
}
export function previewCSV(text:string,existing:Product[]):ImportPreview{
  const result:ImportPreview={rows:[],errors:[],total:0,creates:0,updates:0};
  let data:string[][];try{data=parseCSV(text)}catch(e){result.errors.push({row:0,message:(e as Error).message});return result;}
  if(data.length<2){result.errors.push({row:0,message:'Include a header and at least one product row.'});return result;}
  const header=data[0].map(x=>x.trim().toLowerCase());
  if(new Set(header).size!==header.length){result.errors.push({row:1,message:'Duplicate column headings are not allowed.'});return result;}
  const missing=CSV_HEADERS.filter(h=>!header.includes(h));
  if(missing.length){result.errors.push({row:1,message:'Missing columns: '+missing.join(', ')});return result;}
  const seen=new Set<string>();result.total=data.length-1;
  data.slice(1).forEach((values,index)=>{
    const row=index+2;
    if(values.length!==header.length){result.errors.push({row,message:'Column count does not match the header.'});return;}
    const v=Object.fromEntries(header.map((h,i)=>[h,values[i].replace(/^'(?=[=+@\-\t\r])/,'').trim()]));
    if(!['true','false'].includes(v.active.toLowerCase())){result.errors.push({row,message:'active must be true or false.'});return;}
    if(!/^\d+(\.\d{1,2})?$/.test(v.reference_price)){result.errors.push({row,message:'reference_price must be a non-negative number with at most two decimal places.'});return;}
    const check=productInput.safeParse({id:v.id,name:v.name,brand:v.brand,category:v.category,subcategory:v.subcategory,aisle:v.aisle,shelf:v.shelf,referencePrice:Number(v.reference_price),aliases:v.aliases,active:v.active.toLowerCase()==='true'});
    if(!check.success){result.errors.push({row,message:check.error.issues.map(e=>`${e.path.join('.')}: ${e.message}`).join(' ')});return;}
    if(seen.has(check.data.id)){result.errors.push({row,message:`Duplicate product ID: ${check.data.id}`});return;}
    seen.add(check.data.id);result.rows.push(check.data);
    if(existing.some(p=>p.id===check.data.id))result.updates++;else result.creates++;
  });
  return result;
}
function csvCell(value:unknown){let s=String(value??'');if(/^[\s]*[=+@-]|^[\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
export function exportProducts(products:ProductInput[]){
  return '\uFEFF'+[CSV_HEADERS,...products.map(p=>[p.id,p.name,p.brand,p.category,p.subcategory,p.aisle,p.shelf,p.referencePrice.toFixed(2),p.aliases,String(p.active)])].map(row=>row.map(csvCell).join(',')).join('\r\n');
}
