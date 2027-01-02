import {source,inspect,digest} from "./signed-experience.js";
export function checkOffer(o){
 if(!o||!["name","effect","unit","action"].every(k=>typeof o[k]==="string"&&o[k].trim()&&o[k].length<=120)||!Number.isSafeInteger(o.available)||o.available<0||o.available>1000000)throw Error("Invalid provider description");
 return {name:o.name,effect:o.effect.trim().toLowerCase(),unit:o.unit.trim().toLowerCase(),action:o.action,available:o.available};
}
export async function authority(offer,subject){
 const description=checkOffer(offer),signer=await source();
 if(!subject?.id||!subject.key||await digest(subject.key)!==subject.id)throw Error("Invalid participant identity");
 let available=description.available,revision=1,epoch=0,allowed=true,busy=false,lastReceipt=null;
 const requests=new Set();
 const issue=(rev,remaining,receipt)=>signer.issue(rev,[{id:"resource",fields:{...description,available:remaining,epoch,allowedSubject:allowed?subject.id:null,lastReceipt:receipt}}]);
 const snapshot=()=>issue(revision,available,lastReceipt);
 async function act(request){
 if(busy)throw Error("Provider busy");busy=true;
 try{
 if(!allowed)throw Error("Permission revoked");
 await inspect({bindings:[]},[request],new Map([[subject.id,subject.key]]));
 const p=request.body.records.find(r=>r.id==="request")?.fields;
 if(!p||typeof p.id!=="string"||!p.id||p.subject!==subject.id||p.source!==signer.id||p.effect!==description.effect||p.unit!==description.unit)throw Error("Invalid request");
 if(requests.has(p.id))throw Error("Replay");
 if(p.revision!==revision||p.epoch!==epoch||p.before!==available)throw Error("Stale request");
 if(!Number.isSafeInteger(p.quantity)||p.quantity<1||p.quantity>available)throw Error("Insufficient capacity");
 const receipt={id:p.id,subject:subject.id,source:signer.id,quantity:p.quantity,before:available,after:available-p.quantity,priorRevision:revision,epoch,effect:description.effect,unit:description.unit};
 const signed=await issue(revision+1,receipt.after,receipt);
 available=receipt.after;lastReceipt=receipt;revision++;requests.add(p.id);return signed;
 }finally{busy=false}
 }
 return {id:signer.id,key:signer.key,snapshot,act,revoke(){if(busy)throw Error("Provider busy");allowed=false;epoch++;revision++}};
}
export async function checkReceipt(p,signed,trust){
 await inspect({bindings:[]},[signed],trust);
 const f=signed.body.records.find(r=>r.id==="resource")?.fields,r=f?.lastReceipt;
 if(!r||signed.body.source!==p.source||signed.body.revision!==p.revision+1||r.id!==p.id||r.subject!==p.subject||r.source!==p.source||r.quantity!==p.quantity||r.before!==p.before||r.after!==p.before-p.quantity||r.after<0||r.priorRevision!==p.revision||r.epoch!==p.epoch||r.effect!==p.effect||r.unit!==p.unit||f.available!==r.after)throw Error("Receipt mismatch");
 return r;
}
