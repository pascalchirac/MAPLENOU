(() => {
  const STORE = {
    sellers: 'maplenou-sellers-v2',
    listings: 'maplenou-listings-v2',
    reports: 'maplenou-reports-v2',
    currentSeller: 'maplenou-current-seller-v2'
  };
  const productSheet = window.__MAPLENOU_PRODUCT_SHEET || 'maplenou-products.jpg';
  const read = (key, fallback = []) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
  };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { showToast('Stockage de démonstration plein. Réduisez la taille de la photo.'); return false; } };
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const isoDay = date => new Date(date).toLocaleDateString('fr-CA');
  let sellers = read(STORE.sellers), listings = read(STORE.listings), reports = read(STORE.reports);
  let currentSeller = read(STORE.currentSeller, null);
  const allProducts = products;
  const originalProducts = [...products];
  const sellerOf = id => sellers.find(s => s.id === id);
  const normalizedPhone = phone => {
    let digits = String(phone || '').replace(/\D/g, '');
    if (digits.startsWith('00')) digits = digits.slice(2);
    if (digits.length === 8) digits = '228' + digits;
    return digits;
  };
  const telPhone = phone => {
    const digits = normalizedPhone(phone);
    return digits ? '+' + digits : '';
  };
  const whatsappUrl = (phone, message) => {
    const digits = normalizedPhone(phone);
    return digits ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}` : '';
  };
  const categoryArt = category => ({'Alimentation':'art-miel','Beauté & soin':'art-savon','Mode & textile':'art-pagne','Maison & artisanat':'art-panier','Boissons':'art-cafe'}[category] || 'art-miel');
  function productPhone(p) { return p.sellerId ? sellerOf(p.sellerId)?.phone || '' : ''; }
  function isPremium(s) { return !!(s && s.certified && s.subscriptionStatus === 'active'); }
  function dailyCount(sellerId) {
    const today = isoDay(Date.now());
    return listings.filter(p => p.sellerId === sellerId && isoDay(p.createdAt) === today).length;
  }
  function escapeOrderMessage(name, phone, area, items, mode) {
    return `Bonjour, je souhaite commander sur Maplenou.\nClient : ${name}\nTéléphone : ${phone}\nVille/quartier : ${area}\nRéception : ${mode}\n\n${items.map(x => `• ${x.product.name} × ${x.qty} — ${money(x.product.price * x.qty)}`).join('\n')}`;
  }
  function statusLabel(value) {
    return ({pending:'À examiner',approved:'Validé',rejected:'Refusé',active:'Actif',requested:'Demande reçue',published:'Publié',hidden:'Masqué',new:'Nouveau',resolved:'Traité'}[value] || value || 'À examiner');
  }
  async function authorizeAdmin() {
    showToast('Administration protegee : utilisez la version privee du site pour ouvrir la moderation.');
    return false;
  }

  function renderAdmin() {
    const root = document.getElementById('adminContent');
    const pendingSellers = sellers.filter(s => s.status === 'pending');
    const pendingListings = listings.filter(p => p.status === 'pending');
    const pendingPlans = sellers.filter(s => s.subscriptionStatus === 'requested');
    const openReports = reports.filter(r => r.status !== 'resolved');
    root.innerHTML = `<div class="admin-summary"><span><b>${pendingSellers.length}</b> vendeurs à valider</span><span><b>${pendingListings.length}</b> annonces à examiner</span><span><b>${openReports.length}</b> signalements ouverts</span></div>
      <h3>Inscriptions vendeurs</h3>${sellers.length ? sellers.map(s => `<article class="admin-row"><div><b>${esc(s.shop)}</b><small>${esc(s.name)} · ${esc(s.category)} · ${esc(s.phone)}</small><small>Compte : ${statusLabel(s.status)} · Certification : ${s.certified?'validée':'non validée'} · Abonnement : ${statusLabel(s.subscriptionStatus)}</small></div><div class="admin-actions">${s.status==='pending'?`<button class="mini-action" data-admin="approve-seller" data-id="${esc(s.id)}">Valider</button>`:''}${!s.certified?`<button class="mini-action" data-admin="certify" data-id="${esc(s.id)}">Certifier</button>`:''}${s.subscriptionStatus==='requested'?`<button class="mini-action" data-admin="activate-plan" data-id="${esc(s.id)}">Confirmer paiement simulé</button>`:''}</div></article>`).join('') : '<p class="form-note">Aucune inscription vendeur pour le moment.</p>'}
      <h3>Produits soumis</h3>${pendingListings.length ? pendingListings.map(p => `<article class="admin-row"><div><b>${esc(p.name)}</b><small>${esc(p.seller)} · ${esc(p.place)} · ${money(p.price)}</small><small>Statut : ${statusLabel(p.status)}</small></div><div class="admin-actions"><button class="mini-action" data-admin="publish-product" data-id="${esc(p.id)}">Publier</button><button class="mini-action secondary" data-admin="hide-product" data-id="${esc(p.id)}">Refuser</button></div></article>`).join('') : '<p class="form-note">Aucune annonce en attente.</p>'}
      <h3>Signalements</h3>${reports.length ? reports.map(r => `<article class="admin-row"><div><b>${esc(r.reason)} · ${esc(r.productName)}</b><small>${esc(r.details || 'Aucun détail ajouté')} · ${new Date(r.createdAt).toLocaleString('fr-FR')}</small><small>Statut : ${statusLabel(r.status)}</small></div><div class="admin-actions">${r.status!=='resolved'?`<button class="mini-action" data-admin="resolve-report" data-id="${esc(r.id)}">Traiter</button>`:''}<button class="mini-action secondary" data-admin="hide-report-product" data-id="${esc(r.productId)}">Masquer le produit</button></div></article>`).join('') : '<p class="form-note">Aucun signalement. Les acheteurs peuvent signaler une annonce depuis sa fiche.</p>'}
      <p class="demo-warning">Accès administrateur protégé côté serveur avec vérification du compte autorisé. Les vendeurs, produits et décisions de cette maquette restent enregistrés uniquement dans ce navigateur.</p>`;
  }
  function renderSellerWorkspace() {
    const s = sellerOf(currentSeller);
    if (!s) { currentSeller = null; write(STORE.currentSeller, null); document.getElementById('sellerWorkspaceBody').innerHTML = '<p>Inscrivez votre activité pour ouvrir votre espace vendeur.</p>'; return; }
    const count = dailyCount(s.id), premium = isPremium(s), remaining = premium ? 'Sans limite journalière' : `${Math.max(0,3-count)} annonce(s) gratuite(s) restante(s) aujourd’hui`;
    const myListings = listings.filter(p => p.sellerId === s.id);
    document.getElementById('sellerWorkspaceBody').innerHTML = `<div class="seller-status"><div><b>${esc(s.shop)}</b><small>Compte : ${statusLabel(s.status)} · Certification : ${s.certified?'certifiée':'en attente'} · Abonnement : ${statusLabel(s.subscriptionStatus)}</small></div><strong>${remaining}</strong></div>
      <p class="form-note">Les nouvelles fiches sont examinées avant publication. Les abonnements et certifications sont simulés sur cette maquette.</p>
      <button class="btn" id="addProductOpen" ${s.status==='rejected'?'disabled':''}>Ajouter un produit</button>
      ${s.certified && s.subscriptionStatus!=='active' ? `<p class="form-note">L’abonnement payant permettra de dépasser la limite gratuite et de demander la mise en avant. Tarif et paiement à configurer par l’administrateur.</p><button class="btn secondary" id="planRequest">Demander l’abonnement vendeur</button>` : ''}
      <button class="report-link" id="sellerSignOut">Changer de profil vendeur</button>
      ${myListings.length ? `<h3>Mes annonces</h3>${myListings.map(p=>`<article class="admin-row"><div><b>${esc(p.name)}</b><small>${money(p.price)} · ${esc(p.place)} · ${statusLabel(p.status)}</small></div></article>`).join('')}` : '<p class="form-note">Vous n’avez pas encore soumis de produit.</p>'}`;
  }
  function addStoredListings() {
    const active = listings.filter(p => p.status === 'published');
    for (const p of active) if (!allProducts.some(x => x.id === p.id)) allProducts.push(p);
  }
  function enhancedRender() {
    addStoredListings();
    let list = allProducts.filter(p => p.status !== 'hidden' && (currentFilter === 'Tous' || p.category === currentFilter) && (`${p.name} ${p.category} ${p.seller} ${p.place}`).toLocaleLowerCase('fr').includes(query.toLocaleLowerCase('fr')));
    const trend = p => Number(p.trendScore || (originalProducts.findIndex(x=>x.id===p.id) >= 0 ? 80-originalProducts.findIndex(x=>x.id===p.id)*7 : 0)) + (favorites.has(p.id) ? 100 : 0) + Number(p.orderCount || 0)*5;
    if (sort === 'price-asc') list.sort((a,b)=>a.price-b.price);
    else if (sort === 'price-desc') list.sort((a,b)=>b.price-a.price);
    else if (sort === 'newest') list.sort((a,b)=>new Date(b.createdAt||0)-new Date(a.createdAt||0));
    else if (sort === 'trending') list.sort((a,b)=>trend(b)-trend(a));
    else list.sort((a,b)=>Number(!!b.featured)-Number(!!a.featured) || trend(b)-trend(a));
    productGrid.innerHTML = list.length ? list.map(productCard).join('') : '<div class="empty">Aucun produit ne correspond à cette recherche.</div>';
    document.querySelectorAll('.filter').forEach(b=>b.classList.toggle('active',b.dataset.filter===currentFilter));
    document.querySelectorAll('.category').forEach(b=>b.classList.toggle('active',b.dataset.category===currentFilter));
  }
  render = enhancedRender;
  const sortSelectEl = sortSelect;
  const existingSort = sortSelectEl.innerHTML;
  if (!existingSort.includes('value="newest"')) sortSelectEl.insertAdjacentHTML('beforeend','<option value="newest">Derniers ajouts</option><option value="trending">Tendances</option>');
  const originalCard = productCard;
  productCard = function(p) {
    const phone = productPhone(p), tel = telPhone(phone), wa = whatsappUrl(phone,`Bonjour, je souhaite acheter : ${p.name}.`);
    const art = categoryArt(p.category);
    const image = p.imageData ? `<img class="product-photo uploaded-photo" src="${esc(p.imageData)}" alt="${esc(p.name)}">` : `<img class="product-photo" src="${productSheet}" alt="${esc(p.name)}" style="left:-${parseFloat(p.photo||'0%')*3}%;top:-${parseFloat((p.photo||'0% 0%').split(' ')[1])}%">`;
    return `<article class="product-card"><div class="product-art ${art} photo">${image}<span class="badge">${p.featured? 'Vendeur certifié · À la une':esc(p.tag||'Produit local')}</span><button class="favorite ${favorites.has(p.id)?'on':''}" data-fav="${esc(p.id)}" aria-label="${favorites.has(p.id)?'Retirer des':'Ajouter aux'} favoris">${favorites.has(p.id)?'♥':'♡'}</button></div><div class="product-info"><div class="product-type">${esc(p.category)} · ${esc(p.place)}</div><h3>${esc(p.name)}</h3><div class="seller">par ${esc(p.seller)}</div><p class="product-desc">${esc(p.desc||'Produit proposé par un vendeur local.')}</p><div class="product-bottom"><span class="price">${money(p.price)} <small>/ unité</small></span><button class="add" data-add="${esc(p.id)}" aria-label="Ajouter ${esc(p.name)} au panier">+</button></div><div class="contact-actions">${phone?`<a class="mini-action" href="${wa}" target="_blank" rel="noopener">Commander WhatsApp</a><a class="mini-action secondary" href="tel:${tel}">Appeler le vendeur</a>`:'<span class="contact-pending">Contact vendeur non renseigné</span>'}<button class="report-link" data-report="${esc(p.id)}">Signaler une incohérence</button></div></div></article>`;
  };
  const dialogs = `<dialog id="productDialog"><div class="modal-head"><h2>Ajouter un produit</h2><button class="close" data-close="productDialog" aria-label="Fermer">×</button></div><form class="form" id="productForm"><div class="field"><label for="productName">Nom du produit</label><input id="productName" name="name" required maxlength="80"></div><div class="field"><label for="productCategory">Catégorie</label><select id="productCategory" name="category" required><option>Alimentation</option><option>Beauté & soin</option><option>Mode & textile</option><option>Maison & artisanat</option><option>Boissons</option></select></div><div class="field"><label for="productPrice">Prix en FCFA</label><input id="productPrice" name="price" type="number" min="1" required></div><div class="field"><label for="productPlace">Ville / localité</label><input id="productPlace" name="place" required maxlength="60"></div><div class="field"><label for="productDesc">Description</label><textarea id="productDesc" name="desc" required maxlength="500"></textarea></div><div class="field"><label for="productImage">Photo du produit</label><input id="productImage" name="image" type="file" accept="image/*"><small>Image compressée pour la démonstration dans ce navigateur.</small></div><p class="form-note">Chaque vendeur gratuit peut soumettre 3 fiches par jour. Les fiches restent en attente jusqu’à la validation de l’administrateur.</p><button class="btn" type="submit">Soumettre à la modération</button></form></dialog>
    <dialog id="sellerWorkspaceDialog"><div class="modal-head"><h2>Mon espace vendeur</h2><button class="close" data-close="sellerWorkspaceDialog" aria-label="Fermer">×</button></div><div class="form" id="sellerWorkspaceBody"></div></dialog>
    <dialog id="reportDialog"><div class="modal-head"><h2>Signaler une annonce</h2><button class="close" data-close="reportDialog" aria-label="Fermer">×</button></div><form class="form" id="reportForm"><input type="hidden" name="productId"><div class="field"><label for="reportReason">Motif</label><select id="reportReason" name="reason"><option>Informations trompeuses</option><option>Prix incohérent</option><option>Produit potentiellement interdit</option><option>Suspicion d’arnaque</option><option>Autre incohérence</option></select></div><div class="field"><label for="reportDetails">Détails (facultatif)</label><textarea id="reportDetails" name="details" maxlength="500"></textarea></div><p class="form-note">Le signalement sera visible dans l’espace de modération de cette maquette.</p><button class="btn" type="submit">Envoyer le signalement</button></form></dialog>
    <dialog id="adminDialog"><div class="modal-head"><h2>Modération Maplenou</h2><button class="close" data-close="adminDialog" aria-label="Fermer">×</button></div><div class="admin-content" id="adminContent"></div></dialog>`;
  document.getElementById('toast').insertAdjacentHTML('beforebegin', dialogs);
  document.querySelectorAll('#productDialog [data-close],#sellerWorkspaceDialog [data-close],#reportDialog [data-close],#adminDialog [data-close]').forEach(b=>b.addEventListener('click',()=>document.getElementById(b.dataset.close).close()));
  document.querySelector('.seller-panel p').textContent = 'Inscrivez votre activité, ajoutez vos produits et gérez vos annonces. 3 soumissions gratuites par jour ; après certification et abonnement confirmé, vos limites sont levées et vos produits peuvent être mis en avant.';
  document.querySelector('.steps-grid .step:nth-child(2) p').textContent = 'Ajoutez vos produits au panier et commandez sans créer de compte, par WhatsApp ou par appel si le vendeur a renseigné son numéro.';
  document.querySelector('.footer-links').insertAdjacentHTML('beforeend','<button class="footer-button" id="vendorWorkspaceOpen">Espace vendeur</button><button class="footer-button" id="adminOpen">Administration (accès sécurisé)</button>');
  document.querySelector('#checkoutForm .form-note').textContent = 'Aucun compte acheteur n’est nécessaire. Après validation, choisissez le vendeur à contacter par WhatsApp ou téléphone. Aucun paiement n’est effectué sur cette maquette.';
  document.querySelector('#checkoutForm button[type="submit"]').textContent = 'Préparer ma commande';
  document.querySelector('#cartDrawer .cart-total small').textContent = 'Paiement à convenir directement avec chaque vendeur.';
  document.querySelector('.demo-note')?.classList.add('prototype-note');
  document.querySelector('.demonstration-note')?.classList.add('prototype-note');
  document.querySelector('.demo-warning')?.classList.add('prototype-note');
  const sellerFormOld = document.getElementById('sellerForm');
  const sellerForm = sellerFormOld.cloneNode(true); sellerFormOld.replaceWith(sellerForm);
  sellerForm.querySelector('.form-note').textContent = 'Inscription de démonstration : votre profil sera enregistré dans ce navigateur et soumis à validation avant publication.';
  sellerForm.querySelector('button[type="submit"]').textContent = 'Créer mon profil vendeur';
  sellerForm.addEventListener('submit', e => {
    e.preventDefault(); const d=Object.fromEntries(new FormData(sellerForm));
    const phoneDigits=normalizedPhone(d.phone); if(phoneDigits.length<8||phoneDigits.length>15){showToast('Vérifiez le numéro de téléphone du vendeur.');return}
    const s={id:'VEN-'+Date.now(),shop:d.shop,name:d.name,phone:d.phone,category:d.category,story:d.story,status:'pending',certified:false,subscriptionStatus:'none',createdAt:new Date().toISOString()};
    sellers.unshift(s); currentSeller=s.id; write(STORE.sellers,sellers); write(STORE.currentSeller,currentSeller);
    document.getElementById('sellerDialog').close(); renderSellerWorkspace(); document.getElementById('sellerWorkspaceDialog').showModal(); showToast('Profil vendeur créé dans cette démonstration.');
  });
  const checkoutOld=document.getElementById('checkoutForm'), checkoutForm=checkoutOld.cloneNode(true); checkoutOld.replaceWith(checkoutForm);
  const consent=document.createElement('label');consent.className='consent-line';consent.style.cssText='display:flex;gap:9px;align-items:flex-start;font-size:13px;line-height:1.45;margin:12px 0';consent.innerHTML='<input type="checkbox" name="shareConsent" required style="width:auto;margin:4px 0 0"> J’accepte que mon nom, mon téléphone, ma localité et le contenu de la commande soient inclus dans le message WhatsApp que je choisirai d’envoyer au vendeur.';checkoutForm.insertBefore(consent,checkoutForm.querySelector('button[type="submit"]'));
  checkoutForm.addEventListener('submit',e=>{
    e.preventDefault(); const d=Object.fromEntries(new FormData(checkoutForm)), items=cartItems();
    const groups=new Map(); for(const item of items){const key=item.product.sellerId||item.product.seller;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(item)}
    const actions=[...groups.entries()].map(([key,itemsForSeller])=>{const p=itemsForSeller[0].product,phone=productPhone(p),message=escapeOrderMessage(d.name,d.phone,d.area,itemsForSeller,d.mode);return phone?`<article class="order-contact"><b>${esc(p.seller)}</b><a class="mini-action" target="_blank" rel="noopener" href="${whatsappUrl(phone,message)}">Envoyer sur WhatsApp</a><a class="mini-action secondary" href="tel:${telPhone(phone)}">Appeler ${esc(p.seller)}</a></article>`:`<article class="order-contact"><b>${esc(p.seller)}</b><small>Coordonnées non renseignées dans cette fiche de démonstration.</small></article>`}).join('');
    const reference='MAP-'+Date.now().toString().slice(-6); cart={}; writeStore('maplenou-cart',cart); renderCart(); checkoutForm.hidden=true; const success=document.getElementById('orderSuccess'); success.hidden=false; success.innerHTML=`<div class="check">✓</div><h3>Votre commande est prête</h3><p>Référence ${reference}. Vous n’avez pas créé de compte. Cliquez sur le contact du vendeur pour lui transmettre votre demande.</p>${actions}<button class="btn" type="button" id="finishOrder">Retour au marché</button>`; document.getElementById('finishOrder').addEventListener('click',()=>{document.getElementById('checkoutDialog').close();checkoutForm.hidden=false;success.hidden=true;checkoutForm.reset()});
  });
  document.getElementById('sellerOpen').addEventListener('click',()=>{if(currentSeller && sellerOf(currentSeller)){renderSellerWorkspace();document.getElementById('sellerWorkspaceDialog').showModal()}else document.getElementById('sellerDialog').showModal()});
  document.getElementById('vendorWorkspaceOpen').addEventListener('click',()=>{if(!currentSeller||!sellerOf(currentSeller)){document.getElementById('sellerDialog').showModal();return}renderSellerWorkspace();document.getElementById('sellerWorkspaceDialog').showModal()});
  document.getElementById('adminOpen').addEventListener('click',async()=>{if(!await authorizeAdmin())return;renderAdmin();document.getElementById('adminDialog').showModal()});
  document.getElementById('sellerWorkspaceBody').addEventListener('click',e=>{
    if(e.target.id==='addProductOpen') document.getElementById('productDialog').showModal();
    if(e.target.id==='sellerSignOut'){currentSeller=null;write(STORE.currentSeller,null);renderSellerWorkspace();showToast('Profil vendeur déconnecté de cette démonstration.');}
    if(e.target.id==='planRequest'){const s=sellerOf(currentSeller);if(!s?.certified){showToast('La certification doit être validée avant l’abonnement.');return}s.subscriptionStatus='requested';write(STORE.sellers,sellers);renderSellerWorkspace();showToast('Demande d’abonnement ajoutée à la modération.');}
  });
  document.getElementById('productForm').addEventListener('submit',async e=>{
    e.preventDefault(); const form=e.currentTarget; const s=sellerOf(currentSeller); if(!s){showToast('Inscrivez d’abord votre activité.');return}
    if(s.status==='rejected'){showToast('Votre profil doit être validé avant de soumettre un produit.');return}
    if(!isPremium(s)&&dailyCount(s.id)>=3){showToast('Limite de 3 produits gratuits atteinte aujourd’hui.');return}
    const d=Object.fromEntries(new FormData(e.currentTarget));let imageData='';const file=document.getElementById('productImage').files[0];
    if(file){if(!file.type.startsWith('image/')){showToast('Choisissez une image valide.');return}if(file.size>12*1024*1024){showToast('La photo doit faire moins de 12 Mo.');return}try{imageData=await compressImage(file)}catch{showToast('Impossible de lire cette photo.');return}}
    const p={id:Date.now()+Math.floor(Math.random()*1000),sellerId:s.id,seller:s.shop,sellerPhone:s.phone,category:d.category,place:d.place,name:d.name,desc:d.desc,price:Number(d.price),photo:'0% 0%',art:categoryArt(d.category),imageData,createdAt:new Date().toISOString(),status:'pending',featured:false,tag:'En attente de validation'};
    listings.unshift(p);write(STORE.listings,listings);form.reset();document.getElementById('productDialog').close();renderSellerWorkspace();renderAdmin();showToast('Produit transmis à l’administrateur pour validation.');
  });
  function compressImage(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=reject;reader.onload=()=>{const img=new Image();img.onerror=reject;img.onload=()=>{const scale=Math.min(1,1000/Math.max(img.width,img.height)),canvas=document.createElement('canvas');canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);resolve(canvas.toDataURL('image/jpeg',.78))};img.src=reader.result};reader.readAsDataURL(file)})}
  document.getElementById('productGrid').addEventListener('click',e=>{
    const report=e.target.closest('[data-report]'), order=e.target.closest('[data-order]');
    if(report){const p=allProducts.find(x=>String(x.id)===report.dataset.report);if(!p)return;const f=document.getElementById('reportForm');f.elements.productId.value=p.id;f.dataset.productName=p.name;document.getElementById('reportDialog').showModal()}
    if(order){const p=allProducts.find(x=>String(x.id)===order.dataset.order),phone=productPhone(p);if(phone){window.open(whatsappUrl(phone,`Bonjour, je souhaite acheter ${p.name} (${money(p.price)}).`),'_blank','noopener')}else showToast('Le vendeur doit renseigner un numéro WhatsApp ou téléphone.')}
  });
  document.getElementById('reportForm').addEventListener('submit',e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.currentTarget));reports.unshift({id:'SIG-'+Date.now(),productId:d.productId,productName:e.currentTarget.dataset.productName,reason:d.reason,details:d.details,status:'new',createdAt:new Date().toISOString()});write(STORE.reports,reports);e.currentTarget.reset();document.getElementById('reportDialog').close();showToast('Signalement transmis à la modération de démonstration.');});
  document.getElementById('adminContent').addEventListener('click',async e=>{
    const b=e.target.closest('[data-admin]');if(!b)return;if(!await authorizeAdmin())return;const id=b.dataset.id,action=b.dataset.admin;
    if(action==='approve-seller'){const s=sellerOf(id);if(s)s.status='approved'}
    if(action==='certify'){const s=sellerOf(id);if(s){s.certified=true;if(s.subscriptionStatus==='none')s.subscriptionStatus='none'}}
    if(action==='activate-plan'){const s=sellerOf(id);if(s&&s.certified){s.subscriptionStatus='active';listings.filter(p=>p.sellerId===s.id&&p.status==='published').forEach(p=>{p.featured=true;p.tag='Vendeur certifié · À la une'})}}
    if(action==='publish-product'){const p=listings.find(x=>String(x.id)===id),s=p&&sellerOf(p.sellerId);if(p&&s?.status==='approved'){p.status='published';p.featured=isPremium(s);p.tag=p.featured?'Vendeur certifié':'Produit local';if(!allProducts.some(x=>x.id===p.id))allProducts.push(p)}else showToast('Validez d’abord le vendeur puis soumettez à nouveau la fiche.')}
    if(action==='hide-product'){const p=listings.find(x=>String(x.id)===id);if(p)p.status='hidden'}
    if(action==='resolve-report'){const r=reports.find(x=>x.id===id);if(r)r.status='resolved'}
    if(action==='hide-report-product'){const p=listings.find(x=>String(x.id)===id);if(p)p.status='hidden';const report=reports.find(x=>String(x.productId)===id);if(report)report.status='resolved'}
    write(STORE.sellers,sellers);write(STORE.listings,listings);write(STORE.reports,reports);addStoredListings();renderAdmin();renderSellerWorkspace();render();
  });
  document.getElementById('checkoutDialog').addEventListener('close',()=>{if(checkoutForm.hidden){checkoutForm.hidden=false;document.getElementById('orderSuccess').hidden=true}});
  document.getElementById('sellerDialog').addEventListener('close',()=>sellerForm.reset());
  document.querySelectorAll('#productDialog,#sellerWorkspaceDialog,#reportDialog,#adminDialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d)d.close()}));
  addStoredListings(); render(); renderCart();
})();
