import {keys,read,write,transact,storageKeys} from './state.js';
import {$,esc,money,date,matches,validPhone,toast} from './ui.js';
import {activeBuyer} from './catalog.js';

function tile(label,value,href) {
  return `<a class="space-stat" href="${esc(href)}"><strong>${esc(value)}</strong><span>${esc(label)}</span></a>`;
}
function ticket(order){
  const title=order.shopName||'Commande de démonstration';
  return `<article class="account-row"><div><strong>${esc(title)}</strong><p>${esc(date(order.createdAt))} · ${esc(money(order.total))}</p><small>${esc(order.reference)}</small></div>${order.threadId?`<button class="mini-action secondary" data-ticket="${esc(order.reference)}">Voir le ticket</button>`:''}</article>`;
}
function empty(message,action=''){return `<div class="space-empty"><p>${esc(message)}</p>${action}</div>`;}
const marketLink='<a href="#marche" class="shop-link">Explorer le marché →</a>';
function inputs(b){
  return `<form id="buyerProfileForm" class="member-form"><label>Nom complet<input name="name" required maxlength="80" autocomplete="name" value="${esc(b.name)}"></label>
    <div class="input-pair"><label>E-mail<input type="email" name="email" maxlength="160" autocomplete="email" value="${esc(b.email)}" ${b.demo?'readonly':''}></label><label>Téléphone<input type="tel" name="phone" maxlength="22" autocomplete="tel" value="${esc(b.phone)}" ${b.demo?'readonly':''}></label></div>
    <fieldset class="preference-box"><legend>Préférences e-mail de démonstration</legend><label><input type="checkbox" name="promotions" ${b.promotions?'checked':''}> Offres et promotions</label><label><input type="checkbox" name="newProducts" ${b.newProducts?'checked':''}> Nouveaux articles</label><label><input type="checkbox" name="consent" ${b.promotions||b.newProducts?'checked':''}> J’accepte l’utilisation de mon e-mail pour ces préférences.</label></fieldset>
    <p class="input-help" role="status" id="profileFeedback"></p><button class="btn" type="submit">Enregistrer mon profil</button></form>`;
}
export function mountBuyerDashboard(){
  const root=$('buyerWorkspace');
  root.onsubmit=e=>{
    e.preventDefault();
    const form=e.target;if(form.id!=='buyerProfileForm')return;
    const id=activeBuyer()?.id,d=Object.fromEntries(new FormData(form));
    const email=d.email.trim().toLowerCase(),phone=d.phone.trim(),name=d.name.trim();
    const say=msg=>{$('profileFeedback').textContent=msg;};
    if(!name||(!email&&!phone)||(phone&&!validPhone(phone)))return say('Indiquez votre nom et un e-mail ou téléphone valide.');
    if((d.promotions||d.newProducts)&&(!email||!d.consent))return say('Indiquez votre e-mail et confirmez votre consentement.');
    transact(()=>{
      const rows=read(keys.buyers),account=rows.find(b=>b.id===id);if(!account||activeBuyer()?.id!==id)return;
      if(rows.some(b=>b.id!==id&&((email&&matches(b,email))||(phone&&matches(b,phone)))))return say('Cet identifiant appartient déjà à un autre compte acheteur.');
      Object.assign(account,{name,email,phone,promotions:!!d.promotions,newProducts:!!d.newProducts});
      if(write(keys.buyers,rows))toast('Votre profil a été enregistré.');
    });
  };
  return function render(section,b){
    if(section==='profil'){root.innerHTML=inputs(b);return;}
    const legacy=b.legacyEmail?read('maplenou-customer-orders-v1').filter(o=>o.customerEmail===b.legacyEmail):[];
    const orders=read(keys.orders).filter(o=>o.buyerId===b.id).concat(legacy).sort((a,c)=>String(c.createdAt).localeCompare(String(a.createdAt)));
    const chats=storageKeys('maplenou-thread-v1-').map(k=>read(k,null)).filter(t=>t?.buyerId===b.id).sort((a,c)=>String(c.updatedAt).localeCompare(String(a.updatedAt)));
    const noOrders=empty('Vos prochains tickets apparaîtront ici après une commande avec ce compte.',marketLink);
    if(section==='tickets'){root.innerHTML=orders.map(ticket).join('')||noOrders;return;}
    if(section==='messages'){
      root.innerHTML=chats.map(t=>`<article class="account-row"><div><strong>${esc(t.shopName)}</strong><p>${esc(t.messages.at(-1)?.text||'Aucun message envoyé.')}</p></div><button class="mini-action secondary" data-thread="${esc(t.id)}">Ouvrir la discussion</button></article>`).join('')||empty('Ouvrez une boutique et choisissez « Discuter avec la boutique » pour commencer un échange.',marketLink);return;
    }
    root.innerHTML=`<div class="space-stats">${tile('Tickets de commande',orders.length,'#compte/acheteur/tickets')}${tile('Discussions',chats.length,'#compte/acheteur/messages')}${tile('Total indicatif des commandes',money(orders.reduce((n,o)=>n+(Number(o.total)||0),0)),'#compte/acheteur/tickets')}</div>
      <section class="space-card"><h3>Dernière commande</h3>${orders.length?ticket(orders[0]):noOrders}</section>`;
  };
}

