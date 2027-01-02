import {readFile} from "node:fs/promises";
import {verifySelection} from "./portable-scene.js";
const [bundlePath,trustPath]=process.argv.slice(2);
if(!bundlePath||!trustPath){console.error("Usage: node inspect-scene.mjs evidence.json trusted-sources.json");process.exit(2)}
try{
 const bundle=JSON.parse(await readFile(bundlePath,"utf8"));
 const policy=JSON.parse(await readFile(trustPath,"utf8"));
 if(!Array.isArray(policy.sources)||!policy.sources.length)throw Error("Separate source policy required");
 const keys=new Map(policy.sources.map(s=>[s.id,s.key]));
 const checked=await verifySelection(bundle.scene,bundle.snapshots,keys,policy.sources.map(s=>s.id));
 console.log(JSON.stringify({status:checked.status,hash:checked.hash,rowCount:checked.rows.length,scope:"Historical supplied snapshots only; no freshness or external identity claim"},null,2));
}catch(e){console.error(e.message);process.exitCode=1}
