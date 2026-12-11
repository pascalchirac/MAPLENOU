import {keys,read,write,saveAll,reset,subscribe,transact} from './state.js';
import {$,openDialog,toast} from './ui.js';
import {mountCatalog,findProduct,activeBuyer,activeSeller} from './catalog.js';
import {mountLocalMarket} from './commerce-ui.js?v=espaces1';
import {mountBuyerDashboard} from './buyer-account.js?v=espaces1';
import {mountAccess} from './account-access.js';
import {mountWorkspace} from './workspace.js';
import {mountSeller} from './seller.js?v=espaces1';
import {mountModeration} from './moderation.js';

document.addEventListener('market:error',e=>toast(e.detail));
const renderCatalog=mountCatalog();
// Sur mobile, le champ déplié doit libérer les actions de compte après utilisation.
const searchForm=$('searchForm');
function closeSearch(){
  if(matchMedia('(max-width:760px)').matches)searchForm.classList.remove('active');
}
searchForm.addEventListener('focusout',e=>{if(!searchForm.contains(e.relatedTarget))closeSearch();});
searchForm.addEventListener('keydown',e=>{if(e.key==='Escape'){$('searchInput').blur();closeSearch();}});
searchForm.addEventListener('submit',()=>{
  if(document.activeElement!==$('searchInput')||$('searchInput').value.trim())closeSearch();
});
document.addEventListener('pointerdown',e=>{if(!searchForm.contains(e.target))closeSearch();});
const commerce=mountLocalMarket();
const seller=mountSeller(commerce.sellerInbox);
const admin=mountModeration();
const access=mountAccess(role=>workspace.enter(role));
const workspace=mountWorkspace({buyer:mountBuyerDashboard(),seller,login:access.open});
const drawer=$('cartDrawer');
function renderHeader(){
  closeSearch();
  const s=activeSeller(),b=activeBuyer();
  const label=s?s.shop:b?.name;
  const account=$('customerAccountOpen');
  const identity=label?(s?'Vendeur':'Acheteur')+' · '+label:'';
  account.replaceChildren();const main=document.createElement('strong');main.textContent=label?'Tableau de bord':'Mon compte';account.append(main);
  if(label){const who=document.createElement('small');who.textContent=identity;account.append(who);}
  account.title=identity||'Se connecter ou créer un compte';account.setAttribute('aria-label',label?'Tableau de bord · '+identity:'Mon compte : se connecter ou créer un compte');
  $('sellerPanelLogin').textContent=s?'Mon tableau de bord vendeur':'Déjà vendeur ? Se connecter';
  account.classList.toggle('is-registered',!!label);$('headerLogout').hidden=!label;
}
function menu(open){$('mainNav').classList.toggle('open',open);$('menuToggle').setAttribute('aria-expanded',String(open));}
$('menuToggle').onclick=()=>menu(!$('mainNav').classList.contains('open'));
$('mainNav').onclick=e=>{if(e.target.closest('a'))menu(false);};
function openAccount(){menu(false);if(activeSeller())workspace.enter('seller');else if(activeBuyer())workspace.enter('buyer');else access.open();}
$('accountHubFooter').onclick=$('customerAccountOpen').onclick=openAccount;
$('sellerOpen').onclick=()=>activeSeller()?workspace.enter('seller'):access.open('signup','seller');
$('sellerPanelLogin').onclick=()=>activeSeller()?workspace.enter('seller'):access.open('login','seller');
function signOut(){
  if(!saveAll([[keys.sellerSession,null],[keys.buyerSession,null]]))return;
  document.querySelectorAll('dialog[open]').forEach(d=>d.close());if(location.hash.startsWith('#compte/'))workspace.home();renderHeader();toast('Vous êtes déconnecté.');
}
$('headerLogout').onclick=signOut;
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-account-guest')){b.closest('dialog')?.close();workspace.home();return;}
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
  workspace.refresh(changes);
  if($('adminDialog').open&&has(keys.listings,keys.sellers,keys.reports))admin();

}
// Older versions allowed a buyer and a seller to be signed in simultaneously.
if(activeBuyer()&&activeSeller()){
  const requested=location.hash.startsWith('#compte/vendeur');write(requested?keys.buyerSession:keys.sellerSession,null);
}
subscribe(refresh);refresh();workspace.render();
