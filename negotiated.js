import {source,inspect,compose,digest} from "./signed-experience.js";
import {selectionModel,composeSelection,verifySelection} from "./portable-scene.js";
// Local independent authorities: no shared mutable capacity or signing key.
export async function venue(name,date,seats){
 const signer=await source();let available=seats,revision=1,epoch=0,busy=false;
 const grants=new Map(),used=new Set();let lastReceipt=null;
 const snapshot=()=>signer.issue(revision,[{id:"offer",fields:{name,date,available,operation:"reserve",epoch,lastReceipt}}]);
 const grant=(subject,max)=>{const token=crypto.randomUUID();grants.set(token,{subject,max,epoch});return token};
 async function execute(plan,token,subject){
 if(busy)throw Error("Authority busy");busy=true;
 try{const g=grants.get(token);
 if(!g||g.subject!==subject||g.epoch!==epoch)throw Error("Permission denied");
 if(typeof plan.id!=="string"||!plan.id)throw Error("Missing request identity");
 if(used.has(plan.id))throw Error("Replay");
 if(plan.source!==signer.id||plan.operation!=="reserve"||plan.revision!==revision||plan.epoch!==epoch)throw Error("Stale or invalid plan");
 if(!Number.isSafeInteger(plan.seats)||plan.seats<1||plan.seats>available||plan.seats>g.max)throw Error("Capacity or grant exceeded");
 const receipt={request:plan.id,subject,quantity:plan.seats,before:available,after:available-plan.seats,priorRevision:revision};
 const next=await signer.issue(revision+1,[{id:"offer",fields:{name,date,available:receipt.after,operation:"reserve",epoch,lastReceipt:receipt}}]);
 available=receipt.after;revision++;used.add(plan.id);lastReceipt=receipt;return next;
 }finally{busy=false}
 }
 return {id:signer.id,key:signer.key,snapshot,grant,execute,revoke(){if(busy)throw Error("Authority busy");epoch++;revision++;grants.clear()}};
}
export async function opportunities(snapshots,trust,quantity){
 if(!Number.isSafeInteger(quantity)||quantity<1)throw Error("Choose a positive whole number");
 const evidence=await inspect(compose(snapshots,"all"),snapshots,trust);
 const options=snapshots.flatMap(s=>{const f=s.body.records.find(r=>r.id==="offer")?.fields;if(!f||f.operation!=="reserve"||!Number.isSafeInteger(f.available)||f.available<quantity)return [];
 return [{source:s.body.source,revision:s.body.revision,epoch:f.epoch,name:f.name,date:f.date,available:f.available,seats:quantity,operation:f.operation}]});
 return {options:options.sort((a,b)=>a.date.localeCompare(b.date)),evidence};
}
export async function verifyReceipt(plan,signed,trust,subject){
 await inspect(compose([signed],"all"),[signed],trust);
 const f=signed.body.records.find(r=>r.id==="offer")?.fields,r=f?.lastReceipt;
 if(signed.body.source!==plan.source||signed.body.revision!==plan.revision+1||!r||r.request!==plan.id||r.subject!==subject||r.quantity!==plan.seats||r.priorRevision!==plan.revision||r.before!==plan.available||r.before-r.quantity!==r.after||f.available!==r.after)throw Error("Receipt mismatch");
 return {receipt:r,commitment:await digest(signed.body)};
}
export async function mountReservations(root){
 const a=await venue("Community repair workshop","2027-02-10",4),b=await venue("Tool sharing workshop","2027-02-12",7),providers=[a,b],trust=new Map(providers.map(p=>[p.id,p.key])),subject="local-visitor",grants=new Map(providers.map(p=>[p.id,p.grant(subject,6)]));
 const $=id=>root.querySelector("#"+id);let plans=[],busy=false,layout="cards",portable=null,refreshId=0;
 async function refresh(){const ticket=++refreshId,quantity=Number($("party").value);
 const snapshots=await Promise.all(providers.map(p=>p.snapshot()));
 const result=await opportunities(snapshots,trust,quantity);
 const model=selectionModel(snapshots,{filters:[{field:"operation",op:"eq",value:"reserve"},{field:"available",op:"gte",value:quantity}],fields:["name","date","available","epoch","operation"],order:"date",layout});
 const scene=await composeSelection(model,snapshots);
 await verifySelection(scene,snapshots,trust,providers.map(p=>p.id));
 if(ticket!==refreshId)return;
 portable={scene,snapshots};plans=scene.rows.map(r=>({...r.values,source:r.source,revision:r.revision,seats:quantity}));
 const list=$("options");list.replaceChildren();list.dataset.layout=layout;
 if(layout==="comparison"){const heading=document.createElement("p");heading.textContent="Compare date and available places";list.append(heading)}
 for(const [i,p] of plans.entries()){const card=document.createElement("article");const h=document.createElement("h3");h.textContent=p.name;const desc=document.createElement("p");desc.textContent=p.date+" · "+p.available+" places available";const btn=document.createElement("button");btn.textContent="Reserve "+p.seats+" places";btn.dataset.option=String(i);btn.onclick=()=>reserve(p);card.append(h,desc,btn);list.append(card)}
 if(!plans.length)list.textContent="No single workshop has enough places.";return result;
 }
 async function reserve(option){if(busy)return;busy=true;try{const plan={...option,id:crypto.randomUUID()},provider=providers.find(p=>p.id===plan.source);const signed=await provider.execute(plan,grants.get(plan.source),subject);const proof=await verifyReceipt(plan,signed,trust,subject);$("receipt").textContent="Reservation confirmed · "+proof.receipt.quantity+" places · signed receipt";await refresh()}catch(e){$("receipt").textContent=e.message;await refresh()}finally{busy=false}}
 $("find").onclick=()=>refresh().catch(e=>$("receipt").textContent=e.message);
 $("compare").onclick=()=>{layout=layout==="cards"?"comparison":"cards";$("compare").textContent=layout==="cards"?"Compare workshops":"Explore workshops";void refresh().catch(e=>$("receipt").textContent=e.message)};
 function save(value,name){const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download=name;a.click();URL.revokeObjectURL(url)}
 $("shareScene").onclick=()=>{if(portable)save(portable,"selection-evidence.json")};
 $("shareKeys").onclick=()=>save({sources:[...trust].map(([id,key])=>({id,key}))},"candidate-source-keys.json");

 $("revokeAccess").onclick=()=>{try{providers.forEach(p=>p.revoke());$("receipt").textContent="Reservation permission revoked";void refresh()}catch(e){$("receipt").textContent=e.message}};
 await refresh();
}
