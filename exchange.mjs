import {source,propose,evaluate} from './proof.mjs';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
export function exportEvidence(){const s=source();const snapshots=[s.issue(1,[{id:'example',fields:{title:'Portable experience'}}])];return {format:'genesis-evidence/v1',model:propose(snapshots,'title'),snapshots,keys:[[s.id,s.key]]}}
export function inspect(bundle,trustedKeys){if(bundle.format!=='genesis-evidence/v1')throw Error('unsupported format');return evaluate(bundle.model,bundle.snapshots,new Map(trustedKeys))}
const [command,path,trustPath]=process.argv.slice(2);
if(command==='export'){const b=exportEvidence();writeFileSync(path,JSON.stringify(b,null,2));console.log('Exported; establish key trust independently before import')}
else if(command==='inspect'){const b=JSON.parse(readFileSync(path,'utf8'));console.log(JSON.stringify(inspect(b,JSON.parse(readFileSync(trustPath,'utf8'))),null,2))}
else {const b=JSON.parse(JSON.stringify(exportEvidence()));assert.equal(inspect(b,b.keys)[0].value,'Portable experience');assert.throws(()=>inspect(b,[]),/untrusted/);console.log('Portable evidence round trip passed; fixture trust only')}
