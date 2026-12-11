// Point unique d'accès au stockage. Les vues relisent le même instantané après une mutation.
export const keys = {
  sellers:'maplenou-sellers-v2', listings:'maplenou-listings-v2', reports:'maplenou-reports-v2',
  sellerSession:'maplenou-current-seller-v2', buyers:'maplenou-buyers-v2', buyerSession:'maplenou-customer-session-v2',
  cart:'maplenou-cart', favorites:'maplenou-favorites', orders:'maplenou-orders', hidden:'maplenou-hidden-samples'
};
const cache=new Map(), observers=new Set(), changed=new Set();
let scheduled=false;
function notify(key) {
  changed.add(key);
  if(scheduled)return;
  scheduled=true;
  queueMicrotask(()=>{
    scheduled=false;
    const batch=new Set(changed);changed.clear();
    for(const observer of observers)observer(batch);
  });
}
function storageError() {
  document.dispatchEvent(new CustomEvent('market:error',{detail:'Le stockage du navigateur est indisponible ou plein. La modification n’a pas été enregistrée.'}));
}
export function read(key,fallback=[]) {
  if(!cache.has(key)){
    try{const raw=localStorage.getItem(key);cache.set(key,raw===null?null:JSON.parse(raw));}
    catch{storageError();return structuredClone(fallback);}
  }
  const value=cache.get(key);
  const valid=value!=null && (fallback==null || (Array.isArray(fallback)?Array.isArray(value):typeof value===typeof fallback&&!Array.isArray(value)));
  return structuredClone(valid?value:fallback);
}
export function saveAll(entries) {
  const previous=[];
  try {
    for(const [key,value] of entries){
      const raw=localStorage.getItem(key);
      if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,JSON.stringify(value));
      previous.push([key,raw]);
    }
  } catch {
    for(const [key,raw] of previous.reverse()){
      try{if(raw===null)localStorage.removeItem(key);else localStorage.setItem(key,raw);}catch{}
      cache.delete(key);notify(key);
    }
    storageError();return false;
  }
  for(const [key,value] of entries){cache.set(key,structuredClone(value));notify(key);}
  return true;
}
export const write=(key,value)=>saveAll([[key,value]]);
export function storageKeys(prefix='maplenou-'){
  try{return Object.keys(localStorage).filter(k=>k.startsWith(prefix));}catch{storageError();return [];}
}
export function reset(){return saveAll(storageKeys().map(k=>[k,null]));}
export function subscribe(callback){observers.add(callback);return ()=>observers.delete(callback);}
window.addEventListener('storage',e=>{
  if(e.storageArea!==localStorage)return;
  if(e.key===null){cache.clear();notify('*');}
  else if(e.key.startsWith('maplenou-')){cache.delete(e.key);notify(e.key);}
});
export function transact(work){
  // Serialize actions such as checkout and publication between tabs sharing this origin.
  const latest=()=>{cache.clear();return work();};
  return navigator.locks?navigator.locks.request('maplenou-write',latest):Promise.resolve().then(latest);
}
