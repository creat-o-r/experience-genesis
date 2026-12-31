import {generateKeyPairSync,sign,verify} from 'node:crypto';
import assert from 'node:assert/strict';
const bytes=x=>Buffer.from(JSON.stringify(x));
export function resource(initial){
 const keys=generateKeyPairSync('ed25519');
 let value=initial,revision=0,epoch=0;
 const used=new Set();
 const snapshot=()=>({value,revision,epoch});
 return {snapshot, revoke:()=>{epoch++}, grant:(subject,max)=>{const body={subject,max,epoch};return {body,signature:sign(null,bytes(body),keys.privateKey).toString('base64')}},
 apply:(request,grant,authenticatedSubject)=>{
 if(!verify(null,bytes(grant.body),keys.publicKey,Buffer.from(grant.signature,'base64')))throw Error('invalid grant');
 if(grant.body.subject!==authenticatedSubject||grant.body.epoch!==epoch)throw Error('authority');
 if(request.revision!==revision||used.has(request.id))throw Error('stale or replay');
 if(request.operation!=='increment'||!Number.isSafeInteger(request.amount)||request.amount<=0||request.amount>grant.body.max||!Number.isSafeInteger(value+request.amount))throw Error('invalid operation');
 used.add(request.id);value+=request.amount;revision++;return snapshot();
 }};
}
export function propose(state,amount,id){return {operation:'increment',revision:state.revision,amount,id}}
const r=resource(0),g=r.grant('participant',2),p=propose(r.snapshot(),2,'one');
assert.throws(()=>r.apply(p,g,'other'),/authority/);
assert.throws(()=>r.apply({...p,amount:3},g,'participant'),/invalid/);
assert.equal(r.apply(p,g,'participant').value,2);
assert.throws(()=>r.apply(p,g,'participant'),/stale/);
r.revoke();assert.throws(()=>r.apply(propose(r.snapshot(),1,'two'),g,'participant'),/authority/);
console.log('5 interaction assertions passed');
