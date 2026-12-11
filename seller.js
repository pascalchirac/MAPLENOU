import {keys,read,write,saveAll,transact,storageKeys} from './state.js';
import {$,esc,money,photo,openDialog,toast,photoData,statusLabel} from './ui.js';
import {activeSeller,viewCount,addCount} from './catalog.js';

const day=new Intl.DateTimeFormat('fr-CA',{timeZone:'Africa/Lome',dateStyle:'short'});
const mine=id=>read(keys.listings).filter(p=>p.sellerId===id);
const premium=s=>s.certified&&s.subscriptionStatus==='active';
function remaining(s){return Math.max(0,3-mine(s.id).filter(p=>Number.isFinite(Date.parse(p.createdAt))&&day.format(new Date(p.createdAt))===day.format(new Date())).length);}
function feedback(form,msg){
  let el=form.querySelector('[data-feedback]');if(!el){el=document.createElement('p');el.dataset.feedback='';el.setAttribute('role','status');form.prepend(el);}el.textContent=msg;
}
function metric(label,value){return `<article class="space-stat"><strong>${esc(value)}</strong><span>${esc(label)}</span></article>`;}
export function mountSeller(inbox){
  const root=$('sellerWorkspaceBody'),product=$('productForm');
  function render(section,seller) {
    const listings=mine(seller.id),quota=remaining(seller),unlimited=premium(seller);
    if(section==='messages'){root.innerHTML=inbox(seller.id);return;}
    const publish=`<button class="btn" id="addProductOpen" ${seller.status==='rejected'||(!unlimited&&!quota)?'disabled':''}>Publier un article</button>`;
    const quotaNote=unlimited?'Certification et abonnement actifs. Les publications supplémentaires sont autorisées.':!quota?'Quota quotidien atteint. Prochaine disponibilité demain, heure du Togo.':'Le quota gratuit se renouvelle chaque jour, heure du Togo.';
    const quotaCard=`<div class="space-card quota-box"><div><strong>${esc(3-quota)} / 3 publications gratuites utilisées aujourd’hui</strong><progress max="3" value="${esc(3-quota)}" aria-label="Publications gratuites utilisées"></progress><p>${esc(seller.status==='rejected'?'La modération a rejeté ce compte. La publication est suspendue.':quotaNote)}</p></div>${publish}</div>`;
    if(section==='articles'){
      const rows=listings.map(p=>`<tr><th scope="row"><div class="stock-photo">${p.imageData||p.image?photo(p):''}<span>${esc(p.name)}</span></div></th><td>${esc(money(p.price))}</td><td><form data-stock="${esc(p.id)}" class="stock-control"><input type="number" name="units" min="0" step="1" max="999999" value="${esc(p.stock??0)}" required aria-label="Stock de ${esc(p.name)}"><button type="submit" class="mini-action secondary">Enregistrer</button></form></td><td>${esc(viewCount(p))}</td><td><strong class="moderation-state" data-status="${esc(p.status)}">${esc(statusLabel(p.status))}</strong>${p.rejectionReason?`<small class="reason">Motif : ${esc(p.rejectionReason)}</small>`:''}</td></tr>`).join('');
      root.innerHTML=quotaCard+(rows?`<div class="seller-table-wrap" tabindex="0" aria-label="Suivi des articles"><table class="seller-table"><thead><tr><th>Article</th><th>Prix</th><th>Stock</th><th>Vues</th><th>Modération</th></tr></thead><tbody>${rows}</tbody></table></div>`:'<div class="space-empty">Vous pouvez soumettre votre premier article à la modération.</div>');return;
    }
    if(section==='boutique'){
      const item=listings.find(p=>p.status==='published');
      const shop=item&&seller.status==='approved'?`<button class="mini-action secondary" data-shop="${esc(item.id)}">Visiter ma vitrine</button>`:'';
      root.innerHTML=`<div class="space-card"><h3>${esc(seller.shop)}</h3><p>${esc([seller.name,seller.locality,seller.category].filter(Boolean).join(' · '))}</p><p>${esc(seller.story||'')}</p>${shop}</div>
      <div class="space-card"><h3>Certification et abonnement</h3><p>Certification interne : ${esc(seller.certified?'Validée':statusLabel(seller.certificationStatus||'none'))}. Abonnement : ${esc(statusLabel(seller.subscriptionStatus||'none'))}.</p>
      <p class="input-help">Ces statuts de démonstration sont examinés par la modération locale.</p>
      ${seller.status!=='rejected'&&!seller.certified&&seller.certificationStatus!=='requested'?'<button class="mini-action" id="certRequest">Demander la certification simulée</button>':''}
      ${seller.certified&&!['requested','active'].includes(seller.subscriptionStatus)?'<button class="mini-action" id="planRequest">Demander l’abonnement simulé</button>':''}</div>`;return;
    }
    const counts=code=>listings.filter(p=>p.status===code).length;
    const views=listings.reduce((sum,p)=>sum+viewCount(p),0),adds=listings.reduce((sum,p)=>sum+addCount(p),0);
    const stockValue=listings.reduce((sum,p)=>sum+Number(p.stock||0)*Number(p.price||0),0);
    const top=listings.filter(p=>viewCount(p)>0).sort((a,b)=>viewCount(b)-viewCount(a))[0];
    const messages=storageKeys('maplenou-thread-v1-').map(k=>read(k,null)).filter(t=>t?.shopKey===seller.id).reduce((n,t)=>n+t.messages.filter(m=>m.role==='buyer').length,0);
    root.innerHTML=`<div class="space-stats">${metric('Articles publiés',counts('published'))}${metric('À examiner',counts('pending'))}${metric('Articles rejetés',counts('rejected')+counts('hidden'))}${metric('Vues des fiches',views)}${metric('Valeur indicative du stock',money(stockValue))}${metric('Ajouts au panier',adds)}</div>${quotaCard}
    <div class="space-card"><h3>Activité de la boutique</h3><p>${top?'Article le plus consulté : '+esc(top.name)+' · '+esc(viewCount(top))+' vues.':'Aucune fiche consultée pour le moment.'}</p><a class="shop-link" href="#compte/vendeur/messages">Messages acheteurs (${esc(messages)}) →</a></div>`;
  }


  root.onclick=e=>{
    const id=e.target.closest('button')?.id,s=activeSeller();if(!s)return;
    if(id==='addProductOpen'){product.reset();feedback(product,'');openDialog('productDialog');}
    if(id==='certRequest'||id==='planRequest'){transact(()=>{const rows=read(keys.sellers),target=rows.find(r=>r.id===s.id);if(!target||target.status==='rejected')return;
      if(id==='certRequest'&&!target.certified)target.certificationStatus='requested';
      if(id==='planRequest'&&target.certified)target.subscriptionStatus='requested';
      write(keys.sellers,rows);});}
  };
  root.onsubmit=e=>{const form=e.target.closest('[data-stock]');if(!form)return;e.preventDefault();const units=Number(form.elements.units.value);
    if(!Number.isSafeInteger(units)||units<0||units>999999)return;
    transact(()=>{const rows=read(keys.listings),p=rows.find(r=>String(r.id)===form.dataset.stock&&r.sellerId===activeSeller()?.id);if(!p)return;
      p.stock=units;const cart=read(keys.cart,{});if(cart[p.id]>units){if(units)cart[p.id]=units;else delete cart[p.id];}
      if(saveAll([[keys.listings,rows],[keys.cart,cart]]))toast('Stock mis à jour.');});};
  product.onsubmit=async e=>{
    e.preventDefault();const button=product.querySelector('[type=submit]');if(button.disabled)return;button.disabled=true;
    const d=Object.fromEntries(new FormData(product)),id=activeSeller()?.id;
    try{const imageData=await photoData(d.image);await transact(()=>{
      const s=activeSeller();if(!s||s.id!==id||s.status==='rejected')return feedback(product,'Ce compte ne peut pas publier.');
      if(!premium(s)&&remaining(s)===0)return feedback(product,'Quota quotidien atteint.');
      const price=Number(d.price),stock=Number(d.stock);if(!d.name.trim()||!Number.isFinite(price)||price<0||!Number.isSafeInteger(stock)||stock<0)return feedback(product,'Vérifiez le produit, le prix et le stock.');
      const p={id:crypto.randomUUID(),sellerId:s.id,seller:s.shop,name:d.name.trim(),price,stock,category:d.category,place:d.place,region:d.region,origin:d.origin,producer:d.producer,desc:d.desc,imageData,createdAt:new Date().toISOString(),status:'pending'};
      if(write(keys.listings,[p,...read(keys.listings)])){$('productDialog').close();product.reset();toast('Article transmis pour examen.');}
    });}catch{feedback(product,'Impossible de lire la photo ou d’enregistrer la fiche.');}finally{button.disabled=false;}
  };
  return render;
}
