import {keys,read,write,saveAll,reset,subscribe,transact} from './state.js';
import {$,esc,money,openDialog,toast,validPhone,matches,salt,hash} from './ui.js';
import {mountCatalog,findProduct,activeBuyer,activeSeller} from './catalog.js';
import {mountLocalMarket} from './commerce-ui.js?v=studio1';
import {mountBuyerAccount} from './buyer-account.js?v=studio1';
import {mountSeller} from './seller.js';
import {mountModeration} from './moderation.js';

document.addEventListener('market:error',e=>toast(e.detail));
const renderCatalog=mountCatalog();
const commerce=mountLocalMarket();
const seller=mountSeller(commerce.sellerInbox);
const admin=mountModeration();
const buyer=mountBuyerAccount({read,write,salt,hash,matches,validPhone,money,onChange:renderHeader,orders:commerce.orders});
const drawer=$('cartDrawer');
function renderHeader(){
  const s=activeSeller(),b=activeBuyer();
  const label=[s?'Vendeur · '+s.shop:'',b?'Acheteur · '+b.name:''].filter(Boolean).join(' / ');
  const account=$('customerAccountOpen');account.textContent=label||'Mon compte';account.title=label||'Mon compte';
  account.setAttribute('aria-label',label?'Ouvrir le compte de '+label:'Ouvrir Mon compte Maplenou');
  $('sellerPanelLogin').textContent=s?'Mon tableau de bord vendeur':'Déjà vendeur ? Se connecter';
  account.classList.toggle('is-registered',!!label);$('headerLogout').hidden=!label;
}
function menu(open){$('mainNav').classList.toggle('open',open);$('menuToggle').setAttribute('aria-expanded',String(open));}
$('menuToggle').onclick=()=>menu(!$('mainNav').classList.contains('open'));
$('mainNav').onclick=e=>{if(e.target.closest('a'))menu(false);};
$('accountHubFooter').onclick=$('customerAccountOpen').onclick=()=>{menu(false);openDialog('accountHubDialog');};
$('accountBuyerOpen').onclick=()=>{$('accountHubDialog').close();buyer.render();openDialog('customerAccountDialog');};
$('accountSellerOpen').onclick=()=>{$('accountHubDialog').close();seller.access();};
function signOut(){
  if(!saveAll([[keys.sellerSession,null],[keys.buyerSession,null]]))return;
  document.querySelectorAll('dialog[open]').forEach(d=>d.close());renderHeader();toast('Vous êtes déconnecté.');
}
$('headerLogout').onclick=signOut;
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-session-end'))return signOut();
  if(b.dataset.close||b.dataset.legalClose||b.hasAttribute('data-customer-close')||b.hasAttribute('data-account-close')||b.hasAttribute('data-account-guest')||b.hasAttribute('data-policy-close')){
    b.closest('dialog')?.close();return;
  }
  if(b.dataset.legalOpen||b.dataset.policyOpen)openDialog((b.dataset.legalOpen||b.dataset.policyOpen)+'Dialog');
  if(b.dataset.report){const p=findProduct(b.dataset.report);if(!p)return;const f=$('reportForm');f.reset();f.elements.productId.value=p.id;openDialog('reportDialog');}
});
$('reportForm').onsubmit=e=>{e.preventDefault();const f=e.currentTarget,d=Object.fromEntries(new FormData(f));
  transact(()=>{const p=findProduct(d.productId);if(!p)return;const r={id:crypto.randomUUID(),productId:p.id,productName:p.name,reason:d.reason,details:d.details,status:'new',createdAt:new Date().toISOString()};
  if(write(keys.reports,[r,...read(keys.reports)])){$('reportDialog').close();toast('Signalement transmis à la modération locale.');}});};
$('cartOpen').onclick=()=>openDialog('cartDrawer');$('cartClose').onclick=()=>drawer.close();
$('checkoutForm').onsubmit=e=>{e.preventDefault();commerce.submitOrder(e.currentTarget);};
$('checkoutDialog').addEventListener('close',()=>{const f=$('checkoutForm');if(f.hidden)f.reset();f.hidden=false;$('orderSuccess').replaceChildren();$('orderSuccess').hidden=true;});
$('maplenouReset').onclick=()=>{if(confirm('Effacer les données de démonstration Maplenou de ce navigateur et retrouver le catalogue initial ?')&&reset())location.reload();};
document.querySelectorAll('dialog').forEach(d=>{
  const title=d.querySelector('h2');if(title&&!d.hasAttribute('aria-labelledby')){title.id||=d.id+'Heading';d.setAttribute('aria-labelledby',title.id);}
});
function syncSessionControls(){
  const signed=!!(activeBuyer()||activeSeller());
  document.querySelectorAll('dialog .modal-head, dialog .drawer-head').forEach(head=>{
    let out=head.querySelector('[data-session-end]');
    if(!out&&signed){out=document.createElement('button');out.type='button';out.className='dialog-logout';out.dataset.sessionEnd='';out.textContent='Se déconnecter';head.insertBefore(out,head.querySelector('.close'));}
    if(out)out.hidden=!signed;
  });
}
function refresh(changes=new Set(['*'])){
  const all=changes.has('*'), has=(...names)=>all||names.some(n=>changes.has(n));
  if(has(keys.listings,keys.sellers,keys.hidden,keys.favorites)||($('sortSelect').value==='trending'&&[...changes].some(k=>k.startsWith('maplenou-views')||k.startsWith('maplenou-adds'))))renderCatalog();
  if(has(keys.buyerSession,keys.sellerSession,keys.buyers,keys.sellers)){renderHeader();syncSessionControls();}
  commerce.refresh(changes);
  const sellerData=has(keys.sellerSession,keys.sellers,keys.listings,keys.orders)||[...changes].some(k=>/^maplenou-(thread|views|adds)-/.test(k));
  if($('sellerWorkspaceDialog').open&&sellerData)seller.render();
  if($('adminDialog').open&&has(keys.listings,keys.sellers,keys.reports))admin();
  if(has(keys.orders,keys.buyers,keys.buyerSession))buyer.refresh();
}
subscribe(refresh);refresh();
