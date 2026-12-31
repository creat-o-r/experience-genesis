import assert from 'node:assert/strict';
export function synthesize(offer,objective){
 const operation=offer.operations.find(o=>o.effects.includes(objective));
 if(!operation)return null;
 return {target:offer.id,revision:offer.revision,operation:operation.id,inputs:operation.inputs.map(({name,type,min,max,choices})=>({name,type,min,max,choices}))};
}
export function provider(id,initial,operations){
 let state=structuredClone(initial),revision=0;
 return {describe:()=>({id,revision,operations:operations.map(({execute,...o})=>structuredClone(o))}),read:()=>structuredClone(state),
 execute:(model,inputs,allowed)=>{
 if(model.target!==id||model.revision!==revision)throw Error('stale target');
 const op=operations.find(o=>o.id===model.operation);
 if(!op||!allowed.has(op.id))throw Error('denied');
 if(Object.keys(inputs).length!==op.inputs.length)throw Error('invalid inputs');
 for(const f of op.inputs){const v=inputs[f.name];if(f.type==='integer'&&(!Number.isSafeInteger(v)||v<f.min||v>f.max)||f.type==='choice'&&!f.choices.includes(v)||!['integer','choice'].includes(f.type))throw Error('invalid input')}
 state=op.execute(structuredClone(state),inputs);revision++;return structuredClone(state);
 }};
}
const p=provider('garden',{water:0,mode:'dry'},[{id:'irrigate',effects:['hydrate'],inputs:[{name:'litres',type:'integer',min:1,max:5},{name:'mode',type:'choice',choices:['drip','spray']}],execute:(s,i)=>({water:s.water+i.litres,mode:i.mode})}]);
const m=synthesize(p.describe(),'hydrate');
assert.equal(m.operation,'irrigate');
assert.throws(()=>p.execute(m,{litres:2,mode:'drip'},new Set()),/denied/);
assert.throws(()=>p.execute(m,{litres:6,mode:'drip'},new Set(['irrigate'])),/invalid/);
assert.deepEqual(p.execute(m,{litres:2,mode:'drip'},new Set(['irrigate'])),{water:2,mode:'drip'});
assert.throws(()=>p.execute(m,{litres:2,mode:'drip'},new Set(['irrigate'])),/stale/);
console.log('5 extension assertions passed');
