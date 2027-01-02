import {canonical,digest,inspect} from "./signed-experience.js";
export function intentModel(snapshots,objective,quantity,subject,layout="alternatives"){
 return {format:"capability-experience/v1",objective:objective.trim().toLowerCase(),quantity,subject,layout,sources:snapshots.map(s=>({id:s.body.source,revision:s.body.revision})).sort((a,b)=>a.id.localeCompare(b.id))};
}
function validate(m){
 if(m.format!=="capability-experience/v1"||typeof m.objective!=="string"||!Number.isSafeInteger(m.quantity)||m.quantity<1||typeof m.subject!=="string"||!["alternatives","comparison"].includes(m.layout)||!Array.isArray(m.sources)||!m.sources.length)throw Error("Invalid experience model");
}
const groupKey=(effect,unit)=>canonical([effect,unit]);
const sorted=groups=>groups.sort((a,b)=>a.key.localeCompare(b.key)).map(g=>({...g,options:g.options.sort((a,b)=>a.name.localeCompare(b.name)||a.source.localeCompare(b.source))}));
export async function synthesize(m,snapshots){
 validate(m);const groups=new Map();
 for(const s of snapshots){
 const f=s.body.records.find(r=>r.id==="resource")?.fields;
 if(!f||!(m.objective===""||f.effect===m.objective)||f.allowedSubject!==m.subject||!Number.isSafeInteger(f.available)||f.available<m.quantity)continue;
 const k=groupKey(f.effect,f.unit),g=groups.get(k)||{key:k,effect:f.effect,unit:f.unit,options:[]};
 g.options.push({source:s.body.source,revision:s.body.revision,epoch:f.epoch,name:f.name,action:f.action,available:f.available});groups.set(k,g);
 }
 const scene={model:m,groups:sorted([...groups.values()])};
 return {...scene,hash:await digest(scene)};
}
export async function verify(scene,snapshots,trust,expectedIds){
 const m=scene.model;validate(m);
 const sources=snapshots.map(s=>({id:s.body.source,revision:s.body.revision})).sort((a,b)=>a.id.localeCompare(b.id));
 if(canonical(sources)!==canonical(m.sources)||canonical(sources.map(x=>x.id))!==canonical([...expectedIds].sort((a,b)=>a.localeCompare(b))))throw Error("Missing or stale source");
 await inspect({bindings:[]},snapshots,trust);
 const candidates=[];
 for(const s of snapshots){
 const records=s.body.records.filter(r=>r.id==="resource");if(records.length!==1)throw Error("Ambiguous provider resource");
 const f=records[0].fields;
 if(typeof f.effect!=="string"||typeof f.unit!=="string"||typeof f.name!=="string"||typeof f.action!=="string"||!Number.isSafeInteger(f.available)||f.available<0||!Number.isSafeInteger(f.epoch))throw Error("Invalid signed offer");
 if((m.objective&&m.objective!==f.effect)||f.allowedSubject!==m.subject||f.available<m.quantity)continue;
 candidates.push({key:groupKey(f.effect,f.unit),effect:f.effect,unit:f.unit,option:{source:s.body.source,revision:s.body.revision,epoch:f.epoch,name:f.name,action:f.action,available:f.available}});
 }
 const groups=sorted([...new Set(candidates.map(c=>c.key))].map(k=>{const matching=candidates.filter(c=>c.key===k);return {key:k,effect:matching[0].effect,unit:matching[0].unit,options:matching.map(c=>c.option)}}));
 if(canonical(groups)!==canonical(scene.groups)||await digest({model:m,groups})!==scene.hash)throw Error("Experience claims differ from signed offers");
 return {status:"signed-capabilities-reproduced",groups};
}
