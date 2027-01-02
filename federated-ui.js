import {source} from "./signed-experience.js";
import {intentModel,synthesize,verify} from "./capability-scene.js";
import {checkReceipt,checkOffer} from "./authority.js";
const $=id=>document.getElementById(id);
function spawn(){
 const worker=new Worker(new URL("./provider-worker.js",import.meta.url),{type:"module"}),pending=new Map();
 worker.onmessage=({data})=>{const p=pending.get(data.id);if(!p)return;pending.delete(data.id);data.error?p.reject(Error(data.error)):p.resolve(data.result)};
 worker.onerror=()=>{for(const p of pending.values())p.reject(Error("Provider execution failed"));pending.clear()};
 return {worker,call(method,...args){return new Promise((resolve,reject)=>{const id=crypto.randomUUID();pending.set(id,{resolve,reject});worker.postMessage({id,method,args});setTimeout(()=>{if(pending.delete(id))reject(Error("Provider response timed out"))},10000)})}};
}
async function main(){
 const person=await source(),providers=new Map(),trust=new Map();let layout="alternatives",ticket=0,busy=false,current;
 async function add(offer){const clean=checkOffer(offer),remote=spawn();try{const p=await remote.call("init",clean,{id:person.id,key:person.key});providers.set(p.id,{...remote,id:p.id});trust.set(p.id,p.key);return p.id}catch(e){remote.worker.terminate();throw e}}
 await add({name:"Community repair workshop",effect:"join",unit:"places",action:"Reserve",available:4});
 await add({name:"Tool sharing workshop",effect:"join",unit:"places",action:"Reserve",available:7});
 await add({name:"Neighbourhood tool library",effect:"borrow",unit:"tools",action:"Borrow",available:3});
 function message(s){$("status").textContent=s}
 async function refresh(){
 const generation=++ticket;
 const snapshots=await Promise.all([...providers.values()].map(p=>p.call("snapshot")));
 const m=intentModel(snapshots,$("objective").value,Number($("quantity").value),person.id,layout);
 const scene=await synthesize(m,snapshots);await verify(scene,snapshots,trust,[...providers.keys()]);
 if(generation!==ticket)return;
 current={scene,snapshots};
 const root=$("experience");root.replaceChildren();root.dataset.layout=layout;
 for(const g of scene.groups){
 const article=document.createElement("article");article.dataset.group=g.effect;
 const h=document.createElement("h2");h.textContent=g.effect[0].toUpperCase()+g.effect.slice(1)+" "+m.quantity+" "+g.unit;article.append(h);
 const select=document.createElement("select");select.setAttribute("aria-label","Choose provider for "+g.effect);select.dataset.target=g.effect;
 for(const o of g.options){const option=document.createElement("option");option.value=o.source;option.textContent=o.name+" · "+o.available+" available";select.append(option)}
 const detail=document.createElement("p");const button=document.createElement("button");button.dataset.execute=g.effect;
 const update=()=>{const o=g.options.find(o=>o.source===select.value);detail.textContent=o.name+" has "+o.available+" "+g.unit+" available.";button.textContent=o.action+" "+m.quantity+" "+g.unit};select.onchange=update;update();
 if(layout==="comparison"){const list=document.createElement("ul");for(const o of g.options){const li=document.createElement("li");li.textContent=o.name+" — "+o.available+" "+g.unit;list.append(li)}article.append(list)}
 article.append(select,detail,button);
 button.onclick=async()=>{if(busy)return;busy=true;try{const o=g.options.find(o=>o.source===select.value),plan={id:crypto.randomUUID(),subject:person.id,source:o.source,revision:o.revision,epoch:o.epoch,before:o.available,quantity:m.quantity,effect:g.effect,unit:g.unit};const req=await person.issue(1,[{id:"request",fields:plan}]);const signed=await providers.get(o.source).call("act",req);const receipt=await checkReceipt(plan,signed,trust);message(o.action+" confirmed · "+receipt.quantity+" "+receipt.unit+" · signed receipt");await refresh()}catch(e){message(String(e.message??e));await refresh().catch(e=>message(e.message))}finally{busy=false}};
 root.append(article);
 }
 if(!scene.groups.length)root.textContent="No authorised provider can fulfil that objective at this quantity.";
 $("proof").textContent="Signed offers reproduced · "+providers.size+" independent local provider workers · "+scene.hash.slice(0,12);
 }
 const run=()=>refresh().catch(e=>{current=null;$("experience").replaceChildren();$("proof").textContent="Not verified";message(e.message)});
 $("find").onclick=run;$("compare").onclick=()=>{layout=layout==="alternatives"?"comparison":"alternatives";void run()};
 $("add").onclick=async()=>{if(busy)return;busy=true;try{await add(JSON.parse($("manifest").value));message("New local provider admitted");await run()}catch(e){message(e.message)}finally{busy=false}};
 $("revoke").onclick=async()=>{if(busy)return;busy=true;try{await Promise.all([...providers.values()].map(p=>p.call("revoke")));message("Permissions revoked");await run()}catch(e){message(e.message)}finally{busy=false}};
 $("export").onclick=()=>{if(!current)return;const url=URL.createObjectURL(new Blob([JSON.stringify(current,null,2)],{type:"application/json"})),a=document.createElement("a");a.href=url;a.download="capability-evidence.json";a.click();URL.revokeObjectURL(url)};
 $("manifest").value=JSON.stringify({name:"Community food exchange",effect:"collect",unit:"boxes",action:"Claim",available:9},null,2);
 await refresh();
}
main().catch(e=>$("status").textContent=String(e));
