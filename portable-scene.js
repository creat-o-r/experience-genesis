import {canonical,digest,inspect} from "./signed-experience.js";
const primitive=v=>v===null||["string","number","boolean"].includes(typeof v);
const own=(obj,k)=>Object.hasOwn(obj,k);
export function selectionModel(snapshots,{filters=[],fields,order,layout="cards"}){
 return {format:"selection-experience/v1",sources:snapshots.map(s=>({id:s.body.source,revision:s.body.revision})).sort((a,b)=>a.id.localeCompare(b.id)),filters,fields,order,layout};
}
function validate(m){
 if(m.format!=="selection-experience/v1"||!["cards","comparison"].includes(m.layout)||!Array.isArray(m.sources)||!m.sources.length||!Array.isArray(m.fields)||!m.fields.length||new Set(m.fields).size!==m.fields.length||m.fields.some(f=>typeof f!=="string"||!f)||!m.fields.includes(m.order)||!Array.isArray(m.filters)||m.filters.some(f=>typeof f.field!=="string"||!["eq","gte"].includes(f.op)||!primitive(f.value)||(f.op==="gte"&&!Number.isFinite(f.value))))throw Error("Unsupported selection model");
}
export async function composeSelection(model,snapshots){
 validate(model);
 const rows=snapshots.flatMap(s=>s.body.records.filter(r=>model.filters.every(f=>own(r.fields,f.field)&&(f.op==="eq"?r.fields[f.field]===f.value:typeof r.fields[f.field]==="number"&&r.fields[f.field]>=f.value))&&model.fields.every(f=>own(r.fields,f)&&primitive(r.fields[f]))).map(r=>({source:s.body.source,revision:s.body.revision,record:r.id,values:Object.fromEntries(model.fields.map(f=>[f,r.fields[f]]))})));
 rows.sort((a,b)=>String(a.values[model.order]).localeCompare(String(b.values[model.order]))||a.source.localeCompare(b.source)||a.record.localeCompare(b.record));
 return {model,rows,hash:await digest({model,rows})};
}
// Reconstruct independently of the composer. The caller supplies trusted keys and expected source set.
export async function verifySelection(scene,snapshots,trust,expectedSources){
 const m=scene.model;validate(m);
 const actual=snapshots.map(s=>({id:s.body.source,revision:s.body.revision})).sort((a,b)=>a.id.localeCompare(b.id));
 if(canonical(actual)!==canonical(m.sources)||canonical(actual.map(x=>x.id))!==canonical([...expectedSources].sort((a,b)=>a.localeCompare(b))))throw Error("Missing or stale source");
 await inspect({bindings:[]},snapshots,trust);
 const expected=new Map();
 for(const s of snapshots){
 const records=new Set();
 for(const r of s.body.records){
 if(records.has(r.id))throw Error("Duplicate record identity");records.add(r.id);
 let eligible=true;
 for(const f of m.filters){const v=own(r.fields,f.field)?r.fields[f.field]:undefined;if(f.op==="eq"?v!==f.value:typeof v!=="number"||v<f.value){eligible=false;break}}
 if(!eligible)continue;
 const values=Object.create(null);
 for(const key of m.fields){if(!own(r.fields,key)||!primitive(r.fields[key])){eligible=false;break}values[key]=r.fields[key]}
 if(eligible)expected.set(canonical([s.body.source,r.id]),{source:s.body.source,revision:s.body.revision,record:r.id,values});
 }}
 const rows=[...expected.values()].sort((a,b)=>String(a.values[m.order]).localeCompare(String(b.values[m.order]))||a.source.localeCompare(b.source)||a.record.localeCompare(b.record));
 if(canonical(rows)!==canonical(scene.rows)||await digest({model:m,rows})!==scene.hash)throw Error("Scene claims differ from signed records");
 return {status:"signed-selection-reproduced",rows,hash:scene.hash};
}
