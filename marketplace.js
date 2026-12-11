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
  const localDemo = ['pascalchirac.github.io','localhost','127.0.0.1'].includes(location.hostname) || location.protocol==='file:';
  let demoAdminActive=false, buyerAccounts, commerce;
  const samplePhone='+22891958980';
  function validPhone(value){return /^\+?[\d\s().-]+$/.test(String(value).trim()) && /^\d{8,15}$/.test(normalizedPhone(value));}
  function matchesLogin(profile,input){
    const key=String(input||'').trim();
    return key.includes('@') ? !!profile.email && String(profile.email).trim().toLowerCase()===key.toLowerCase()
      : validPhone(key) && !!profile.phone && normalizedPhone(profile.phone)===normalizedPhone(key);
  }
  const shopKey=p=>p.sellerId||'sample:'+p.seller;
  function shopOf(p){const s=p.sellerId?sellerOf(p.sellerId):null;
    return {key:shopKey(p),name:s?.shop||p.seller,locality:s?.locality||p.place,story:s?.story,phone:s?.phone||p.sellerPhone||'',email:s?.email||'',
      sample:!p.sellerId,status:s?(s.certified?'Vendeur certifié dans la démo':'Vendeur validé dans la démo'):'Boutique fictive · catalogue de démonstration'};}
  function productPhoto(p){
    const alt=esc('Photo de '+p.name+', proposé par '+p.seller+' à '+(sellerLocalityOf(p)||'Togo'));
    if(p.sellerId&&!p.imageData&&!p.image)return '<span class="contact-pending">Photo non fournie</span>';
    if(p.imageData||p.image)return '<img class="product-photo uploaded-photo" src="'+esc(p.imageData||p.image)+'" alt="'+alt+'">';
    const [x,y]=String(p.photo||'0% 0%').split(' ').map(v=>parseFloat(v)||0);
    return '<img class="product-photo" src="'+esc(productSheet)+'" alt="'+alt+'" style="left:-'+esc(x*3)+'%;top:-'+esc(y)+'%">';
  }
  function recordView(p){const key='maplenou-views-v1-'+p.id;write(key,(Number(read(key,0))||0)+1);}
  function viewCount(p){return Number(read('maplenou-views-v1-'+p.id,0))||0;}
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
  function productPhone(p) { return p.sellerId ? sellerOf(p.sellerId)?.phone || p?.sellerPhone || '' : p?.sellerPhone || ''; }
  function sellerLocalityOf(p) { return (p?.sellerId && sellerOf(p.sellerId)?.locality) || p?.sellerLocality || p?.place || ''; }
  function sellerPasswordSalt() { return Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join(''); }
  async function sellerPasswordHash(password,salt) { const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(salt+':'+password)); return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join(''); }
  function isPremium(s) { return !!(s && s.certified && s.subscriptionStatus === 'active'); }
  function dailyCount(sellerId) {
    const today = isoDay(Date.now());
    return listings.filter(p => p.sellerId === sellerId && isoDay(p.createdAt) === today).length;
  }
  function escapeOrderMessage(name, phone, area, items, mode) {
    return `Bonjour, je souhaite commander sur Maplenou.\nClient : ${name}\nTéléphone : ${phone}\nVille/quartier : ${area}\nRéception : ${mode}\n\n${items.map(x => `• ${x.product.name} × ${x.qty} — ${money(x.product.price * x.qty)}`).join('\n')}`;
  }
  function statusLabel(value) {
    return ({pending:'À examiner',approved:'Validé',rejected:'Rejeté',active:'Actif',requested:'Demande reçue',published:'Validé / Publié',hidden:'Rejeté',new:'Nouveau',resolved:'Traité',none:'Aucun'}[value] || 'À examiner');
  }
  async function authorizeAdmin() {
    try {
      const response = await fetch('/api/admin/session', {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { Accept: 'application/json' }
      });
      if (response.status === 401) {
        window.location.assign('/signin-with-chatgpt?return_to=%2F');
        return false;
      }
      if (response.status === 403) {
        showToast('Accès administrateur refusé pour ce compte.');
        return false;
      }
      if (!response.ok) {
        showToast('Le service de vérification administrateur est indisponible.');
        return false;
      }
      return true;
    } catch {
      showToast('Impossible de joindre le service de vérification. Réessayez plus tard.');
      return false;
    }
  }

  let renderAdmin = () => {};

  function renderSellerWorkspace() {
    const s = sellerOf(currentSeller);
    if (!s) { currentSeller = null; write(STORE.currentSeller, null); document.getElementById('sellerWorkspaceBody').innerHTML = '<p>Inscrivez votre activité pour ouvrir votre espace vendeur.</p>'; return; }
    const count = dailyCount(s.id), premium = isPremium(s), remaining = premium ? 'Sans limite journalière' : `${Math.max(0,3-count)} annonce(s) gratuite(s) restante(s) aujourd’hui`;
    const myListings = listings.filter(p => p.sellerId === s.id);
    const publishedCount = myListings.filter(p => p.status === 'published').length;
    const pendingCount = myListings.filter(p => p.status === 'pending').length;
    const initials = (s.name || s.shop || 'V').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
    const firstName = (s.name || s.shop || 'vendeur').trim().split(/\s+/)[0];
    const listingCards = myListings.length ? `<div class="seller-table-wrap"><table class="seller-table"><thead><tr><th>Article</th><th>Prix</th><th>Stock</th><th>Vues</th><th>Modération</th></tr></thead><tbody>${myListings.map(p=>`<tr><td><div class="stock-photo">${p.imageData||p.image?`<img src="${esc(p.imageData||p.image)}" alt="Photo de ${esc(p.name)}">`:''}${esc(p.name)}</div></td><td>${esc(money(p.price))}</td><td>${esc(Number(p.stock)||0)}</td><td>${esc(viewCount(p))}</td><td>${esc(statusLabel(p.status))}</td></tr>`).join('')}</tbody></table></div>`:'<p>Votre boutique ne contient encore aucun article.</p>';
    document.getElementById('sellerWorkspaceBody').innerHTML = `<main class="seller-dashboard">
      <section class="seller-dashboard-hero"><div class="seller-avatar" aria-hidden="true">${esc(initials)}</div><div class="seller-welcome"><span class="seller-session-pill"><i aria-hidden="true"></i> Connecté en tant que vendeur</span><h3>Bonjour ${esc(firstName)}</h3><p>${esc(s.shop)} <span>·</span> ${esc(s.locality || 'Localité non renseignée')}</p></div><button class="btn seller-add-product" id="addProductOpen" ${s.status==='rejected'?'disabled':''}>＋ Ajouter un article</button></section>
      <section class="seller-profile-strip"><div><small>STATUT DE MON PROFIL</small><strong class="seller-account-state ${esc(s.status)}">${statusLabel(s.status)}</strong></div><div><small>CERTIFICATION</small><strong>${s.certified?'Certifiée':s.certificationStatus==='requested'?'Demandée':'Non demandée'}</strong></div><div><small>ABONNEMENT</small><strong>${statusLabel(s.subscriptionStatus)}</strong></div><p>Les certifications et abonnements sont simulés dans cette maquette de projet universitaire.</p></section>
      <section class="seller-metrics" aria-label="Résumé de mon activité"><article><span>Articles publiés</span><strong>${publishedCount}</strong><small>Visibles sur le marché</small></article><article><span>En modération</span><strong>${pendingCount}</strong><small>En attente de validation</small></article><article class="quota"><span>Quota aujourd’hui</span><strong>${premium?'∞':`${Math.max(0,3-count)} / 3`}</strong><small>${remaining}</small></article></section>
      <section class="seller-plan-note"><p>Certification et abonnement de démonstration.</p>
        ${!s.certified&&s.certificationStatus!=='requested'&&s.status!=='rejected'?'<button class="mini-action" id="certRequest">Demander la certification</button>':''}
        ${s.certified&&!['requested','active'].includes(s.subscriptionStatus)?'<button class="mini-action" id="planRequest">Demander l’abonnement</button>':''}
        ${!premium&&count>=3?'<p>Limite de trois publications gratuites atteinte pour aujourd’hui.</p>':''}</section>
      <section class="seller-listings-section"><div class="seller-section-heading"><div><span>MA BOUTIQUE</span><h3>Mes articles</h3><p>Suivez les annonces publiées et celles qui attendent la modération.</p></div><strong>${myListings.length} article(s)</strong></div>${listingCards}</section>
      ${commerce?.sellerInbox(s.id)||''}
      <footer class="seller-dashboard-footer"><span>Connecté comme <b>${esc(s.name)}</b> · ${esc(s.phone)}</span><button class="report-link" id="sellerSignOut">Changer de profil / Se déconnecter</button></footer>
    </main>`;
  }
  function addStoredListings() {
    const hidden=new Set(read('maplenou-hidden-samples',[]).map(String));
    const active=listings.filter(p=>p.status==='published' && sellerOf(p.sellerId)?.status==='approved');
    allProducts.splice(0,allProducts.length,...originalProducts.filter(p=>!hidden.has(String(p.id))),...active);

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

  const dialogs = `<dialog id="productDialog"><div class="modal-head"><h2>Ajouter un produit</h2><button class="close" data-close="productDialog" aria-label="Fermer">×</button></div><form class="form" id="productForm"><div class="field"><label for="productName">Nom du produit</label><input id="productName" name="name" required maxlength="80"></div><div class="field"><label for="productCategory">Catégorie</label><select id="productCategory" name="category" required><option>Alimentation</option><option>Beauté & soin</option><option>Mode & textile</option><option>Maison & artisanat</option><option>Boissons</option></select></div><div class="field"><label for="productPrice">Prix en FCFA</label><input id="productPrice" name="price" type="number" min="1" required></div><div class="field"><label for="productPlace">Ville / localité</label><input id="productPlace" name="place" required maxlength="60"></div><div class="field"><label for="productDesc">Description</label><textarea id="productDesc" name="desc" required maxlength="500"></textarea></div><div class="field"><label for="productImage">Photo du produit</label><input id="productImage" name="image" type="file" accept="image/*"><small>Image compressée pour la démonstration dans ce navigateur.</small></div><p class="form-note">Chaque vendeur gratuit peut soumettre 3 fiches par jour. Les fiches restent en attente jusqu’à la validation de l’administrateur.</p><button class="btn" type="submit">Soumettre à la modération</button></form></dialog>
    <dialog id="sellerWorkspaceDialog"><div class="modal-head"><h2>Mon espace vendeur</h2><button class="close" data-close="sellerWorkspaceDialog" aria-label="Fermer">×</button></div><div id="sellerWorkspaceBody"></div></dialog>
    <dialog id="reportDialog"><div class="modal-head"><h2>Signaler une annonce</h2><button class="close" data-close="reportDialog" aria-label="Fermer">×</button></div><form class="form" id="reportForm"><input type="hidden" name="productId"><div class="field"><label for="reportReason">Motif</label><select id="reportReason" name="reason"><option>Informations trompeuses</option><option>Prix incohérent</option><option>Produit potentiellement interdit</option><option>Suspicion d’arnaque</option><option>Autre incohérence</option></select></div><div class="field"><label for="reportDetails">Détails (facultatif)</label><textarea id="reportDetails" name="details" maxlength="500"></textarea></div><p class="form-note">Le signalement sera visible dans l’espace de modération de cette maquette.</p><button class="btn" type="submit">Envoyer le signalement</button></form></dialog>
    <dialog id="adminDialog"><div class="modal-head"><h2>Modération Maplenou</h2><button class="close" data-close="adminDialog" aria-label="Fermer">×</button></div><div class="admin-content" id="adminContent"></div></dialog>`;
  const sellerLoginMarkup='<dialog id="sellerLoginDialog" aria-labelledby="sellerLoginTitle"><div class="modal-head"><h2 id="sellerLoginTitle">Espace vendeur</h2><button class="close" data-close="sellerLoginDialog" aria-label="Fermer">×</button></div><form class="form" id="sellerLoginForm"><p class="form-note">Retrouvez votre profil avec l’e-mail ou le téléphone et le mot de passe créés à l’inscription. Les profils de cette maquette restent dans ce navigateur.</p><div class="field"><label for="sellerLoginPhone">E-mail ou téléphone</label><input id="sellerLoginPhone" name="identifier" type="text" required autocomplete="username"></div><div class="field"><label for="sellerLoginPassword">Mot de passe</label><input id="sellerLoginPassword" name="password" type="password" required autocomplete="current-password"></div><p id="sellerLoginFeedback" class="form-note" aria-live="polite"></p><button class="btn" type="submit">Se connecter</button><button class="report-link" type="button" id="sellerFirstAccessOpen">Première connexion ou ancien profil</button><button class="report-link" type="button" id="sellerLoginRegister">Créer un compte vendeur</button></form><form class="form" id="sellerFirstAccessForm" hidden><h3>Activer l’accès à un profil existant</h3><p class="prototype-note">Cette option associe un mot de passe au profil déjà enregistré sur cet appareil. Elle ne vérifie pas l’identité auprès d’un serveur.</p><div class="field"><label for="sellerFirstPhone">Téléphone du profil existant</label><input id="sellerFirstPhone" name="phone" type="tel" required autocomplete="tel"></div><div class="field"><label for="sellerFirstPassword">Nouveau mot de passe (8 caractères minimum)</label><input id="sellerFirstPassword" name="password" type="password" required minlength="8" autocomplete="new-password"></div><div class="field"><label for="sellerFirstConfirm">Confirmer le mot de passe</label><input id="sellerFirstConfirm" name="passwordConfirm" type="password" required minlength="8" autocomplete="new-password"></div><p id="sellerFirstFeedback" class="form-note" aria-live="polite"></p><button class="btn" type="submit">Enregistrer mon accès vendeur</button><button class="report-link" type="button" id="sellerBackToLogin">Retour à la connexion</button></form></dialog>'; document.getElementById('toast').insertAdjacentHTML('beforebegin', dialogs+sellerLoginMarkup);
  const sellerDashboardStyle=document.createElement('style');sellerDashboardStyle.textContent=`.seller-login-quick.is-seller-connected{display:flex;align-items:center;gap:9px;text-align:left;padding:8px 13px;border-radius:14px;background:#eff8f0;color:#185b36;border:1px solid #cfe8d5}.seller-nav-dot,.seller-session-pill i{display:inline-block;width:9px;height:9px;border-radius:50%;background:#27a464;box-shadow:0 0 0 4px #dff2e5}.seller-nav-copy{display:grid;gap:2px}.seller-nav-copy small{max-width:145px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;color:#52745d}.seller-dashboard{display:grid;gap:20px;padding:4px 2px 8px}.seller-dashboard-hero{display:flex;align-items:center;gap:16px;padding:22px;border-radius:20px;background:linear-gradient(120deg,#143c2b,#246247);color:white}.seller-avatar{display:grid;place-items:center;flex:0 0 58px;width:58px;height:58px;border-radius:18px;background:#ffffff24;font-weight:800;font-size:20px}.seller-welcome{flex:1}.seller-session-pill{display:inline-flex;align-items:center;gap:9px;padding:6px 10px;border-radius:99px;background:#ffffff18;font-size:12px}.seller-welcome h3{margin:12px 0 4px;font-size:24px}.seller-welcome p{margin:0;color:#d6eadc}.seller-add-product{white-space:nowrap;background:#e9b94e;color:#242411}.seller-profile-strip{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;padding:16px;border:1px solid #e5e8df;border-radius:16px;background:#fbfcf8}.seller-profile-strip>div{display:grid;gap:6px}.seller-profile-strip small,.seller-section-heading>div>span{font-size:10px;letter-spacing:.09em;color:#718077}.seller-profile-strip strong{font-size:14px;color:#253a2d}.seller-profile-strip p{grid-column:1/-1;margin:0;font-size:12px;color:#718077}.seller-account-state.pending{color:#9c6b13}.seller-account-state.approved{color:#207346}.seller-account-state.rejected{color:#b23d36}.seller-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.seller-metrics article{display:grid;gap:7px;padding:16px;border:1px solid #e6e9e1;border-radius:16px;background:#fff}.seller-metrics article>span,.seller-metrics small{font-size:12px;color:#6c776f}.seller-metrics article>strong{font-size:28px;color:#1e4832}.seller-metrics .quota{background:#fff8e9;border-color:#f2e2bd}.seller-plan-note{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:14px 16px;border-radius:14px;background:#f3f7f1}.seller-plan-note p{margin:0}.seller-listings-section{display:grid;gap:14px}.seller-section-heading{display:flex;align-items:end;justify-content:space-between;gap:12px}.seller-section-heading h3{margin:4px 0;font-size:20px}.seller-section-heading p{margin:0;font-size:13px;color:#718077}.seller-section-heading>strong{padding:7px 11px;border-radius:99px;background:#f1f4ef;font-size:12px}.seller-listing-grid{display:grid;gap:10px}.seller-listing-card{display:flex;align-items:center;gap:14px;padding:12px;border:1px solid #e8ebe5;border-radius:15px;background:white}.seller-listing-photo{flex:0 0 66px;width:66px;height:66px;overflow:hidden;border-radius:12px;background:#f1f3ee;display:grid;place-items:center;color:#79857b}.seller-listing-photo img{width:100%;height:100%;object-fit:cover}.seller-listing-info{min-width:0;flex:1}.seller-listing-title{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.seller-listing-title h4{margin:0;font-size:15px}.seller-listing-state{padding:4px 8px;border-radius:99px;background:#fff4dc;color:#886111;font-size:11px}.seller-listing-state.published{background:#e9f5ec;color:#247342}.seller-listing-info p{margin:6px 0;font-size:13px;color:#4f6154}.seller-listing-info small{font-size:11px;color:#758078}.seller-empty-state{padding:28px 18px;text-align:center;border:1px dashed #cfd8cd;border-radius:16px;background:#fafbf8}.seller-empty-state>span{font-size:30px;color:#2d7748}.seller-empty-state h4{margin:8px 0}.seller-empty-state p{margin:0;color:#718077;font-size:13px}.seller-dashboard-footer{display:flex;justify-content:space-between;align-items:center;gap:12px;padding-top:12px;border-top:1px solid #e8ebe5;font-size:12px;color:#68776d}.seller-dashboard-footer .report-link{margin:0}@media(max-width:620px){.seller-dashboard{gap:14px}.seller-dashboard-hero{flex-wrap:wrap;padding:17px}.seller-welcome{min-width:calc(100% - 80px)}.seller-welcome h3{font-size:20px}.seller-add-product{width:100%}.seller-profile-strip,.seller-metrics{grid-template-columns:1fr}.seller-profile-strip p{grid-column:1}.seller-plan-note,.seller-dashboard-footer{align-items:flex-start;flex-direction:column}.seller-section-heading{align-items:flex-start}.seller-listing-card{align-items:flex-start}.seller-login-quick.is-seller-connected{padding:7px 9px}.seller-nav-copy small{max-width:95px}}`;
document.head.appendChild(sellerDashboardStyle); 
  document.querySelectorAll('#productDialog [data-close],#sellerWorkspaceDialog [data-close],#reportDialog [data-close],#adminDialog [data-close],#sellerLoginDialog [data-close]').forEach(b=>b.addEventListener('click',()=>document.getElementById(b.dataset.close).close()));
  document.querySelector('.seller-panel p').textContent = 'Inscrivez votre activité, ajoutez vos produits et gérez vos annonces. 3 soumissions gratuites par jour ; après certification et abonnement confirmé, vos limites sont levées et vos produits peuvent être mis en avant.';
  document.querySelector('.steps-grid .step:nth-child(2) p').textContent = 'Ajoutez vos produits au panier et commandez sans créer de compte, par WhatsApp ou par appel si le vendeur a renseigné son numéro.';
  document.querySelector('.footer-links').insertAdjacentHTML('beforeend','<button class="footer-button" id="accountHubFooter">Mon compte / espace vendeur</button><button class="footer-button" id="adminOpen">Administration</button>');
  document.querySelector('#checkoutForm .form-note').textContent = 'Aucun compte acheteur n’est nécessaire. Après validation, choisissez le vendeur à contacter par WhatsApp ou téléphone. Aucun paiement n’est effectué sur cette maquette.';
  document.querySelector('#checkoutForm button[type="submit"]').textContent = 'Préparer ma commande';
  document.querySelector('#cartDrawer .cart-total small').textContent = 'Un panier et un ticket par boutique.';
  document.querySelector('.demo-note')?.classList.add('prototype-note');
  document.querySelector('.demonstration-note')?.classList.add('prototype-note');
  document.querySelector('.demo-warning')?.classList.add('prototype-note');
  const sellerFormOld = document.getElementById('sellerForm');
  const sellerForm = sellerFormOld.cloneNode(true); sellerFormOld.replaceWith(sellerForm); sellerForm.querySelector('#sellerPhone').closest('.field').insertAdjacentHTML('afterend','<div class="field"><label for="sellerLocality">Ville / localité du vendeur</label><input id="sellerLocality" name="locality" maxlength="60" placeholder="Ex. Lomé, Kpalimé, Kara"><small>Cette localité aidera les acheteurs à repérer votre activité.</small></div><div class="field"><label for="sellerPassword">Mot de passe vendeur (8 caractères minimum)</label><input id="sellerPassword" name="password" type="password" required minlength="8" autocomplete="new-password"></div><div class="field"><label for="sellerPasswordConfirm">Confirmer le mot de passe</label><input id="sellerPasswordConfirm" name="passwordConfirm" type="password" required minlength="8" autocomplete="new-password"></div>');
  sellerForm.querySelector('.form-note').textContent = 'Inscription de démonstration : profil et accès enregistrés uniquement dans ce navigateur ; aucune authentification serveur n’est assurée.';
  sellerForm.querySelector('button[type="submit"]').textContent = 'Créer mon profil vendeur';
  sellerForm.addEventListener('submit', async e => {
    e.preventDefault(); const d=Object.fromEntries(new FormData(sellerForm));
    const email=String(d.email||'').trim().toLowerCase(),phone=String(d.phone||'').trim();
    if((!email&&!phone)||(phone&&!validPhone(phone))){showToast('Renseignez un e-mail ou un téléphone valide.');return;}
    if(!d.password || d.password.length<8 || d.password!==d.passwordConfirm){showToast('Confirmez votre mot de passe de huit caractères minimum.');return;}
    const passwordSalt=sellerPasswordSalt(),passwordHash=await sellerPasswordHash(d.password,passwordSalt);
    sellers=read(STORE.sellers);
    if(sellers.some(s=>(email&&matchesLogin(s,email))||(phone&&matchesLogin(s,phone)))){showToast('Ce téléphone ou cet e-mail est déjà associé à un compte vendeur.');return;}
    const s={id:'VEN-'+crypto.randomUUID(),shop:d.shop,name:d.name,phone,email,passwordSalt,passwordHash,locality:d.locality||'',category:d.category,story:d.story,cfeNumber:d.cfeNumber||'',nif:d.nif||'',atnCert:d.atnCert||'',formalizationHelp:!!d.formalizationHelp,status:'pending',certified:false,subscriptionStatus:'none',createdAt:new Date().toISOString()};
    if(!write(STORE.sellers,[s,...sellers]))return;sellers.unshift(s);currentSeller=s.id;write(STORE.currentSeller,currentSeller);syncSellerLoginButton();window.dispatchEvent(new Event('maplenou:seller-session'));
    document.getElementById('sellerDialog').close(); renderSellerWorkspace(); document.getElementById('sellerWorkspaceDialog').showModal(); showToast('Profil vendeur créé dans cette démonstration.');
  });
  const checkoutOld=document.getElementById('checkoutForm'), checkoutForm=checkoutOld.cloneNode(true); checkoutOld.replaceWith(checkoutForm);
  const consent=document.createElement('label');consent.className='consent-line';consent.style.cssText='display:flex;gap:9px;align-items:flex-start;font-size:13px;line-height:1.45;margin:12px 0';consent.innerHTML='<input type="checkbox" name="shareConsent" style="width:auto;margin:4px 0 0"> J’accepte que mon nom, mon téléphone, ma localité et le contenu de la commande soient inclus dans le message WhatsApp que je choisirai d’envoyer au vendeur.';checkoutForm.insertBefore(consent,checkoutForm.querySelector('button[type="submit"]'));
  document.getElementById('sellerOpen').addEventListener('click',()=>{if(currentSeller && sellerOf(currentSeller)){renderSellerWorkspace();document.getElementById('sellerWorkspaceDialog').showModal()}else document.getElementById('sellerDialog').showModal()});
  function syncSellerLoginButton(){const button=document.getElementById('sellerLoginOpen');const seller=currentSeller&&sellerOf(currentSeller);if(button){button.innerHTML=seller?`<span class="seller-nav-dot" aria-hidden="true"></span><span class="seller-nav-copy"><b>Connecté vendeur</b><small>${esc(seller.shop)}</small></span>`:'Connexion vendeur';button.setAttribute('aria-label',seller?`Espace vendeur de ${seller.shop}`:'Se connecter à l’espace vendeur');button.classList.toggle('is-seller-connected',!!seller)}}
function openSellerAccess(){if(currentSeller&&sellerOf(currentSeller)){renderSellerWorkspace();document.getElementById('sellerWorkspaceDialog').showModal();return}document.getElementById('sellerLoginForm').hidden=false;document.getElementById('sellerFirstAccessForm').hidden=true;document.getElementById('sellerLoginFeedback').textContent='';document.getElementById('sellerLoginDialog').showModal()}
const sellerLoginForm=document.getElementById('sellerLoginForm'),sellerFirstAccessForm=document.getElementById('sellerFirstAccessForm'),sellerLoginDialog=document.getElementById('sellerLoginDialog');


document.getElementById('sellerLoginRegister').addEventListener('click',()=>{sellerLoginDialog.close();document.getElementById('sellerDialog').showModal()});
document.getElementById('sellerFirstAccessOpen').addEventListener('click',()=>{sellerLoginForm.hidden=true;sellerFirstAccessForm.hidden=false;document.getElementById('sellerFirstPhone').value=document.getElementById('sellerLoginPhone').value;document.getElementById('sellerFirstFeedback').textContent=''});
document.getElementById('sellerBackToLogin').addEventListener('click',()=>{sellerFirstAccessForm.hidden=true;sellerLoginForm.hidden=false});
sellerLoginForm.addEventListener('submit',async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(sellerLoginForm));sellers=read(STORE.sellers);const s=sellers.find(x=>matchesLogin(x,d.identifier));const feedback=document.getElementById('sellerLoginFeedback');if(!s){feedback.textContent='Aucun profil vendeur correspondant à cet identifiant dans ce navigateur.';return}if(!s.passwordHash||!s.passwordSalt){feedback.textContent='Ce profil ancien doit activer son accès local une première fois.';sellerLoginForm.hidden=true;sellerFirstAccessForm.hidden=false;document.getElementById('sellerFirstPhone').value=s.phone||'';return}const hash=await sellerPasswordHash(d.password,s.passwordSalt);if(hash!==s.passwordHash){feedback.textContent='Identifiant ou mot de passe incorrect.';return}currentSeller=s.id;write(STORE.currentSeller,currentSeller);sellerLoginForm.reset();sellerLoginDialog.close();syncSellerLoginButton();window.dispatchEvent(new Event('maplenou:seller-session'));renderSellerWorkspace();document.getElementById('sellerWorkspaceDialog').showModal()});
sellerFirstAccessForm.addEventListener('submit',async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(sellerFirstAccessForm));const feedback=document.getElementById('sellerFirstFeedback');if(d.password.length<8||d.password!==d.passwordConfirm){feedback.textContent='Le mot de passe doit contenir au moins 8 caractères et les saisies doivent correspondre.';return}if(!validPhone(d.phone)){feedback.textContent="Indiquez le téléphone de l’ancien profil.";return;}const matches=sellers.filter(x=>normalizedPhone(x.phone)===normalizedPhone(d.phone)).sort((a,b)=>(b.status==='approved')-(a.status==='approved'));const seller=matches[0];if(!seller){feedback.textContent='Aucun profil existant avec ce téléphone dans ce navigateur.';return}if(seller.passwordHash||seller.passwordSalt){feedback.textContent="Ce profil dispose déjà d’un mot de passe. Utilisez la connexion.";return;}seller.passwordSalt=sellerPasswordSalt();seller.passwordHash=await sellerPasswordHash(d.password,seller.passwordSalt);write(STORE.sellers,sellers);currentSeller=seller.id;write(STORE.currentSeller,currentSeller);sellerLoginDialog.close();syncSellerLoginButton();window.dispatchEvent(new Event('maplenou:seller-session'));renderSellerWorkspace();document.getElementById('sellerWorkspaceDialog').showModal()});
syncSellerLoginButton();

  const adminDialog=document.getElementById('adminDialog'),demoLogin=document.getElementById('demoAdminDialog');
  function openModeration(){renderAdmin();adminDialog.showModal();}
  const canModerate=()=>localDemo?demoAdminActive:authorizeAdmin();
  document.getElementById('adminOpen').addEventListener('click',async()=>{
    if(localDemo){document.getElementById('demoAdminForm').reset();document.getElementById('demoAdminError').textContent='';demoLogin.showModal();}
    else if(await authorizeAdmin())openModeration();
  });
  document.getElementById('demoAdminForm').onsubmit=e=>{
    e.preventDefault();const f=e.currentTarget.elements;
    if(!localDemo || f.login.value!=='admin' || f.password.value!=='admin'){document.getElementById('demoAdminError').textContent='Identifiant ou mot de passe incorrect.';return;}
    e.currentTarget.reset();demoAdminActive=true;demoLogin.close();openModeration();
  };
  adminDialog.addEventListener('close',()=>{demoAdminActive=false;document.getElementById('adminContent').replaceChildren();});
  document.getElementById('sellerWorkspaceBody').addEventListener('click',e=>{
    if(e.target.id==='addProductOpen') document.getElementById('productDialog').showModal();
    if(e.target.id==='sellerSignOut'){currentSeller=null;write(STORE.currentSeller,null);document.getElementById('sellerWorkspaceDialog').close();syncSellerLoginButton();window.dispatchEvent(new Event('maplenou:seller-session'));showToast('Profil vendeur déconnecté de cette démonstration.');}
    if(e.target.id==='certRequest'){const s=sellerOf(currentSeller);if(!s||s.status==='rejected')return;s.certificationStatus='requested';write(STORE.sellers,sellers);renderSellerWorkspace();return;}
    if(e.target.id==='planRequest'){const s=sellerOf(currentSeller);if(!s?.certified){showToast('La certification doit être validée avant l’abonnement.');return}s.subscriptionStatus='requested';write(STORE.sellers,sellers);renderSellerWorkspace();showToast('Demande d’abonnement ajoutée à la modération.');}
  });
  document.getElementById('productForm').addEventListener('submit',async e=>{
    e.preventDefault(); const form=e.currentTarget; const s=sellerOf(currentSeller); if(!s){showToast('Inscrivez d’abord votre activité.');return}
    if(s.status==='rejected'){showToast('Votre profil doit être validé avant de soumettre un produit.');return}
    if(!isPremium(s)&&dailyCount(s.id)>=3){showToast('Limite de 3 produits gratuits atteinte aujourd’hui.');return}
    const d=Object.fromEntries(new FormData(e.currentTarget));let imageData='';const file=document.getElementById('productImage').files[0];
    if(file){if(!file.type.startsWith('image/')){showToast('Choisissez une image valide.');return}if(file.size>12*1024*1024){showToast('La photo doit faire moins de 12 Mo.');return}try{imageData=await compressImage(file)}catch{showToast('Impossible de lire cette photo.');return}}
    const p={id:Date.now()+Math.floor(Math.random()*1000),sellerId:s.id,seller:s.shop,sellerPhone:s.phone,category:d.category,place:d.place,region:d.region,origin:d.origin,producer:d.producer,stock:Number(d.stock||0),name:d.name,desc:d.desc,price:Number(d.price),photo:'0% 0%',art:categoryArt(d.category),imageData,createdAt:new Date().toISOString(),status:'pending',featured:false,tag:'En attente de validation'};
    listings=read(STORE.listings);if(!isPremium(s)&&dailyCount(s.id)>=3){showToast('Limite de trois publications gratuites atteinte.');return;}
    if(!write(STORE.listings,[p,...listings]))return;listings.unshift(p);form.reset();document.getElementById('productDialog').close();renderSellerWorkspace();renderAdmin();showToast('Produit transmis pour validation.');
  });
  function compressImage(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=reject;reader.onload=()=>{const img=new Image();img.onerror=reject;img.onload=()=>{const scale=Math.min(1,1000/Math.max(img.width,img.height)),canvas=document.createElement('canvas');canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);resolve(canvas.toDataURL('image/jpeg',.78))};img.src=reader.result};reader.readAsDataURL(file)})}
  document.getElementById('productGrid').addEventListener('click',e=>{
    const report=e.target.closest('[data-report]'), order=e.target.closest('[data-order]');
    if(report){const p=allProducts.find(x=>String(x.id)===report.dataset.report);if(!p)return;const f=document.getElementById('reportForm');f.elements.productId.value=p.id;f.dataset.productName=p.name;document.getElementById('reportDialog').showModal()}
    if(order){const p=allProducts.find(x=>String(x.id)===order.dataset.order),phone=productPhone(p);if(phone){window.open(whatsappUrl(phone,`Bonjour, je souhaite acheter ${p.name} (${money(p.price)}).`),'_blank','noopener')}else showToast('Le vendeur doit renseigner un numéro WhatsApp ou téléphone.')}
  });
  document.getElementById('reportForm').addEventListener('submit',e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.currentTarget));reports=read(STORE.reports);reports.unshift({id:'SIG-'+crypto.randomUUID(),productId:d.productId,productName:e.currentTarget.dataset.productName,reason:d.reason,details:d.details,status:'new',createdAt:new Date().toISOString()});write(STORE.reports,reports);e.currentTarget.reset();document.getElementById('reportDialog').close();showToast('Signalement transmis à la modération de démonstration.');});
  document.getElementById('adminContent').addEventListener('click',async e=>{
    const b=e.target.closest('[data-admin]');if(!b)return;if(!await canModerate())return;const id=b.dataset.id,action=b.dataset.admin;
    sellers=read(STORE.sellers);listings=read(STORE.listings);reports=read(STORE.reports);
    if(action==='approve-seller'){const s=sellerOf(id);if(s)s.status='approved'}
    if(action==='reject-seller'){
      const s=sellerOf(id);
      if(s){
        s.status='rejected';s.certified=false;s.subscriptionStatus='none';s.certificationStatus='none';
        for(const p of listings.filter(row=>row.sellerId===id&&row.status==='published')){p.status='pending';p.featured=false;p.tag='En attente de validation';}
      }
    }
    if(action==='certify'){const s=sellerOf(id);if(s?.status==='approved' && s.certificationStatus==='requested'){s.certified=true;s.certificationStatus='approved';}}
    if(action==='activate-plan'){const s=sellerOf(id);if(s&&s.certified){s.subscriptionStatus='active';listings.filter(p=>p.sellerId===s.id&&p.status==='published').forEach(p=>{p.featured=true;p.tag='Vendeur certifié · À la une'})}}
    if(action==='certify-origin'){const p=listings.find(x=>String(x.id)===id);if(p?.status==='pending'&&p.origin)p.originCertified=true;}
    if(action==='publish-product'){const p=listings.find(x=>String(x.id)===id),s=p&&sellerOf(p.sellerId);if(p&&s?.status==='approved'){p.status='published';p.featured=isPremium(s);p.tag=p.featured?'Vendeur certifié':'Produit local';if(!allProducts.some(x=>x.id===p.id))allProducts.push(p)}else showToast('Validez d’abord le vendeur puis soumettez à nouveau la fiche.')}
    if(action==='hide-product'){const p=listings.find(x=>String(x.id)===id);if(p)p.status='rejected'}
    if(action==='resolve-report'){const r=reports.find(x=>x.id===id);if(r)r.status='resolved'}
    if(action==='hide-report-product'){const p=listings.find(x=>String(x.id)===id);if(p)p.status='hidden';else if(originalProducts.some(x=>String(x.id)===id))write('maplenou-hidden-samples',[...new Set([...read('maplenou-hidden-samples',[]),id])]);const r=reports.find(x=>x.id===b.dataset.reportId);if(r)r.status='resolved';}
    write(STORE.sellers,sellers);write(STORE.listings,listings);write(STORE.reports,reports);addStoredListings();renderAdmin();if(currentSeller)renderSellerWorkspace();render();renderCart();
  });
  document.getElementById('checkoutDialog').addEventListener('close',()=>{if(checkoutForm.hidden){checkoutForm.hidden=false;checkoutForm.reset();document.getElementById('orderSuccess').replaceChildren();document.getElementById('orderSuccess').hidden=true;}});
  document.getElementById('sellerDialog').addEventListener('close',()=>sellerForm.reset());
  document.querySelectorAll('#productDialog,#sellerWorkspaceDialog,#reportDialog,#adminDialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d)d.close()}));
  addStoredListings(); render(); renderCart();
  // Maplenou demonstration enhancements
  (function(){
    const geo = {
      "Kovié":{region:"Maritime",prefecture:"Zio"},"Lomé":{region:"Maritime",prefecture:"Golfe"},
      "Tsévié":{region:"Maritime",prefecture:"Zio"},"Kpalimé":{region:"Plateaux",prefecture:"Kloto"},
      "Agou":{region:"Plateaux",prefecture:"Agou"},"Atakpamé":{region:"Plateaux",prefecture:"Ogou"},
      "Sokodé":{region:"Centrale",prefecture:"Tchaoudjo"},"Kara":{region:"Kara",prefecture:"Kozah"},
      "Dapaong":{region:"Savanes",prefecture:"Tône"}
    };
    function regionOf(p){return p.region || (geo[p.place]||{}).region || ""}
    originalProducts.forEach(p=>{p.sellerPhone=samplePhone;});
    products.forEach(function(p){
      const place=geo[p.place]||{};
      if(!p.region)p.region=place.region||"";
      if(!p.prefecture)p.prefecture=place.prefecture||"";
      if(!p.origin)p.origin="Origine de démonstration à confirmer — "+(p.place||"Togo");
      if(!p.producer)p.producer=p.seller||"Producteur de démonstration";
      if(typeof p.stock!=="number")p.stock=20;
    });
    const style=document.createElement("style");
    style.textContent=".verify-badges{display:flex;flex-wrap:wrap;gap:5px;position:absolute;top:42px;left:10px;z-index:3}.verify-badge{display:inline-flex;align-items:center;gap:4px;background:#e9f6ee;color:#145b36;border:1px solid #9ed1ad;border-radius:999px;padding:5px 8px;font-size:10px;font-weight:800}.verify-badge.origin{background:#fff2d8;color:#7b4c08;border-color:#ebc16e}.product-trace{display:grid;gap:3px;margin:8px 0;color:#56655c;font-size:11px}.stock-state{font-size:11px;font-weight:750;color:#286646;margin:4px 0}.stock-state.low{color:#9a5900}.stock-state.out{color:#a32626}.geo-filters{display:flex;gap:7px;flex-wrap:wrap}.legal-dialog{width:min(720px,94vw);max-height:86vh;overflow:auto;border:0;border-radius:18px;padding:22px;box-shadow:0 18px 60px #102a2240}.legal-dialog::backdrop{background:#102a2288}.legal-dialog h3{margin:18px 0 6px}.legal-dialog p,.legal-dialog li{line-height:1.55}.legal-dialog a{color:#176b48}.demo-reset{opacity:.85}.kyc-note{border-left:3px solid #d7b25c;padding:8px 10px;background:#fbf7ec;font-size:12px}.receipt-card{background:#f7f5ed;border:1px solid #ddd7c7;border-radius:12px;padding:14px;margin:12px 0}.receipt-card strong{color:#1a6546}.seller-verified{font-size:11px;color:#145b36;font-weight:800}";
    document.head.appendChild(style);
    const sellerLinks='<div class="kyc-links"><a href="https://service-public.gouv.tg/service/62197bd433c0179346497cd0/creation-dissolution/creer-une-entreprise-personne-physique-entreprise-individuelle" target="_blank" rel="noopener">Formaliser une entreprise individuelle (CFE)</a> · <a href="https://service-public.gouv.tg/service/62197bd433c0179346497ce2/creation-dissolution/creer-une-societe" target="_blank" rel="noopener">Créer une société (CFE)</a><br><a href="https://togotax.otr.tg/" target="_blank" rel="noopener">Portail NIF de l’OTR</a> · <a href="https://www.iso.org/member/2143.html" target="_blank" rel="noopener">Informations sur l’ATN</a></div>';
    const kycHtml='<div class="field"><label for="sellerCfe">Numéro CFE / Carte Unique de Création d’Entreprise</label><input id="sellerCfe" name="cfeNumber" maxlength="80" autocomplete="off" placeholder="À renseigner pour la certification"></div><div class="field"><label for="sellerNif">Numéro d’Identification Fiscale (NIF)</label><input id="sellerNif" name="nif" maxlength="80" autocomplete="off" placeholder="À renseigner pour la certification"></div><div class="field"><label for="sellerAtn">Référence certificat qualité / norme ATN (facultatif)</label><input id="sellerAtn" name="atnCert" maxlength="100" autocomplete="off" placeholder="Référence ou numéro du certificat"></div><label class="consent-line"><input type="checkbox" name="formalizationHelp" value="yes" style="width:auto"> Je souhaite être orienté vers les démarches de formalisation.</label><div class="kyc-links">'+sellerLinks+'</div><p class="kyc-note">Maquette pédagogique : n’utilisez pas de vrais numéros CFE/NIF. Ces champs ne sont pas vérifiés auprès des organismes et seront enregistrés localement dans ce navigateur.</p>';
    sellerForm.querySelector(".form-note").insertAdjacentHTML("beforebegin",kycHtml);
    const productForm=document.getElementById("productForm");
    productForm.querySelector("#productDesc").parentElement.insertAdjacentHTML("beforebegin",'<div class="field"><label for="productRegion">Région économique</label><select id="productRegion" name="region" required><option value="">Choisir une région</option><option>Maritime</option><option>Plateaux</option><option>Centrale</option><option>Kara</option><option>Savanes</option></select></div><div class="field"><label for="productOrigin">Origine / matière première locale</label><input id="productOrigin" name="origin" required maxlength="160" placeholder="Ex. manioc d’Agou, karité local"></div><div class="field"><label for="productProducer">Producteur / coopérative</label><input id="productProducer" name="producer" required maxlength="120"></div><div class="field"><label for="productStock">Stock disponible (unités)</label><input id="productStock" name="stock" type="number" min="0" value="1" required></div>');
    productForm.querySelector("#productPlace").insertAdjacentHTML("afterend",'<small>Ville / localité ; exemples : Lomé, Kpalimé, Atakpamé, Sokodé, Kara, Dapaong.</small>');
    const payField='<div class="field"><label for="paymentMode">Mode de paiement (simulation uniquement)</label><select id="paymentMode" name="payment"><option value="Mixx by Yas">Mixx by Yas — simulation</option><option value="Flooz">Flooz — simulation</option><option value="Paiement à la livraison">Paiement à la livraison</option></select><small>Aucun paiement réel ni débit ne sera effectué.</small></div>';
    checkoutForm.querySelector("button[type=submit]").insertAdjacentHTML("beforebegin",payField);
    checkoutForm.querySelector(".form-note").textContent="Le ticket reste dans ce navigateur. Vous choisissez ensuite de discuter, d’appeler ou de partager son contenu sur WhatsApp. Aucun paiement réel.";
    const geoWrap=document.createElement("div");geoWrap.className="geo-filters";
    geoWrap.innerHTML='<select class="sort" id="regionFilter" aria-label="Filtrer par région"><option value="">Toutes les régions</option><option>Maritime</option><option>Plateaux</option><option>Centrale</option><option>Kara</option><option>Savanes</option></select><select class="sort" id="cityFilter" aria-label="Filtrer par localité du vendeur"><option value="">Toutes les localités</option><option>Lomé</option><option>Kpalimé</option><option>Atakpamé</option><option>Sokodé</option><option>Kara</option><option>Dapaong</option><option>Kovié</option><option>Tsévié</option><option>Agou</option></select>';
    filterBox.insertBefore(geoWrap,sortSelectEl);
    const regionFilter=geoWrap.querySelector("#regionFilter"), cityFilter=geoWrap.querySelector("#cityFilter");function syncLocalityOptions(){const selected=cityFilter.value;const values=[...new Set([...allProducts.map(sellerLocalityOf),...sellers.map(function(s){return s.locality||""})].filter(Boolean))];values.forEach(function(value){if(![...cityFilter.options].some(function(o){return o.value===value})){const option=document.createElement("option");option.value=value;option.textContent=value;cityFilter.appendChild(option)}});cityFilter.value=selected}syncLocalityOptions();
    productPhone=function(p){return (p&&p.sellerId&&sellerOf(p.sellerId)?.phone)||p?.sellerPhone||""};
    function verifiedSeller(p){const s=p.sellerId?sellerOf(p.sellerId):null;return !!(s&&s.status==="approved"&&s.certified)}
    function makeProductCard(p){
      const phone=productPhone(p),tel=telPhone(phone),sellerOk=verifiedSeller(p),originOk=!!p.originCertified;
      const itemMessage="Bonjour, je souhaite acheter "+p.name+" ("+money(p.price)+").";
      const img=productPhoto(p);
      const badges=(sellerOk||originOk)?'<div class="verify-badges">'+(sellerOk?'<span class="verify-badge" title="Dans cette maquette, l’administrateur a validé l’identité et les références CFE/NIF fournies ; les pièces qualité sont examinées lorsqu’elles s’appliquent. Ce badge ne remplace pas une autorisation officielle.">✓ Vendeur vérifié</span>':'')+(originOk?'<span class="verify-badge origin" title="Origine locale examinée manuellement dans le cadre de la maquette ; ce macaron ne constitue pas une certification officielle.">🇹🇬 Made in Togo</span>':'')+'</div>':'';
      const stock=Number(p.stock||0),stockLabel=stock<=0?"Indisponible":stock<=5?"Stock faible · "+stock+" unité(s)":"Disponible · "+stock+" unité(s)";
      const trace='<div class="product-trace"><span><b>Origine :</b> '+esc(p.origin||"À préciser")+'</span><span><b>Producteur :</b> '+esc(p.producer||p.seller)+'</span></div>';
      const contact=phone?'<a class="mini-action" href="'+esc(whatsappUrl(phone,itemMessage))+'" target="_blank" rel="noopener">Commander WhatsApp</a><a class="mini-action secondary" href="tel:'+esc(tel)+'">Appeler</a><a class="mini-action secondary" href="'+esc(whatsappUrl(phone,"Bonjour, je souhaite demander un devis en gros (B2B) pour "+p.name+". Quantité souhaitée : à préciser. Merci."))+'" target="_blank" rel="noopener">Devis en gros (B2B)</a>':'<span class="contact-pending">Contact vendeur non renseigné</span>';
      return '<article class="product-card"><div class="product-art '+categoryArt(p.category)+' photo">'+img+'<span class="badge">'+(p.featured?"Vendeur certifié · à la une":esc(p.tag||"Produit local"))+'</span>'+badges+'<button class="favorite '+(favorites.has(p.id)?"on":"")+'" data-fav="'+esc(p.id)+'" aria-label="'+(favorites.has(p.id)?"Retirer des":"Ajouter aux")+' favoris">'+(favorites.has(p.id)?"♥":"♡")+'</button></div><div class="product-info"><div class="product-type">'+esc(p.category)+" · "+esc(p.place||"Togo")+" · "+esc(regionOf(p))+'</div><div class="seller-location">Localité du vendeur : '+esc(sellerLocalityOf(p)||"non renseignée")+'</div><h3><button class="product-title-link" data-item="'+esc(p.id)+'">'+esc(p.name)+'</button></h3><div class="seller">par <button class="shop-link" data-shop="'+esc(p.id)+'">'+esc(p.seller)+'</button></div><p class="product-desc">'+esc(p.desc||"Produit proposé par un vendeur local.")+'</p>'+trace+'<div class="stock-state '+(stock<=0?"out":stock<=5?"low":"")+'">'+esc(stockLabel)+'</div><div class="product-bottom"><span class="price">'+money(p.price)+' <small>/ unité</small></span><button class="add" data-add="'+esc(p.id)+'" aria-label="Ajouter '+esc(p.name)+' au panier" '+(stock<=0?"disabled":"")+'>+</button></div><div class="contact-actions">'+contact+'<button class="report-link" data-report="'+esc(p.id)+'">Signaler une incohérence</button></div></div></article>';
    }
    productCard=makeProductCard;
    render=function(){
      addStoredListings();
      syncLocalityOptions();
      let list=allProducts.filter(function(p){return p.status!=="hidden"&&(currentFilter==="Tous"||p.category===currentFilter)&&(!regionFilter.value||regionOf(p)===regionFilter.value)&&(!cityFilter.value||sellerLocalityOf(p)===cityFilter.value)&&((p.name+" "+p.category+" "+p.seller+" "+p.place+" "+p.origin+" "+p.producer).toLocaleLowerCase("fr").includes(query.toLocaleLowerCase("fr")))});
      const trend=function(p){const ix=originalProducts.findIndex(function(x){return x.id===p.id});return Number(p.trendScore||(ix>=0?80-ix*7:0))+(favorites.has(p.id)?100:0)+Number(p.orderCount||0)*5};
      if(sort==="price-asc")list.sort(function(a,b){return a.price-b.price});
      else if(sort==="price-desc")list.sort(function(a,b){return b.price-a.price});
      else if(sort==="newest")list.sort(function(a,b){return new Date(b.createdAt||0)-new Date(a.createdAt||0)});
      else if(sort==="trending")list.sort(function(a,b){return trend(b)-trend(a)});
      else list.sort(function(a,b){return Number(!!b.featured)-Number(!!a.featured)||trend(b)-trend(a)});
      productGrid.innerHTML=list.length?list.map(productCard).join(""):'<div class="empty">Aucun produit ne correspond à ces critères.</div>';
      document.querySelectorAll(".filter").forEach(function(b){b.classList.toggle("active",b.dataset.filter===currentFilter)});
      document.querySelectorAll(".category").forEach(function(b){b.classList.toggle("active",b.dataset.category===currentFilter)});
    };
    regionFilter.addEventListener("change",render);cityFilter.addEventListener("change",render);
    renderSellerWorkspace=(function(old){return function(){old();const s=sellerOf(currentSeller);const box=document.querySelector(".seller-status");if(box&&s&&s.certified&&s.status==="approved")box.insertAdjacentHTML("afterbegin",'<span class="seller-verified" title="Vendeur contrôlé dans la maquette">✓ Vendeur vérifié</span>')}})(renderSellerWorkspace);
    renderAdmin=function(){
      const root=document.getElementById('adminContent');
      if(localDemo&&!demoAdminActive){root.replaceChildren();return;}
      const act=(verb,id,label,extra='')=>`<button type="button" class="mini-action secondary" data-admin="${esc(verb)}" data-id="${esc(id)}" ${extra}>${esc(label)}</button>`;
      const row=(title,caption,actions)=>`<article class="admin-row"><div><b>${esc(title)}</b><small>${esc(caption)}</small></div><div class="admin-actions">${actions}</div></article>`;
      root.innerHTML=`<p class="demo-warning">${localDemo?'Modération simulée dans ce navigateur. Une authentification et une vérification des rôles côté serveur sont requises en production.':'Administration privée.'} Aucune vérification officielle CFE, OTR ou ATN.</p>
        <h3>Vendeurs</h3>${sellers.map(s=>row(s.shop,[s.name,statusLabel(s.status),s.phone||s.email].filter(Boolean).join(' · '),
          (s.status!=='approved'?act('approve-seller',s.id,'Valider'):'' )+(s.status!=='rejected'?act('reject-seller',s.id,'Rejeter'):'')+
          (s.certificationStatus==='requested'&&s.status==='approved'?act('certify',s.id,'Valider la certification simulée'):'')+
          (s.subscriptionStatus==='requested'&&s.certified?act('activate-plan',s.id,'Valider l’abonnement simulé'):''))).join('')||'<p>Aucun vendeur inscrit.</p>'}
        <h3>Annonces à examiner</h3>${listings.filter(p=>p.status==='pending').map(p=>row(p.name,p.seller+' · '+money(p.price),
          act('publish-product',p.id,'Valider / Publier')+act('hide-product',p.id,'Rejeter')+(p.origin&&!p.originCertified?act('certify-origin',p.id,'Marquer l’origine examinée'):''))).join('')||'<p>Aucune annonce en attente.</p>'}
        <h3>Signalements</h3>${reports.map(r=>row(r.productName,r.reason+' · '+(r.details||'')+' · '+statusLabel(r.status),r.status==='resolved'?'':act('resolve-report',r.id,'Marquer comme traité')+act('hide-report-product',r.productId,'Masquer la fiche et traiter','data-report-id="'+esc(r.id)+'"'))).join('')||'<p>Aucun signalement.</p>'}
        <button type="button" class="btn secondary" id="leaveModeration">Fermer la session de modération</button>`;
      document.getElementById('leaveModeration').onclick=()=>adminDialog.close();
    };

    checkoutForm.addEventListener('submit',event=>{event.preventDefault();commerce.submitOrder(checkoutForm);});

    document.getElementById("productGrid").addEventListener("click",function(e){
      const quote=e.target.closest("a[href*='wa.me']");
      if(quote&&quote.textContent.includes("Devis en gros")){const p=allProducts.find(function(x){return String(x.id)===quote.closest(".product-card")?.querySelector("[data-report]")?.dataset.report});if(p){const phone=productPhone(p),message="Bonjour, je souhaite un devis B2B pour "+p.name+". Origine : "+(p.origin||"à préciser")+". Stock affiché : "+Number(p.stock||0)+" unité(s). Merci de préciser vos tarifs de gros.";quote.href=whatsappUrl(phone,message)}}
    });
    document.querySelector(".footer-links").insertAdjacentHTML("beforeend",'<button class="footer-button" type="button" id="maplenouReset">Mode démonstration · Réinitialiser</button><button class="footer-button" type="button" data-legal-open="terms">CGU / CGV</button><button class="footer-button" type="button" data-legal-open="privacy">Confidentialité</button>');
    document.querySelector(".footer-links").insertAdjacentHTML("beforeend", '<button class="footer-button" type="button" data-policy-open="notice">Mentions légales</button><button class="footer-button" type="button" data-policy-open="criteria">Critères de vérification des vendeurs</button>');document.getElementById("maplenouReset").addEventListener("click",function(){if(!window.confirm("Effacer les données de démonstration Maplenou enregistrées dans ce navigateur ?"))return;Object.keys(localStorage).filter(function(k){return k.startsWith("maplenou-")}).forEach(function(k){localStorage.removeItem(k)});location.reload()});
    const legalHtml='<dialog class="legal-dialog" id="termsDialog" aria-labelledby="termsTitle"><div class="modal-head"><h2 id="termsTitle">Conditions d’utilisation et de vente — projet</h2><button class="close" data-legal-close="termsDialog" aria-label="Fermer">×</button></div><p class="kyc-note">Projet pédagogique : brouillon à faire valider juridiquement et à compléter avant une activité réelle.</p><h3>1. Rôle de Maplenou</h3><p>Maplenou met en relation acheteurs et vendeurs. Chaque vendeur reste responsable de son identité, de l’exactitude des annonces, de la disponibilité, des prix, de la conformité et de la livraison. Un badge Maplenou ne vaut pas certification délivrée par une autorité publique.</p><h3>2. Commandes et paiement</h3><p>Le panier prépare une demande de commande. Disponibilité, retrait ou livraison et paiement sont à confirmer avec le vendeur. Mixx by Yas, Flooz et paiement à la livraison sont ici simulés : aucune transaction réelle n’a lieu.</p><h3>3. Informations à compléter</h3><p>Avant mise en service, renseigner l’identité juridique de l’éditeur, son adresse et contacts, les modalités de réclamation, frais, livraison, retour et remboursement, ainsi que les obligations applicables aux vendeurs. Référence de travail : loi togolaise n° 2017-007 du 22 juin 2017 relative aux transactions électroniques.</p><p><a href="https://jo.gouv.tg/sites/default/files/JO/JOS_07_07_2017-62E%20ANNEE%20N%C2%B021%20QUARTO.pdf#page=16" target="_blank" rel="noopener">Journal officiel — loi n° 2017-007</a></p></dialog><dialog class="legal-dialog" id="privacyDialog" aria-labelledby="privacyTitle"><div class="modal-head"><h2 id="privacyTitle">Politique de confidentialité — maquette</h2><button class="close" data-legal-close="privacyDialog" aria-label="Fermer">×</button></div><p class="kyc-note">Brouillon pédagogique : l’éditeur et le responsable de traitement doivent être identifiés ; validation IPDCP/juridique à effectuer avant collecte réelle.</p><h3>Données et stockage</h3><p>La démonstration peut conserver dans le navigateur les comptes acheteurs et vendeurs, les mots de passe sous forme hachée et salée, les discussions et tickets simulés, les compteurs de vues, références CFE/NIF/ATN saisies, annonces, stock, commandes, favoris et signalements. Ces informations restent dans le stockage local de ce navigateur et ne sont pas synchronisées entre visiteurs.</p><h3>Commandes et choix</h3><p>Les coordonnées et le récapitulatif d’achat ne sont transmis au vendeur que lorsque l’acheteur choisit d’ouvrir WhatsApp ou d’appeler. Les paiements affichés sont simulés. N’entrez pas de vrais identifiants, documents ou données sensibles dans la maquette.</p><h3>Effacement et droits</h3><p>Le bouton « Mode démonstration · Réinitialiser » efface les données Maplenou du navigateur. Avant exploitation réelle, préciser les finalités, base juridique, destinataires, conservation, sécurité, contact et modalités d’exercice des droits auprès de l’IPDCP.</p><p>Référence : loi n° 2019-014 du 29 octobre 2019 relative à la protection des données à caractère personnel.</p><p><a href="https://jo.gouv.tg/sites/default/files/JO/JOS_29_10_2019-64E%20ANNEE%20N%C2%B026%20TER.pdf#page=1" target="_blank" rel="noopener">Journal officiel — loi n° 2019-014</a> · <a href="https://ipdcp.tg/" target="_blank" rel="noopener">IPDCP</a></p></dialog>';
    document.body.insertAdjacentHTML("beforeend",legalHtml); const extraLegalHtml='<dialog class="legal-dialog" id="noticeDialog" aria-labelledby="noticeTitle"><div class="modal-head"><h2 id="noticeTitle">Mentions légales — projet pédagogique</h2><button class="close" data-policy-close="noticeDialog" aria-label="Fermer">×</button></div><p class="kyc-note">Brouillon à compléter et à faire valider avant une mise en service réelle.</p><h3>Éditeur du service</h3><p>Maplenou est une maquette universitaire consacrée à la promotion des produits locaux au Togo. Le nom légal de l’éditeur, son adresse, ses contacts et son numéro d’immatriculation ne sont pas renseignés dans cette démonstration et devront être ajoutés avant toute exploitation.</p><h3>Hébergement et responsabilité</h3><p>Les coordonnées de l’hébergeur, les modalités de modération, de réclamation et de retrait d’annonce devront être précisées avant publication commerciale. Les annonces et vendeurs du catalogue de démonstration sont fictifs.</p><p>Les CGU/CGV et la politique de confidentialité sont des projets de travail, pas des avis juridiques ni une attestation de conformité.</p></dialog><dialog class="legal-dialog" id="criteriaDialog" aria-labelledby="criteriaTitle"><div class="modal-head"><h2 id="criteriaTitle">Critères de vérification des vendeurs</h2><button class="close" data-policy-close="criteriaDialog" aria-label="Fermer">×</button></div><p class="kyc-note">Contrôle manuel simulé par l’administrateur : aucun registre public n’est interrogé automatiquement.</p><h3>Vendeur</h3><ul><li>Identité et coordonnées cohérentes, avec confirmation du contact.</li><li>Numéros CFE et NIF déclarés, à contrôler auprès des organismes compétents avant une vraie certification.</li><li>Activité, localité et origine locale décrites de façon cohérente ; signalements examinés par l’administrateur.</li></ul><h3>Produit et qualité</h3><ul><li>Origine et matière première précisées, avec producteur ou coopérative identifiés.</li><li>Disponibilité et description conformes à l’annonce.</li><li>Référence de certificat ATN ou pièces sanitaires examinées lorsqu’elles s’appliquent ; une saisie déclarative n’est pas une validation.</li></ul><p>Les badges « Vendeur vérifié » et « Made in Togo » sont des repères de la maquette. Ils ne remplacent ni une certification officielle, ni une autorisation sanitaire ou commerciale.</p><p><a href="https://service-public.gouv.tg/" target="_blank" rel="noopener">Démarches CFE sur service-public.gouv.tg</a> · <a href="https://togotax.otr.tg/" target="_blank" rel="noopener">Portail NIF de l’OTR</a></p></dialog>'; document.body.insertAdjacentHTML("beforeend",extraLegalHtml); document.querySelectorAll("[data-policy-open]").forEach(function(b){b.addEventListener("click",function(){document.getElementById(b.dataset.policyOpen==="notice"?"noticeDialog":"criteriaDialog").showModal()})}); document.querySelectorAll("[data-policy-close]").forEach(function(b){b.addEventListener("click",function(){document.getElementById(b.dataset.policyClose).close()})}); document.querySelectorAll('[data-legal-open="privacy"]').forEach(function(b){b.textContent="Protection des données personnelles"});
    document.querySelectorAll("[data-legal-open]").forEach(function(b){b.addEventListener("click",function(){document.getElementById(b.dataset.legalOpen==="terms"?"termsDialog":"privacyDialog").showModal()})});
    const localityStyle=document.createElement("style");localityStyle.textContent=".seller-location{font-size:12px;font-weight:700;color:#38664d;margin:5px 0}.geo-filters select{min-width:170px}.seller-login-quick{white-space:nowrap;font-size:12px;padding:9px 11px}#sellerLoginDialog{width:min(560px,calc(100% - 28px));max-height:90vh;border:0;border-radius:18px;padding:22px;background:#fffdf8;color:#24372d;box-shadow:0 20px 80px #132c2255}#sellerLoginDialog::backdrop{background:#0b211bc4}#sellerLoginDialog .form{max-height:76vh;overflow:auto}";document.head.appendChild(localityStyle);document.querySelectorAll("[data-legal-close]").forEach(function(b){b.addEventListener("click",function(){document.getElementById(b.dataset.legalClose).close()})});
    const designRefresh = document.createElement("style");
    designRefresh.id = "maplenou-design-refresh";
    designRefresh.textContent = `
      :root{--forest:#124b37;--forest2:#0a3427;--cream:#f3f5ef;--paper:#fffefa;--ink:#1b3026;--muted:#627168;--line:#e3e8df;--orange:#db7651;--shadow:0 18px 46px rgba(15,58,39,.12)}
      html{scroll-padding-top:92px}
      body{font-size:16px}
      .head-in{gap:22px}
      .nav{gap:20px}
      .nav a{font-size:14px}
      @media(max-width:760px){.search:not(.active) input{font-size:0;caret-color:transparent}.search.active input{font-size:14px;caret-color:var(--forest)}}
      .seller-login-quick{min-height:42px;padding:0 15px;border-radius:999px}
      .hero-in{min-height:550px;gap:52px}
      .hero h1{font-size:clamp(48px,5.4vw,74px);line-height:1.02;max-width:680px}
      .hero p{font-size:17px;line-height:1.65}
      .eyebrow,.section-kicker{font-size:12px}
      .hero-visual{height:430px;border:1px solid #ffffff2b;border-radius:30px;box-shadow:0 30px 74px #061d155c}
      .hero-photo{transition:transform 1.2s cubic-bezier(.2,.7,.2,1)}
      .hero-visual:hover .hero-photo{transform:scale(1.035)}
      .float-card{font-size:13px;padding:14px 17px;border:1px solid #ffffff90}
      .float-card b{font-size:14px}
      .trust-in{padding:25px 0}
      .trust-item b{font-size:14px}
      .trust-item small{font-size:12px;line-height:1.45}
      .section{padding:82px 0}
      .section-head{margin-bottom:30px}
      .section-desc{font-size:15px;line-height:1.6;max-width:490px}
      .categories{gap:17px}
      .category{min-height:190px;padding:16px;border-radius:20px;box-shadow:0 4px 18px rgba(20,53,37,.035);transition:transform .35s cubic-bezier(.2,.8,.2,1),box-shadow .35s,border-color .25s}
      .category-illustration{height:100px;border-radius:15px}
      .category b{font-size:15px}
      .category small{font-size:13px}
      .market{background:linear-gradient(180deg,#fffefa 0%,#f7f8f3 100%);padding:78px 0 88px}
      .market .section-head{margin-bottom:26px}
      .filter,.sort{font-size:14px;min-height:42px}
      .filter{padding:9px 17px}
      .sort{padding:9px 14px}
      .product-grid{gap:20px}
      .product-card{border-radius:20px;box-shadow:0 5px 20px rgba(17,53,36,.045);transition:transform .38s cubic-bezier(.2,.8,.2,1),box-shadow .38s,border-color .25s}
      .product-card:hover{transform:translateY(-7px);box-shadow:0 22px 42px rgba(17,53,36,.14);border-color:#c4d3c1}
      .product-art{height:215px}
      .badge{font-size:12px;padding:7px 10px}
      .favorite{width:38px;height:38px;font-size:19px;box-shadow:0 3px 12px #173d2d25}
      .product-info{padding:17px 17px 18px}
      .product-type{font-size:11px;letter-spacing:.1em}
      .product-info h3{font-size:19px;line-height:1.25;margin:7px 0}
      .seller,.seller-location{font-size:13px}
      .product-desc{font-size:14px;line-height:1.5;min-height:42px}
      .product-trace{font-size:13px;line-height:1.5}
      .stock-state{font-size:13px}
      .product-bottom{margin-top:15px;padding-top:13px}
      .price{font-size:17px}
      .price small{font-size:12px}
      .add{width:40px;height:40px;font-size:22px;transition:transform .25s,background .25s}
      .add:hover{transform:rotate(90deg) scale(1.06);background:var(--orange)}
      .contact-actions .mini-action,.report-link{font-size:13px}
      .seller-panel{background:linear-gradient(118deg,#103e2e 0%,#1b6446 100%);border:1px solid #2c7657;border-radius:28px;padding:42px 44px;box-shadow:0 24px 55px #123f2b24}
      .seller-panel h2{font-size:clamp(31px,3vw,42px);color:#fffdf4}
      .seller-panel p{font-size:16px;line-height:1.65;color:#e1eadf}
      .seller-panel:after{content:"✳";color:#ffffff0d;right:5%;top:-74px;font-size:245px}
      .seller-actions{position:relative;z-index:2;display:flex;align-items:center;gap:12px;flex-wrap:wrap}
      .seller-panel .btn{min-height:49px;padding:0 20px}
      .seller-panel .btn:not(.light){background:#e6bc67;border-color:#e6bc67;color:#183b2d}
      .seller-panel .btn:not(.light):hover{background:#f0cc7d;box-shadow:0 10px 28px #041b1233}
      .seller-panel .btn.light{background:#ffffff12;color:#fff;border-color:#ffffff65}
      .seller-panel .btn.light:hover{background:#ffffff20}
      .step{padding:24px;border-radius:19px;transition:transform .3s,box-shadow .3s}
      .step:hover{transform:translateY(-4px);box-shadow:var(--shadow)}
      .step h3{font-size:20px}
      .step p{font-size:14px;line-height:1.6}
      .footer{padding-top:50px}
      .footer p,.footer-links a{font-size:13px;line-height:1.6}
      .footer h4{font-size:13px}
      .footer-button{font-size:13px}
      .footer-bottom{font-size:11px}
      .demo-caption{background:#edf2e7;border-color:#dce5d8;border-radius:14px;font-size:13px;line-height:1.55}
      .territory-band{background:#edf1e6;border-top:1px solid #e0e7d9;border-bottom:1px solid #e0e7d9;padding:20px 0}
      .territory-in{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}
      .territory-title{font-size:11px;letter-spacing:.13em;text-transform:uppercase;font-weight:850;color:#627a5d}
      .territory-list{display:flex;gap:9px;flex-wrap:wrap}
      .territory-list span{border:1px solid #ced9c8;background:#fbfcf8;border-radius:999px;padding:7px 13px;color:#28593f;font-size:13px;font-weight:750}
      .maplenou-reveal{opacity:0;transform:translateY(18px);transition:opacity .65s ease,transform .65s cubic-bezier(.2,.7,.2,1);transition-delay:calc(var(--reveal-order,0)*70ms)}
      .maplenou-reveal.is-visible{opacity:1;transform:translateY(0)}
      @media(max-width:1100px) and (min-width:761px){
        .head-in{height:72px;gap:13px}.brand{min-width:170px}.search{width:clamp(145px,20vw,200px)}
        .nav{display:none;position:absolute;top:100%;left:max(24px,calc((100% - 1180px)/2));right:max(24px,calc((100% - 1180px)/2));padding:17px 20px;background:#fffefa;border:1px solid var(--line);border-radius:0 0 18px 18px;box-shadow:0 18px 35px #102c2018;grid-template-columns:repeat(4,1fr)}
        .nav.open{display:grid}.nav a{padding:10px 8px}.menu-toggle{display:grid;place-items:center}.head-actions .sell-short{display:none}
        .product-grid{grid-template-columns:repeat(3,minmax(0,1fr))}
      }
      @media(max-width:760px){
        .hero-in{padding:45px 0 28px;gap:4px}.hero h1{font-size:clamp(43px,11vw,62px);letter-spacing:-1.8px}.hero p{font-size:16px}
        .section{padding:60px 0}.section-head{gap:12px}.section h2{font-size:clamp(31px,8vw,38px)}.section-desc{font-size:14px}
        .category{min-height:175px}.category-illustration{height:88px}.market{padding:60px 0 66px}
        .product-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.product-art{height:auto;aspect-ratio:1.05}
        .product-info{padding:13px}.product-info h3{font-size:16px}.product-desc{font-size:13px;min-height:38px}
        .seller-panel{padding:29px 22px;border-radius:22px}.seller-panel h2{font-size:31px}.seller-panel p{font-size:14px}.seller-actions{align-items:stretch}.seller-actions .btn{width:100%}
        .territory-in{align-items:flex-start;flex-direction:column}.territory-list{gap:7px}.territory-list span{font-size:12px;padding:6px 10px}
        .nav-seller-login{grid-column:1/-1;width:100%;justify-content:center;margin-top:7px}
      }
      @media(max-width:420px){.trust-item b{font-size:13px}.trust-item small{font-size:11px}.product-grid{gap:9px}.badge{font-size:10px}.product-info{padding:11px}.product-info h3{font-size:15px}.seller,.seller-location{font-size:11px}.price{font-size:14px}}
      @media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}.maplenou-reveal{opacity:1;transform:none}}
    `;
    document.head.appendChild(designRefresh);
    const marketKicker=document.querySelector("#marche .section-kicker");
    if(marketKicker) marketKicker.textContent="LE MARCHÉ LOCAL";
    const marketIntro=document.querySelector("#marche .section-desc");
    if(marketIntro) marketIntro.textContent="Des produits du terroir et des créations façonnées au Togo.";
    const catalogNote=document.querySelector("#marche .demo-caption");
    if(catalogNote) catalogNote.textContent="Catalogue d’illustration du projet universitaire : vendeurs, produits, prix et disponibilités sont fictifs. Les boutiques fictives utilisent la ligne de démonstration Maplenou pour les appels et WhatsApp.";

    const sellerPanel=document.querySelector(".seller-panel");
    const sellerSignup=document.getElementById("sellerOpen");
    if(sellerPanel&&sellerSignup&&!document.getElementById("sellerPanelLogin")){
      const sellerActions=document.createElement("div");sellerActions.className="seller-actions";
      const sellerLoginAction=document.createElement("button");sellerLoginAction.type="button";sellerLoginAction.id="sellerPanelLogin";sellerLoginAction.className="btn light";sellerLoginAction.textContent="Déjà vendeur ? Se connecter";
      sellerLoginAction.addEventListener("click",function(){if(currentSeller&&sellerOf(currentSeller)){renderSellerWorkspace();document.getElementById("sellerWorkspaceDialog").showModal()}else document.getElementById("sellerLoginDialog").showModal()});
      sellerActions.append(sellerSignup,sellerLoginAction);sellerPanel.appendChild(sellerActions);
    }
    const regionBand=document.createElement("section");regionBand.className="territory-band";regionBand.setAttribute("aria-label","Régions du Togo proposées dans les filtres du marché");
    regionBand.innerHTML='<div class="wrap territory-in"><span class="territory-title">Un marché à l’image des territoires</span><div class="territory-list"><span>Maritime</span><span>Plateaux</span><span>Centrale</span><span>Kara</span><span>Savanes</span></div></div>';
    const trustSection=document.querySelector(".trust");if(trustSection)trustSection.after(regionBand);
    const loginButton=document.getElementById("sellerLoginOpen"),sellerNav=document.getElementById("mainNav"),headActions=document.querySelector(".head-actions"),searchForm=document.getElementById("searchForm");
    if(loginButton&&sellerNav&&headActions&&searchForm){
      function placeSellerLogin(){const mobile=window.matchMedia("(max-width:760px)").matches;if(mobile&&loginButton.parentElement!==sellerNav){sellerNav.appendChild(loginButton);loginButton.classList.add("nav-seller-login")}else if(!mobile&&loginButton.parentElement!==headActions){headActions.insertBefore(loginButton,searchForm);loginButton.classList.remove("nav-seller-login")}}
      placeSellerLogin();window.addEventListener("resize",placeSellerLogin,{passive:true});
      loginButton.addEventListener("click",function(){sellerNav.classList.remove("open");const toggle=document.getElementById("menuToggle");if(toggle)toggle.setAttribute("aria-expanded","false")});
    }

    const customerButton=document.createElement("button");customerButton.type="button";customerButton.id="customerAccountOpen";customerButton.className="mini-action secondary customer-account-button";customerButton.setAttribute("aria-label","Ouvrir mon compte client");customerButton.textContent="Mon compte";
    const headActionsForCustomer=document.querySelector(".head-actions"),navForCustomer=document.getElementById("mainNav"),searchForCustomer=document.getElementById("searchForm");
    headActionsForCustomer.insertBefore(customerButton,searchForCustomer);
    const customerStyle=document.createElement("style");customerStyle.textContent=`.customer-account-button{display:flex;align-items:center;gap:8px;white-space:nowrap}.account-hub-dialog{width:min(600px,calc(100vw - 28px));max-height:90vh;border:0;border-radius:22px;padding:0;background:#fffdf8;color:#1f3028;box-shadow:0 28px 90px #102c2038}.account-hub-body{padding:6px 24px 24px}.account-hub-intro{margin:4px 0 20px;color:#627168}.account-role-grid{display:grid;gap:11px}.account-role-card{display:flex;align-items:center;gap:14px;width:100%;padding:16px;border:1px solid #e1e8de;border-radius:16px;background:#fff;text-align:left;color:inherit;cursor:pointer;transition:transform .18s ease,border-color .18s ease,box-shadow .18s ease}.account-role-card:hover{transform:translateY(-2px);border-color:#8bad79;box-shadow:0 9px 24px #193b2514}.account-role-card>span:nth-child(2){display:grid;gap:4px;flex:1}.account-role-card strong{font-size:15px}.account-role-card small{color:#708076;font-size:12px}.account-role-icon{display:grid;place-items:center;width:46px;height:46px;border-radius:14px;background:#edf4e8;color:#285c3b;font-size:22px}.account-social{margin-top:20px}.account-divider{display:flex;align-items:center;gap:12px;color:#89948c;font-size:12px}.account-divider:before,.account-divider:after{content:"";height:1px;flex:1;background:#e7e9e2}.account-social-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:13px}.social-option{display:grid;grid-template-columns:34px 1fr;align-items:center;gap:2px 10px;padding:11px 13px;border:1px solid #e6e9e2;border-radius:14px;background:#f8f9f6;text-align:left;color:#66736b;cursor:not-allowed;opacity:.78}.social-option small{grid-column:2;font-size:10px;color:#8b6b25}.google-mark,.facebook-mark{grid-row:span 2;display:grid;place-items:center;width:30px;height:30px;border-radius:9px;background:white;font-weight:900;font-size:19px}.google-mark{color:#4285f4}.facebook-mark{background:#1877f2;color:#fff}.account-setup-note{margin:10px 0 0;font-size:11px;line-height:1.5;color:#718077}.account-hub-foot{display:flex;justify-content:space-between;align-items:center;gap:12px;padding-top:18px;margin-top:18px;border-top:1px solid #e8ebe5;font-size:12px;color:#6e7c72}.account-hub-foot .report-link{margin:0}@media(max-width:520px){.account-hub-body{padding:4px 17px 20px}.account-hub-foot{align-items:flex-start;flex-direction:column}}.customer-account-button.is-registered{background:#eff8f0;color:#185b36;border-color:#cfe8d5}.customer-account-button .customer-dot{width:8px;height:8px;border-radius:50%;background:#27a464}.customer-account-dialog{width:min(680px,calc(100vw - 28px));max-height:min(88vh,850px);overflow:auto}.customer-account-body{padding:4px 24px 25px}.customer-account-body p{line-height:1.6}.customer-demo-note{padding:12px 14px;background:#f3f5eb;border:1px solid #e3e9d7;border-radius:14px;color:#536457;font-size:13px}.customer-consent{display:flex;gap:10px;align-items:flex-start;font-size:13px;line-height:1.45}.customer-consent input{width:auto;margin-top:4px}.customer-history{display:grid;gap:12px;margin:16px 0}.customer-order-card{padding:15px;border:1px solid #e1e7db;border-radius:16px;background:#fff}.customer-order-card h3{margin:0 0 5px;font-size:17px}.customer-order-card p{margin:4px 0;color:#5e6e63;font-size:13px}.customer-account-actions{display:flex;flex-wrap:wrap;gap:10px;margin:18px 0}.customer-preferences{display:grid;gap:10px;margin:14px 0}.customer-checkout-note{padding:11px 13px;border-radius:12px;background:#f4f5ed;font-size:12px;color:#617168}@media(max-width:760px){.customer-account-button.nav-customer-account{margin:8px 0;width:max-content}.customer-account-body{padding:4px 17px 22px}}`;
    document.head.appendChild(customerStyle);
    document.body.insertAdjacentHTML("beforeend",'<dialog id="customerAccountDialog" class="customer-account-dialog" aria-labelledby="customerAccountTitle"><div class="modal-head"><h2 id="customerAccountTitle">Mon compte client</h2><button class="close" type="button" data-customer-close aria-label="Fermer">×</button></div><div class="customer-account-body" id="customerAccountBody"></div></dialog>');
    const customerDialog=document.getElementById("customerAccountDialog"),customerBody=document.getElementById("customerAccountBody");
    buyerAccounts=mountBuyerAccount({read,write,salt:sellerPasswordSalt,hash:sellerPasswordHash,matches:matchesLogin,validPhone,money,onChange:syncCustomerButton,orders:()=>read('maplenou-orders',[])});
    commerce=mountLocalMarket({read,write,shopOf,shopProducts:key=>allProducts.filter(p=>shopKey(p)===key),findProduct:id=>allProducts.find(p=>String(p.id)===String(id)),photo:productPhoto,recordView,activeBuyer:buyerAccounts.current,activeSeller:()=>sellerOf(currentSeller),phoneLink:telPhone,waLink:whatsappUrl,money});

    function syncCustomerButton(){const customerProfile=buyerAccounts.current();const activeSeller=currentSeller&&sellerOf(currentSeller);customerButton.classList.toggle("is-registered",!!customerProfile||!!activeSeller);customerButton.innerHTML=activeSeller?'<span class="customer-dot" aria-hidden="true"></span>Espace vendeur · '+esc(activeSeller.shop):customerProfile?'<span class="customer-dot" aria-hidden="true"></span>Mon compte · '+esc(customerProfile.name.split(/\s+/)[0]):"Mon compte";customerButton.setAttribute("aria-label",activeSeller?"Ouvrir le compte vendeur de "+activeSeller.shop:customerProfile?"Ouvrir le compte de "+customerProfile.name:"Ouvrir Mon compte Maplenou")}
    syncCustomerButton();window.addEventListener('maplenou:seller-session',syncCustomerButton);
    document.body.insertAdjacentHTML("beforeend",'<dialog id="accountHubDialog" class="account-hub-dialog" aria-labelledby="accountHubTitle"><div class="modal-head"><h2 id="accountHubTitle">Mon compte Maplenou</h2><button class="close" type="button" data-account-close aria-label="Fermer">×</button></div><div class="account-hub-body"><p class="account-hub-intro">Un seul accès pour retrouver vos achats ou gérer votre activité sur le marché local.</p><div class="account-role-grid"><button type="button" class="account-role-card" id="accountBuyerOpen"><span class="account-role-icon">♡</span><span><strong>Espace acheteur</strong><small>Se connecter, créer un compte ou retrouver ses tickets</small></span><b aria-hidden="true">→</b></button><button type="button" class="account-role-card" id="accountSellerOpen"><span class="account-role-icon">▣</span><span><strong>Espace vendeur</strong><small>Connexion et gestion de vos annonces</small></span><b aria-hidden="true">→</b></button></div><div class="account-social"><div class="account-divider"><span>ou continuer avec</span></div><div class="account-social-grid"><button type="button" class="social-option" disabled aria-describedby="socialSetupNote"><span class="google-mark" aria-hidden="true">G</span><span>Continuer avec Google</span><small>À configurer</small></button><button type="button" class="social-option" disabled aria-describedby="socialSetupNote"><span class="facebook-mark" aria-hidden="true">f</span><span>Continuer avec Facebook</span><small>À configurer</small></button></div><p id="socialSetupNote" class="account-setup-note">La connexion sociale sera activée après la configuration des fournisseurs Google et Facebook dans Supabase.</p></div><div class="account-hub-foot"><span>Vous pouvez acheter sans créer de compte.</span><button type="button" class="report-link" data-account-guest>Continuer sans compte</button></div></div></dialog>');
    const accountHubDialog=document.getElementById("accountHubDialog");
    function openAccountHub(){accountHubDialog.showModal();navForCustomer.classList.remove("open");const toggle=document.getElementById("menuToggle");if(toggle)toggle.setAttribute("aria-expanded","false")}
    customerButton.addEventListener("click",openAccountHub);
    document.getElementById("accountHubFooter").addEventListener("click",openAccountHub);
    accountHubDialog.querySelector("[data-account-close]").addEventListener("click",function(){accountHubDialog.close()});
    accountHubDialog.querySelector("[data-account-guest]").addEventListener("click",function(){accountHubDialog.close()});
    document.getElementById("accountBuyerOpen").addEventListener("click",function(){accountHubDialog.close();buyerAccounts.render();customerDialog.showModal()});
    document.getElementById("accountSellerOpen").addEventListener("click",function(){accountHubDialog.close();openSellerAccess()});
    customerDialog.querySelector("[data-customer-close]").addEventListener("click",function(){customerDialog.close()});
    function placeCustomerButton(){const mobile=window.matchMedia("(max-width:760px)").matches;if(mobile&&customerButton.parentElement!==navForCustomer){navForCustomer.appendChild(customerButton);customerButton.classList.add("nav-customer-account")}else if(!mobile&&customerButton.parentElement!==headActionsForCustomer){headActionsForCustomer.insertBefore(customerButton,searchForCustomer);customerButton.classList.remove("nav-customer-account")}}
    placeCustomerButton();window.addEventListener("resize",placeCustomerButton,{passive:true});
    const checkoutNote=document.querySelector("#checkoutForm .form-note");if(checkoutNote){checkoutNote.insertAdjacentHTML("afterend",'<p class="customer-checkout-note">Vous pouvez commander sans compte. Un profil client facultatif permet de retrouver l’historique de vos achats sur cet appareil.</p>')}
    if(!window.matchMedia("(prefers-reduced-motion: reduce)").matches&&"IntersectionObserver"in window){
      const revealTargets=document.querySelectorAll(".trust-item,.section-head,.seller-panel,.step");
      const revealObserver=new IntersectionObserver(function(entries){entries.forEach(function(entry){if(entry.isIntersecting){entry.target.classList.add("is-visible");revealObserver.unobserve(entry.target)}})},{threshold:.14,rootMargin:"0px 0px -24px 0px"});
      revealTargets.forEach(function(el,index){el.classList.add("maplenou-reveal");el.style.setProperty("--reveal-order",String(index%4));revealObserver.observe(el)});
    }
    render();renderCart();
    window.addEventListener('storage',event=>{
      if(event.key===null||[STORE.sellers,STORE.listings,STORE.reports,STORE.currentSeller,'maplenou-hidden-samples','maplenou-cart'].includes(event.key)){
        sellers=read(STORE.sellers);listings=read(STORE.listings);reports=read(STORE.reports);currentSeller=read(STORE.currentSeller,null);cart=read('maplenou-cart',{});
        render();renderCart();renderAdmin();syncSellerLoginButton();syncCustomerButton();
      }
      if(document.getElementById('sellerWorkspaceDialog').open)renderSellerWorkspace();
      if(event.key===null||['maplenou-buyers-v2','maplenou-customer-session-v2'].includes(event.key)){syncCustomerButton();if(customerDialog.open)buyerAccounts.render();}
    });
  })();
})();
