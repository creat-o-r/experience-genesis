import {generateKeyPairSync,sign,verify,createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const hash=x=>createHash('sha256').update(canonical(x)).digest('hex');
export function source(){const {privateKey,publicKey}=generateKeyPairSync('ed25519');const key=publicKey.export({type:'spki',format:'pem'});return {id:hash(key),key,issue:(revision,records)=>{const body={source:hash(key),revision,records};return {body,signature:sign(null,Buffer.from(canonical(body)),privateKey).toString('base64')}}}}
export function evaluate(model,snapshots,trust){return model.bindings.map(b=>{const s=snapshots.find(x=>x.body.source===b.source),key=trust.get(b.source);if(!s||!key||hash(key)!==b.source||!verify(null,Buffer.from(canonical(s.body)),key,Buffer.from(s.signature,'base64')))throw Error('untrusted snapshot');if(s.body.revision!==b.revision)throw Error('stale binding');const r=s.body.records.find(x=>x.id===b.record);if(!r||!Object.hasOwn(r.fields,b.field))throw Error('missing field');return {binding:b,value:r.fields[b.field],commitment:hash(s.body)}})}
export function propose(snapshots,objective){return {objective,bindings:snapshots.flatMap(s=>s.body.records.flatMap(r=>Object.keys(r.fields).filter(f=>objective==='all'||f===objective).map(field=>({source:s.body.source,revision:s.body.revision,record:r.id,field}))))}}
const a=source(),b=source(),trust=new Map([[a.id,a.key],[b.id,b.key]]);
const snapshots=[a.issue(1,[{id:'a',fields:{temperature:21}}]),b.issue(1,[{id:'b',fields:{temperature:19,humidity:70}}])];
const model=propose(snapshots,'temperature');assert.equal(evaluate(model,snapshots,trust).length,2);
assert.throws(()=>evaluate(model,[a.issue(2,[]),snapshots[1]],trust),/stale/);
assert.throws(()=>evaluate(model,snapshots,new Map()),/untrusted/);
const altered=structuredClone(snapshots);altered[0].body.records[0].fields.temperature=99;assert.throws(()=>evaluate(model,altered,trust),/untrusted/);
console.log(JSON.stringify({model,evidence:evaluate(model,snapshots,trust)},null,2));
