import {$,statusLabel} from './ui.js';
import {keys} from './state.js';
import {activeBuyer, activeSeller} from './catalog.js';

const routes={
  buyer:{slug:'acheteur',label:'Espace acheteur',pages:{apercu:'Vue d’ensemble',tickets:'Mes tickets',messages:'Mes discussions',profil:'Mon profil'}},
  seller:{slug:'vendeur',label:'Espace vendeur',pages:{apercu:'Vue d’ensemble',articles:'Mes articles',messages:'Messages et commandes',boutique:'Ma boutique'}}
};
function route(){
  const [prefix,slug,page='apercu']=location.hash.slice(1).split('/');
  const role=Object.keys(routes).find(r=>routes[r].slug===slug);
  if(prefix!=='compte'||!role)return null;
  return {role,section:Object.hasOwn(routes[role].pages,page)?page:'apercu'};
}
function link(role,page='apercu'){return '#compte/'+routes[role].slug+'/'+page;}
export function mountWorkspace({buyer,seller,login}){
  const market=$('marketHome'), space=$('memberPage'),nav=$('spaceNav');
  let viewed=null;
  function render({focus=false}={}){
    const target=route(),old=viewed;
    const account=target&&(target.role==='seller'?activeSeller():activeBuyer());
    if(!target||!account){
      space.hidden=true;market.hidden=false;viewed=null;
      document.title='Maplenou — Acheter local, simplement';
      $('sellerWorkspaceBody').replaceChildren();$('buyerWorkspace').replaceChildren();
      if(target){if(!$('accountHubDialog').open)login('login',target.role);}
      else if(old&&focus)requestAnimationFrame(()=>document.getElementById(location.hash.slice(1))?.scrollIntoView());
      return;
    }
    const {role,section}=target,config=routes[role];viewed={...target,id:account.id};
    market.hidden=true;space.hidden=false;
    $('spaceRole').textContent=config.label+(account.demo?' · Démonstration':'');
    $('spaceName').textContent=role==='seller'?account.shop:account.name;
    $('spaceSummary').textContent=role==='seller'?[account.locality,'Compte '+statusLabel(account.status).toLocaleLowerCase('fr')].filter(Boolean).join(' · '):'Tableau de bord acheteur';
    const cta=$('spaceAction');cta.hidden=role==='seller'&&section==='articles';cta.textContent=role==='seller'?'Gérer mes articles':'Explorer le marché';cta.onclick=()=>{location.hash=role==='seller'?link('seller','articles'):'#marche';};
    if(!old||old.role!==role){
      nav.replaceChildren(...Object.entries(config.pages).map(([slug,label])=>{const a=document.createElement('a');a.href=link(role,slug);a.textContent=label;a.dataset.page=slug;return a;}));
      const switchAccount=document.createElement('button');switchAccount.type='button';switchAccount.id='switchAccount';switchAccount.textContent='Changer de compte';
      switchAccount.onclick=()=>login('login',role==='buyer'?'seller':'buyer');nav.append(switchAccount);
    }
    nav.querySelectorAll('a').forEach(a=>{if(a.dataset.page===section)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
    $('spaceHeading').textContent=config.pages[section];document.title=config.pages[section]+' · '+config.label+' | Maplenou';
    $('buyerWorkspace').hidden=role!=='buyer';$('sellerWorkspaceBody').hidden=role!=='seller';
    if(role==='buyer'){$('sellerWorkspaceBody').replaceChildren();buyer(section,account);}
    else{$('buyerWorkspace').replaceChildren();seller(section,account);}
    if(focus){
      const entering=!old||old.role!==role||old.id!==account.id;
      (entering?$('spaceName'):$('spaceHeading')).focus({preventScroll:true});
      if(entering)window.scrollTo(0,0);else if(matchMedia('(max-width:760px)').matches)nav.scrollIntoView({block:'start'});else $('spaceHeading').scrollIntoView({block:'nearest'});
    }
  }
  function enter(role){
    const target=route();
    if(target?.role===role){render({focus:true});window.scrollTo(0,0);}
    else location.hash=link(role);
  }
  function home(){location.hash='marche';}
  function refresh(batch){
    const target=route();if(!target)return;
    const has=(...names)=>batch.has('*')||names.some(k=>batch.has(k));
    if(has(keys.buyerSession,keys.sellerSession)){
      if(viewed&&!(activeBuyer()||activeSeller())){home();return;}
      if(viewed&&viewed.role===target.role&&!(viewed.role==='buyer'?activeBuyer():activeSeller())){home();return;}
      render();return;
    }
    if(!viewed)return;
    if(has(keys.buyers)&&viewed.role==='buyer'||has(keys.sellers)&&viewed.role==='seller'){render();return;}
    const counters=[...batch].some(k=>k.startsWith('maplenou-views')||k.startsWith('maplenou-adds'));
    const messages=[...batch].some(k=>k.startsWith('maplenou-thread-'));
    if(viewed.role==='buyer'&&viewed.section!=='profil'&&(has(keys.orders)||messages))render();
    if(viewed.role==='seller'&&(has(keys.listings,keys.orders)||messages||counters))render();
  }
  window.addEventListener('hashchange',()=>render({focus:true}));
  $('accountHubDialog').addEventListener('close',()=>{
    const target=route();if(!target)return;const user=target.role==='seller'?activeSeller():activeBuyer();if(!user)home();
  });
  return {enter,render,refresh,home};
}

