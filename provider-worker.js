import {authority} from "./authority.js";
let provider;
self.onmessage=async({data:{id,method,args}})=>{
 try{
 let result;
 if(method==="init"){if(provider)throw Error("Already initialised");provider=await authority(...args);result={id:provider.id,key:provider.key}}
 else{if(!provider||!["snapshot","act","revoke"].includes(method))throw Error("Unsupported request");result=await provider[method](...args)}
 self.postMessage({id,result});
 }catch(e){self.postMessage({id,error:String(e.message??e)})}
};
