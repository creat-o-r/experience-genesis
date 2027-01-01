const enc=new TextEncoder();
export const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==="object"&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const bytes=x=>enc.encode(canonical(x));
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,"0")).join("");
export const digest=async x=>hex(await crypto.subtle.digest("SHA-256",bytes(x)));
export async function source(){
 const keys=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},true,["sign","verify"]);
 const key=await crypto.subtle.exportKey("jwk",keys.publicKey),id=await digest(key);
 return {id,key,async issue(revision,records){const body={source:id,revision,records};return {body,signature:Array.from(new Uint8Array(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},keys.privateKey,bytes(body))))}}};
}
export function compose(snapshots,objective){
 const words=objective.toLowerCase().split(/\W+/).filter(w=>w&&!["show","compare","all","the"].includes(w));
 return {objective,bindings:snapshots.flatMap(s=>s.body.records.flatMap(r=>Object.keys(r.fields).filter(f=>!words.length||words.some(w=>f.toLowerCase().includes(w))).map(field=>({source:s.body.source,revision:s.body.revision,record:r.id,field}))))};
}
export async function inspect(model,snapshots,trust){
 const seen=new Set(),verified=new Map();
 for(const s of snapshots){
 const id=s.body.source,key=trust.get(id);
 if(seen.has(id)||!key||await digest(key)!==id)throw Error("Untrusted or duplicate source");
 seen.add(id);
 const publicKey=await crypto.subtle.importKey("jwk",key,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
 if(!await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},publicKey,new Uint8Array(s.signature),bytes(s.body)))throw Error("Invalid signature");
 verified.set(id,s.body);
 }
 const evidence=model.bindings.map(b=>{const s=verified.get(b.source);if(!s||s.revision!==b.revision)throw Error("Stale or missing source");const r=s.records.find(r=>r.id===b.record);if(!r||!Object.hasOwn(r.fields,b.field))throw Error("Missing field");return {binding:b,value:r.fields[b.field]}});
 return {status:"signature-and-binding-checked",modelHash:await digest(model),evidence};
}
