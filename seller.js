import {keys,read,write,saveAll,transact,storageKeys} from './state.js';
import {$,esc,money,photo,openDialog,toast,validPhone,matches,hash,salt,photoData,statusLabel} from './ui.js';
import {activeSeller,viewCount,addCount} from './catalog.js';

const day=new Intl.DateTimeFormat('fr-CA',{timeZone:'Africa/Lome',dateStyle:'short'});
const mine=id=>read(keys.listings).filter(p=>p.sellerId===id);
const premium=s=>s.certified&&s.subscriptionStatus==='active';
function remaining(s){return Math.max(0,3-mine(s.id).filter(p=>Number.isFinite(Date.parse(p.createdAt))&&day.format(new Date(p.createdAt))===day.format(new Date())).length);}
function feedback(form,msg){
  let el=form.querySelector('[data-feedback]');if(!el){el=document.createElement('p');el.dataset.feedback='';el.setAttribute('role','status');form.prepend(el);}el.textContent=msg;
}
function metric(label,value){return `<article><span>${esc(label)}</span><strong>${esc(value)}</strong></article>`;}
export function mountSeller(inbox){
  const panel=$('sellerWorkspaceDialog'),root=$('sellerWorkspaceBody'),register=$('sellerForm'),login=$('sellerLoginForm'),activation=$('sellerFirstAccessForm'),product=$('productForm');
  function render(){
    const seller=activeSeller();
    if(!seller){if(panel.open)panel.close();root.replaceChildren();return;}
    const listings=mine(seller.id), quota=remaining(seller), unlimited=premium(seller);
    const top=listings.filter(p=>viewCount(p)>0).sort((a,b)=>viewCount(b)-viewCount(a))[0];
    const counts=code=>listings.filter(p=>p.status===code).length;
    const views=listings.reduce((sum,p)=>sum+viewCount(p),0), adds=listings.reduce((sum,p)=>sum+addCount(p),0);
    const stockValue=listings.reduce((sum,p)=>sum+Number(p.stock||0)*Number(p.price||0),0);
    const discussions=storageKeys('maplenou-thread-v1-').map(k=>read(k,null)).filter(t=>t?.shopKey===seller.id);
    const messages=discussions.reduce((n,t)=>n+t.messages.filter(m=>m.role==='buyer').length,0);
    root.innerHTML=`<div class="seller-dashboard"><div class="seller-dashboard-hero"><div><span class="seller-session-pill">Espace vendeur</span><h3>${esc(seller.shop)}</h3><p>${esc(seller.name)} · ${esc(seller.locality||'Localité non précisée')}</p></div>
      <button id="addProductOpen" class="btn" ${seller.status==='rejected'||(!unlimited&&!quota)?'disabled':''}>Publier un article</button></div>
      <div class="seller-metrics">${metric('Publiés',counts('published'))}${metric('À examiner',counts('pending'))}${metric('Rejetés',counts('rejected')+counts('hidden'))}${metric('Vues des fiches',views)}${metric('Valeur indicative du stock',money(stockValue))}${metric('Ajouts au panier',adds)}${metric('Messages acheteurs',messages)}${metric('Publications gratuites restantes',quota+' / 3')}</div>
      <section class="seller-listings-section"><h3>Activité de la boutique</h3><p>Article le plus consulté : ${top?esc(top.name)+' ('+esc(viewCount(top))+' vues)':'Aucune consultation enregistrée'}.</p>
      <p>${unlimited?'Abonnement actif : publications supplémentaires autorisées.':!quota?'Quota quotidien atteint. Trois nouvelles publications gratuites seront disponibles demain, heure du Togo.':'Quota de trois soumissions gratuites par jour, heure du Togo.'}</p>
      <p>Compte : <strong>${esc(statusLabel(seller.status))}</strong> · Certification : ${seller.certified?'Validée':esc(statusLabel(seller.certificationStatus||'none'))} · Abonnement : ${esc(statusLabel(seller.subscriptionStatus||'none'))}</p>
      ${seller.status!=='rejected'&&!seller.certified&&seller.certificationStatus!=='requested'?'<button class="mini-action" id="certRequest">Demander la certification simulée</button>':''}
      ${seller.certified&&!['requested','active'].includes(seller.subscriptionStatus)?'<button class="mini-action" id="planRequest">Demander l’abonnement simulé</button>':''}</section>
      <section class="seller-listings-section"><h3>Mes articles</h3>${listings.length?`<div class="seller-table-wrap" tabindex="0" aria-label="Suivi des articles"><table class="seller-table"><thead><tr><th>Article</th><th>Prix</th><th>Stock</th><th>Vues</th><th>Modération</th></tr></thead><tbody>${listings.map(p=>`<tr><th scope="row"><div class="stock-photo">${p.imageData||p.image?photo(p):''}<span>${esc(p.name)}</span></div></th><td>${esc(money(p.price))}</td><td><form data-stock="${esc(p.id)}" class="stock-control"><input type="number" name="units" min="0" step="1" max="999999" value="${esc(p.stock??0)}" required aria-label="Stock de ${esc(p.name)}"><button class="mini-action secondary" type="submit">Enregistrer</button></form></td><td>${esc(viewCount(p))}</td><td><strong class="moderation-state">${esc(statusLabel(p.status))}</strong>${p.rejectionReason?`<small class="reason">Motif : ${esc(p.rejectionReason)}</small>`:''}</td></tr>`).join('')}</tbody></table></div>`:'<p>Votre boutique ne contient encore aucun article.</p>'}</section>
      ${inbox(seller.id)}<footer class="seller-dashboard-footer"><button class="report-link" id="sellerSignOut">Se déconnecter</button></footer></div>`;
  }
  function dashboard(){render();openDialog('sellerWorkspaceDialog');}
  function access(){if(activeSeller())return dashboard();login.hidden=false;activation.hidden=true;login.reset();$('sellerLoginFeedback').textContent='';openDialog('sellerLoginDialog');}
  $('sellerPanelLogin').onclick=access;$('sellerOpen').onclick=()=>activeSeller()?dashboard():openDialog('sellerDialog');
  $('sellerLoginRegister').onclick=()=>{$('sellerLoginDialog').close();openDialog('sellerDialog');};
  $('sellerFirstAccessOpen').onclick=()=>{login.hidden=true;activation.hidden=false;$('sellerFirstPhone').value=login.elements.identifier.value;};
  $('sellerBackToLogin').onclick=()=>{activation.hidden=true;login.hidden=false;};
  async function authenticated(id){if(!write(keys.sellerSession,id))return;$('sellerLoginDialog').close();$('sellerDialog').close();login.reset();activation.reset();dashboard();}
  register.onsubmit=async e=>{
    e.preventDefault();const d=Object.fromEntries(new FormData(register)),phone=d.phone.trim(),email=d.email.trim().toLowerCase();
    if(!d.shop.trim()||!d.name.trim()||(!phone&&!email)||(phone&&!validPhone(phone)))return feedback(register,'Renseignez le nom, la boutique et un e-mail ou téléphone valide.');
    if(d.password.length<8||d.password!==d.passwordConfirm)return feedback(register,'Vérifiez les deux mots de passe (8 caractères minimum).');
    const passwordSalt=salt(),passwordHash=await hash(d.password,passwordSalt);
    await transact(()=>{const rows=read(keys.sellers);if(rows.some(s=>(email&&matches(s,email))||(phone&&matches(s,phone))))return feedback(register,'Cet identifiant est déjà utilisé.');
      const s={id:'VEN-'+crypto.randomUUID(),name:d.name.trim(),shop:d.shop.trim(),phone,email,passwordSalt,passwordHash,category:d.category,locality:d.locality.trim(),story:d.story,cfeNumber:d.cfeNumber,nif:d.nif,atnCert:d.atnCert,formalizationHelp:!!d.formalizationHelp,status:'pending',certified:false,subscriptionStatus:'none',createdAt:new Date().toISOString()};
      if(saveAll([[keys.sellers,[s,...rows]],[keys.sellerSession,s.id]])){register.reset();$('sellerDialog').close();dashboard();}
    });
  };
  login.onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(login));const s=read(keys.sellers).find(row=>matches(row,d.identifier));
    if(!s||!s.passwordHash||await hash(d.password,s.passwordSalt)!==s.passwordHash){$('sellerLoginFeedback').textContent='Identifiant ou mot de passe incorrect.';return;}authenticated(s.id);};
  activation.onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(activation)),newSalt=salt();
    if(!validPhone(d.phone)||d.password.length<8||d.password!==d.passwordConfirm)return feedback(activation,'Vérifiez les champs.');
    const verifier=await hash(d.password,newSalt);
    await transact(()=>{const rows=read(keys.sellers),s=rows.find(r=>matches(r,d.phone));if(!s||s.passwordHash||s.passwordSalt)return feedback(activation,'Ce profil ne peut pas être activé par ce formulaire.');
      Object.assign(s,{passwordSalt:newSalt,passwordHash:verifier});if(write(keys.sellers,rows))authenticated(s.id);});};
  root.onclick=e=>{
    const id=e.target.closest('button')?.id,s=activeSeller();if(!s)return;
    if(id==='sellerSignOut'){write(keys.sellerSession,null);panel.close();}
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
  return {access,render};
}
