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
    return ({pending:'À examiner',approved:'Validé',rejected:'Refusé',active:'Actif',requested:'Demande reçue',published:'Publié',hidden:'Masqué',new:'Nouveau',resolved:'Traité'}[value] || value || 'À examiner');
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
    const publishedCount = myListings.filter(p => p.status === 'published').length;
    const pendingCount = myListings.filter(p => p.status === 'pending').length;
    const initials = (s.name || s.shop || 'V').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
    const firstName = (s.name || s.shop || 'vendeur').trim().split(/\s+/)[0];
    const listingCards = myListings.length ? myListings.map(p => `<article class="seller-listing-card"><div class="seller-listing-photo">${p.image ? `<img src="${esc(p.image)}" alt="Photo de ${esc(p.name)}" loading="lazy">` : '<span aria-hidden="true">✦</span>'}</div><div class="seller-listing-info"><div class="seller-listing-title"><h4>${esc(p.name)}</h4><span class="seller-listing-state ${esc(p.status)}">${statusLabel(p.status)}</span></div><p>${money(p.price)} <span>·</span> ${esc(p.place)} <span>·</span> ${esc(p.category)}</p><small>${Number(p.stock) || 0} unité(s) en stock</small></div></article>`).join('') : '<div class="seller-empty-state"><span aria-hidden="true">＋</span><h4>Votre première annonce vous attend</h4><p>Ajoutez un article pour le présenter aux acheteurs de Maplenou.</p></div>';
    document.getElementById('sellerWorkspaceBody').innerHTML = `<main class="seller-dashboard">
      <section class="seller-dashboard-hero"><div class="seller-avatar" aria-hidden="true">${esc(initials)}</div><div class="seller-welcome"><span class="seller-session-pill"><i aria-hidden="true"></i> Connecté en tant que vendeur</span><h3>Bonjour ${esc(firstName)}</h3><p>${esc(s.shop)} <span>·</span> ${esc(s.locality || 'Localité non renseignée')}</p></div><button class="btn seller-add-product" id="addProductOpen" ${s.status==='rejected'?'disabled':''}>＋ Ajouter un article</button></section>
      <section class="seller-profile-strip"><div><small>STATUT DE MON PROFIL</small><strong class="seller-account-state ${esc(s.status)}">${statusLabel(s.status)}</strong></div><div><small>CERTIFICATION</small><strong>${s.certified?'Certifiée':'En attente'}</strong></div><div><small>ABONNEMENT</small><strong>${statusLabel(s.subscriptionStatus)}</strong></div><p>Les certifications et abonnements sont simulés dans cette maquette de projet universitaire.</p></section>
      <section class="seller-metrics" aria-label="Résumé de mon activité"><article><span>Articles publiés</span><strong>${publishedCount}</strong><small>Visibles sur le marché</small></article><article><span>En modération</span><strong>${pendingCount}</strong><small>En attente de validation</small></article><article class="quota"><span>Quota aujourd’hui</span><strong>${premium?'∞':`${Math.max(0,3-count)} / 3`}</strong><small>${remaining}</small></article></section>
      ${s.certified && s.subscriptionStatus!=='active' ? `<section class="seller-plan-note"><p>L’abonnement vendeur permet de dépasser la limite gratuite et de demander la mise en avant.</p><button class="btn secondary" id="planRequest">Demander l’abonnement</button></section>` : ''}
      <section class="seller-listings-section"><div class="seller-section-heading"><div><span>MA BOUTIQUE</span><h3>Mes articles</h3><p>Suivez les annonces publiées et celles qui attendent la modération.</p></div><strong>${myListings.length} article(s)</strong></div><div class="seller-listing-grid">${listingCards}</div></section>
      <footer class="seller-dashboard-footer"><span>Connecté comme <b>${esc(s.name)}</b> · ${esc(s.phone)}</span><button class="report-link" id="sellerSignOut">Changer de profil / Se déconnecter</button></footer>
    </main>`;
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
    <dialog id="sellerWorkspaceDialog"><div class="modal-head"><h2>Mon espace vendeur</h2><button class="close" data-close="sellerWorkspaceDialog" aria-label="Fermer">×</button></div><div id="sellerWorkspaceBody"></div></dialog>
    <dialog id="reportDialog"><div class="modal-head"><h2>Signaler une annonce</h2><button class="close" data-close="reportDialog" aria-label="Fermer">×</button></div><form class="form" id="reportForm"><input type="hidden" name="productId"><div class="field"><label for="reportReason">Motif</label><select id="reportReason" name="reason"><option>Informations trompeuses</option><option>Prix incohérent</option><option>Produit potentiellement interdit</option><option>Suspicion d’arnaque</option><option>Autre incohérence</option></select></div><div class="field"><label for="reportDetails">Détails (facultatif)</label><textarea id="reportDetails" name="details" maxlength="500"></textarea></div><p class="form-note">Le signalement sera visible dans l’espace de modération de cette maquette.</p><button class="btn" type="submit">Envoyer le signalement</button></form></dialog>
    <dialog id="adminDialog"><div class="modal-head"><h2>Modération Maplenou</h2><button class="close" data-close="adminDialog" aria-label="Fermer">×</button></div><div class="admin-content" id="adminContent"></div></dialog>`;
  const sellerLoginMarkup='<dialog id="sellerLoginDialog" aria-labelledby="sellerLoginTitle"><div class="modal-head"><h2 id="sellerLoginTitle">Espace vendeur</h2><button class="close" data-close="sellerLoginDialog" aria-label="Fermer">×</button></div><form class="form" id="sellerLoginForm"><p class="form-note">Retrouvez votre profil avec le téléphone et le mot de passe créés à l’inscription. Les profils de cette maquette restent dans ce navigateur.</p><div class="field"><label for="sellerLoginPhone">Téléphone vendeur</label><input id="sellerLoginPhone" name="phone" type="tel" required autocomplete="tel"></div><div class="field"><label for="sellerLoginPassword">Mot de passe</label><input id="sellerLoginPassword" name="password" type="password" required autocomplete="current-password"></div><p id="sellerLoginFeedback" class="form-note" aria-live="polite"></p><button class="btn" type="submit">Se reconnecter</button><button class="report-link" type="button" id="sellerFirstAccessOpen">Première connexion ou ancien profil</button><button class="report-link" type="button" id="sellerLoginRegister">Créer un profil vendeur</button></form><form class="form" id="sellerFirstAccessForm" hidden><h3>Activer l’accès à un profil existant</h3><p class="prototype-note">Cette option associe un mot de passe au profil déjà enregistré sur cet appareil. Elle ne vérifie pas l’identité auprès d’un serveur.</p><div class="field"><label for="sellerFirstPhone">Téléphone du profil existant</label><input id="sellerFirstPhone" name="phone" type="tel" required autocomplete="tel"></div><div class="field"><label for="sellerFirstPassword">Nouveau mot de passe (8 caractères minimum)</label><input id="sellerFirstPassword" name="password" type="password" required minlength="8" autocomplete="new-password"></div><div class="field"><label for="sellerFirstConfirm">Confirmer le mot de passe</label><input id="sellerFirstConfirm" name="passwordConfirm" type="password" required minlength="8" autocomplete="new-password"></div><p id="sellerFirstFeedback" class="form-note" aria-live="polite"></p><button class="btn" type="submit">Enregistrer mon accès vendeur</button><button class="report-link" type="button" id="sellerBackToLogin">Retour à la connexion</button></form></dialog>'; document.getElementById('toast').insertAdjacentHTML('beforebegin', dialogs+sellerLoginMarkup);
  const sellerDashboardStyle=document.createElement('style');sellerDashboardStyle.textContent=`.seller-login-quick.is-seller-connected{display:flex;align-items:center;gap:9px;text-align:left;padding:8px 13px;border-radius:14px;background:#eff8f0;color:#185b36;border:1px solid #cfe8d5}.seller-nav-dot,.seller-session-pill i{display:inline-block;width:9px;height:9px;border-radius:50%;background:#27a464;box-shadow:0 0 0 4px #dff2e5}.seller-nav-copy{display:grid;gap:2px}.seller-nav-copy small{max-width:145px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;color:#52745d}.seller-dashboard{display:grid;gap:20px;padding:4px 2px 8px}.seller-dashboard-hero{display:flex;align-items:center;gap:16px;padding:22px;border-radius:20px;background:linear-gradient(120deg,#143c2b,#246247);color:white}.seller-avatar{display:grid;place-items:center;flex:0 0 58px;width:58px;height:58px;border-radius:18px;background:#ffffff24;font-weight:800;font-size:20px}.seller-welcome{flex:1}.seller-session-pill{display:inline-flex;align-items:center;gap:9px;padding:6px 10px;border-radius:99px;background:#ffffff18;font-size:12px}.seller-welcome h3{margin:12px 0 4px;font-size:24px}.seller-welcome p{margin:0;color:#d6eadc}.seller-add-product{white-space:nowrap;background:#e9b94e;color:#242411}.seller-profile-strip{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;padding:16px;border:1px solid #e5e8df;border-radius:16px;background:#fbfcf8}.seller-profile-strip>div{display:grid;gap:6px}.seller-profile-strip small,.seller-section-heading>div>span{font-size:10px;letter-spacing:.09em;color:#718077}.seller-profile-strip strong{font-size:14px;color:#253a2d}.seller-profile-strip p{grid-column:1/-1;margin:0;font-size:12px;color:#718077}.seller-account-state.pending{color:#9c6b13}.seller-account-state.approved{color:#207346}.seller-account-state.rejected{color:#b23d36}.seller-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.seller-metrics article{display:grid;gap:7px;padding:16px;border:1px solid #e6e9e1;border-radius:16px;background:#fff}.seller-metrics article>span,.seller-metrics small{font-size:12px;color:#6c776f}.seller-metrics article>strong{font-size:28px;color:#1e4832}.seller-metrics .quota{background:#fff8e9;border-color:#f2e2bd}.seller-plan-note{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:14px 16px;border-radius:14px;background:#f3f7f1}.seller-plan-note p{margin:0}.seller-listings-section{display:grid;gap:14px}.seller-section-heading{display:flex;align-items:end;justify-content:space-between;gap:12px}.seller-section-heading h3{margin:4px 0;font-size:20px}.seller-section-heading p{margin:0;font-size:13px;color:#718077}.seller-section-heading>strong{padding:7px 11px;border-radius:99px;background:#f1f4ef;font-size:12px}.seller-listing-grid{display:grid;gap:10px}.seller-listing-card{display:flex;align-items:center;gap:14px;padding:12px;border:1px solid #e8ebe5;border-radius:15px;background:white}.seller-listing-photo{flex:0 0 66px;width:66px;height:66px;overflow:hidden;border-radius:12px;background:#f1f3ee;display:grid;place-items:center;color:#79857b}.seller-listing-photo img{width:100%;height:100%;object-fit:cover}.seller-listing-info{min-width:0;flex:1}.seller-listing-title{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.seller-listing-title h4{margin:0;font-size:15px}.seller-listing-state{padding:4px 8px;border-radius:99px;background:#fff4dc;color:#886111;font-size:11px}.seller-listing-state.published{background:#e9f5ec;color:#247342}.seller-listing-info p{margin:6px 0;font-size:13px;color:#4f6154}.seller-listing-info small{font-size:11px;color:#758078}.seller-empty-state{padding:28px 18px;text-align:center;border:1px dashed #cfd8cd;border-radius:16px;background:#fafbf8}.seller-empty-state>span{font-size:30px;color:#2d7748}.seller-empty-state h4{margin:8px 0}.seller-empty-state p{margin:0;color:#718077;font-size:13px}.seller-dashboard-footer{display:flex;justify-content:space-between;align-items:center;gap:12px;padding-top:12px;border-top:1px solid #e8ebe5;font-size:12px;color:#68776d}.seller-dashboard-footer .report-link{margin:0}@media(max-width:620px){.seller-dashboard{gap:14px}.seller-dashboard-hero{flex-wrap:wrap;padding:17px}.seller-welcome{min-width:calc(100% - 80px)}.seller-welcome h3{font-size:20px}.seller-add-product{width:100%}.seller-profile-strip,.seller-metrics{grid-template-columns:1fr}.seller-profile-strip p{grid-column:1}.seller-plan-note,.seller-dashboard-footer{align-items:flex-start;flex-direction:column}.seller-section-heading{align-items:flex-start}.seller-listing-card{align-items:flex-start}.seller-login-quick.is-seller-connected{padding:7px 9px}.seller-nav-copy small{max-width:95px}}`;
document.head.appendChild(sellerDashboardStyle); 
  document.querySelectorAll('#productDialog [data-close],#sellerWorkspaceDialog [data-close],#reportDialog [data-close],#adminDialog [data-close],#sellerLoginDialog [data-close]').forEach(b=>b.addEventListener('click',()=>document.getElementById(b.dataset.close).close()));
  document.querySelector('.seller-panel p').textContent = 'Inscrivez votre activité, ajoutez vos produits et gérez vos annonces. 3 soumissions gratuites par jour ; après certification et abonnement confirmé, vos limites sont levées et vos produits peuvent être mis en avant.';
  document.querySelector('.steps-grid .step:nth-child(2) p').textContent = 'Ajoutez vos produits au panier et commandez sans créer de compte, par WhatsApp ou par appel si le vendeur a renseigné son numéro.';
  document.querySelector('.footer-links').insertAdjacentHTML('beforeend','<button class="footer-button" id="accountHubFooter">Mon compte / espace vendeur</button><button class="footer-button" id="adminOpen">Administration (accès sécurisé)</button>');
  document.querySelector('#checkoutForm .form-note').textContent = 'Aucun compte acheteur n’est nécessaire. Après validation, choisissez le vendeur à contacter par WhatsApp ou téléphone. Aucun paiement n’est effectué sur cette maquette.';
  document.querySelector('#checkoutForm button[type="submit"]').textContent = 'Préparer ma commande';
  document.querySelector('#cartDrawer .cart-total small').textContent = 'Paiement à convenir directement avec chaque vendeur.';
  document.querySelector('.demo-note')?.classList.add('prototype-note');
  document.querySelector('.demonstration-note')?.classList.add('prototype-note');
  document.querySelector('.demo-warning')?.classList.add('prototype-note');
  const sellerFormOld = document.getElementById('sellerForm');
  const sellerForm = sellerFormOld.cloneNode(true); sellerFormOld.replaceWith(sellerForm); sellerForm.querySelector('#sellerPhone').closest('.field').insertAdjacentHTML('afterend','<div class="field"><label for="sellerLocality">Ville / localité du vendeur</label><input id="sellerLocality" name="locality" maxlength="60" placeholder="Ex. Lomé, Kpalimé, Kara"><small>Cette localité aidera les acheteurs à repérer votre activité.</small></div><div class="field"><label for="sellerPassword">Mot de passe vendeur (8 caractères minimum)</label><input id="sellerPassword" name="password" type="password" required minlength="8" autocomplete="new-password"></div><div class="field"><label for="sellerPasswordConfirm">Confirmer le mot de passe</label><input id="sellerPasswordConfirm" name="passwordConfirm" type="password" required minlength="8" autocomplete="new-password"></div>');
  sellerForm.querySelector('.form-note').textContent = 'Inscription de démonstration : profil et accès enregistrés uniquement dans ce navigateur ; aucune authentification serveur n’est assurée.';
  sellerForm.querySelector('button[type="submit"]').textContent = 'Créer mon profil vendeur';
  sellerForm.addEventListener('submit', async e => {
    e.preventDefault(); const d=Object.fromEntries(new FormData(sellerForm));
    const phoneDigits=normalizedPhone(d.phone); if(phoneDigits.length<8||phoneDigits.length>15){showToast('Vérifiez le numéro de téléphone du vendeur.');return} if(!d.password||d.password.length<8||d.password!==d.passwordConfirm){showToast('Le mot de passe doit contenir au moins 8 caractères et les deux saisies doivent être identiques.');return} const passwordSalt=sellerPasswordSalt(),passwordHash=await sellerPasswordHash(d.password,passwordSalt);
    const s={id:'VEN-'+Date.now(),shop:d.shop,name:d.name,phone:d.phone,passwordSalt,passwordHash,locality:d.locality||'',category:d.category,story:d.story,cfeNumber:d.cfeNumber||'',nif:d.nif||'',atnCert:d.atnCert||'',formalizationHelp:!!d.formalizationHelp,status:'pending',certified:false,subscriptionStatus:'none',createdAt:new Date().toISOString()};
    sellers.unshift(s); currentSeller=s.id; write(STORE.sellers,sellers); write(STORE.currentSeller,currentSeller); syncSellerLoginButton(); window.dispatchEvent(new Event('maplenou:seller-session'));
    document.getElementById('sellerDialog').close(); renderSellerWorkspace(); document.getElementById('sellerWorkspaceDialog').showModal(); showToast('Profil vendeur créé dans cette démonstration.');
  });
  const checkoutOld=document.getElementById('checkoutForm'), checkoutForm=checkoutOld.cloneNode(true); checkoutOld.replaceWith(checkoutForm);
  const consent=document.createElement('label');consent.className='consent-line';consent.style.cssText='display:flex;gap:9px;align-items:flex-start;font-size:13px;line-height:1.45;margin:12px 0';consent.innerHTML='<input type="checkbox" name="shareConsent" required style="width:auto;margin:4px 0 0"> J’accepte que mon nom, mon téléphone, ma localité et le contenu de la commande soient inclus dans le message WhatsApp que je choisirai d’envoyer au vendeur.';checkoutForm.insertBefore(consent,checkoutForm.querySelector('button[type="submit"]'));
  document.getElementById('sellerOpen').addEventListener('click',()=>{if(currentSeller && sellerOf(currentSeller)){renderSellerWorkspace();document.getElementById('sellerWorkspaceDialog').showModal()}else document.getElementById('sellerDialog').showModal()});
  function syncSellerLoginButton(){const button=document.getElementById('sellerLoginOpen');const seller=currentSeller&&sellerOf(currentSeller);if(button){button.innerHTML=seller?`<span class="seller-nav-dot" aria-hidden="true"></span><span class="seller-nav-copy"><b>Connecté vendeur</b><small>${esc(seller.shop)}</small></span>`:'Connexion vendeur';button.setAttribute('aria-label',seller?`Espace vendeur de ${seller.shop}`:'Se connecter à l’espace vendeur');button.classList.toggle('is-seller-connected',!!seller)}}
function openSellerAccess(){if(currentSeller&&sellerOf(currentSeller)){renderSellerWorkspace();document.getElementById('sellerWorkspaceDialog').showModal();return}document.getElementById('sellerLoginForm').hidden=false;document.getElementById('sellerFirstAccessForm').hidden=true;document.getElementById('sellerLoginFeedback').textContent='';document.getElementById('sellerLoginDialog').showModal()}
const sellerLoginForm=document.getElementById('sellerLoginForm'),sellerFirstAccessForm=document.getElementById('sellerFirstAccessForm'),sellerLoginDialog=document.getElementById('sellerLoginDialog');


document.getElementById('sellerLoginRegister').addEventListener('click',()=>{sellerLoginDialog.close();document.getElementById('sellerDialog').showModal()});
document.getElementById('sellerFirstAccessOpen').addEventListener('click',()=>{sellerLoginForm.hidden=true;sellerFirstAccessForm.hidden=false;document.getElementById('sellerFirstPhone').value=document.getElementById('sellerLoginPhone').value;document.getElementById('sellerFirstFeedback').textContent=''});
document.getElementById('sellerBackToLogin').addEventListener('click',()=>{sellerFirstAccessForm.hidden=true;sellerLoginForm.hidden=false});
sellerLoginForm.addEventListener('submit',async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(sellerLoginForm));const s=sellers.find(x=>normalizedPhone(x.phone)===normalizedPhone(d.phone));const feedback=document.getElementById('sellerLoginFeedback');if(!s){feedback.textContent='Aucun profil vendeur correspondant à ce téléphone dans ce navigateur.';return}if(!s.passwordHash||!s.passwordSalt){feedback.textContent='Ce profil ancien doit activer son accès local une première fois.';sellerLoginForm.hidden=true;sellerFirstAccessForm.hidden=false;document.getElementById('sellerFirstPhone').value=d.phone;return}const hash=await sellerPasswordHash(d.password,s.passwordSalt);if(hash!==s.passwordHash){feedback.textContent='Téléphone ou mot de passe incorrect.';return}currentSeller=s.id;write(STORE.currentSeller,currentSeller);sellerLoginDialog.close();syncSellerLoginButton();window.dispatchEvent(new Event('maplenou:seller-session'));renderSellerWorkspace();document.getElementById('sellerWorkspaceDialog').showModal()});
sellerFirstAccessForm.addEventListener('submit',async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(sellerFirstAccessForm));const feedback=document.getElementById('sellerFirstFeedback');if(d.password.length<8||d.password!==d.passwordConfirm){feedback.textContent='Le mot de passe doit contenir au moins 8 caractères et les saisies doivent correspondre.';return}const matches=sellers.filter(x=>normalizedPhone(x.phone)===normalizedPhone(d.phone)).sort((a,b)=>(b.status==='approved')-(a.status==='approved'));const seller=matches[0];if(!seller){feedback.textContent='Aucun profil existant avec ce téléphone dans ce navigateur.';return}seller.passwordSalt=sellerPasswordSalt();seller.passwordHash=await sellerPasswordHash(d.password,seller.passwordSalt);write(STORE.sellers,sellers);currentSeller=seller.id;write(STORE.currentSeller,currentSeller);sellerLoginDialog.close();syncSellerLoginButton();window.dispatchEvent(new Event('maplenou:seller-session'));renderSellerWorkspace();document.getElementById('sellerWorkspaceDialog').showModal()});
syncSellerLoginButton();

  document.getElementById('adminOpen').addEventListener('click',async()=>{if(!await authorizeAdmin())return;renderAdmin();document.getElementById('adminDialog').showModal()});
  document.getElementById('sellerWorkspaceBody').addEventListener('click',e=>{
    if(e.target.id==='addProductOpen') document.getElementById('productDialog').showModal();
    if(e.target.id==='sellerSignOut'){currentSeller=null;write(STORE.currentSeller,null);renderSellerWorkspace();syncSellerLoginButton();window.dispatchEvent(new Event('maplenou:seller-session'));showToast('Profil vendeur déconnecté de cette démonstration.');}
    if(e.target.id==='planRequest'){const s=sellerOf(currentSeller);if(!s?.certified){showToast('La certification doit être validée avant l’abonnement.');return}s.subscriptionStatus='requested';write(STORE.sellers,sellers);renderSellerWorkspace();showToast('Demande d’abonnement ajoutée à la modération.');}
  });
  document.getElementById('productForm').addEventListener('submit',async e=>{
    e.preventDefault(); const form=e.currentTarget; const s=sellerOf(currentSeller); if(!s){showToast('Inscrivez d’abord votre activité.');return}
    if(s.status==='rejected'){showToast('Votre profil doit être validé avant de soumettre un produit.');return}
    if(!isPremium(s)&&dailyCount(s.id)>=3){showToast('Limite de 3 produits gratuits atteinte aujourd’hui.');return}
    const d=Object.fromEntries(new FormData(e.currentTarget));let imageData='';const file=document.getElementById('productImage').files[0];
    if(file){if(!file.type.startsWith('image/')){showToast('Choisissez une image valide.');return}if(file.size>12*1024*1024){showToast('La photo doit faire moins de 12 Mo.');return}try{imageData=await compressImage(file)}catch{showToast('Impossible de lire cette photo.');return}}
    const p={id:Date.now()+Math.floor(Math.random()*1000),sellerId:s.id,seller:s.shop,sellerPhone:s.phone,category:d.category,place:d.place,region:d.region,origin:d.origin,producer:d.producer,stock:Number(d.stock||0),name:d.name,desc:d.desc,price:Number(d.price),photo:'0% 0%',art:categoryArt(d.category),imageData,createdAt:new Date().toISOString(),status:'pending',featured:false,tag:'En attente de validation'};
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
    if(action==='certify'){const s=sellerOf(id);if(s&&s.status==='approved'&&s.cfeNumber&&s.nif){s.certified=true}else showToast('Validez le vendeur et verifiez ses references CFE et NIF avant certification.')}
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
    checkoutForm.querySelector(".form-note").textContent="Parcours de démonstration : vous choisirez un moyen de paiement simulé. Aucune transaction réelle n’est effectuée. Les vendeurs seront contactés par WhatsApp selon votre choix.";
    const geoWrap=document.createElement("div");geoWrap.className="geo-filters";
    geoWrap.innerHTML='<select class="sort" id="regionFilter" aria-label="Filtrer par région"><option value="">Toutes les régions</option><option>Maritime</option><option>Plateaux</option><option>Centrale</option><option>Kara</option><option>Savanes</option></select><select class="sort" id="cityFilter" aria-label="Filtrer par localité du vendeur"><option value="">Toutes les localités</option><option>Lomé</option><option>Kpalimé</option><option>Atakpamé</option><option>Sokodé</option><option>Kara</option><option>Dapaong</option><option>Kovié</option><option>Tsévié</option><option>Agou</option></select>';
    filterBox.insertBefore(geoWrap,sortSelectEl);
    const regionFilter=geoWrap.querySelector("#regionFilter"), cityFilter=geoWrap.querySelector("#cityFilter");function syncLocalityOptions(){const selected=cityFilter.value;const values=[...new Set([...allProducts.map(sellerLocalityOf),...sellers.map(function(s){return s.locality||""})].filter(Boolean))];values.forEach(function(value){if(![...cityFilter.options].some(function(o){return o.value===value})){const option=document.createElement("option");option.value=value;option.textContent=value;cityFilter.appendChild(option)}});cityFilter.value=selected}syncLocalityOptions();
    productPhone=function(p){return (p&&p.sellerId&&sellerOf(p.sellerId)?.phone)||p?.sellerPhone||""};
    function verifiedSeller(p){const s=p.sellerId?sellerOf(p.sellerId):null;return !!(s&&s.status==="approved"&&s.certified)}
    function makeProductCard(p){
      const phone=productPhone(p),tel=telPhone(phone),sellerOk=verifiedSeller(p),originOk=!!p.originCertified;
      const itemMessage="Bonjour, je souhaite acheter "+p.name+" ("+money(p.price)+").";
      const imageAlt='Photo de '+p.name+', proposé par '+p.seller+' à '+(sellerLocalityOf(p)||'au Togo');const img=p.imageData?'<img class="product-photo uploaded-photo" src="'+esc(p.imageData)+'" alt="'+esc(imageAlt)+'">':'<img class="product-photo" src="'+productSheet+'" alt="'+esc(imageAlt)+'" style="left:-'+(parseFloat(p.photo||"0%")*3)+'%;top:-'+parseFloat((p.photo||"0% 0%").split(" ")[1])+'%">';
      const badges=(sellerOk||originOk)?'<div class="verify-badges">'+(sellerOk?'<span class="verify-badge" title="Dans cette maquette, l’administrateur a validé l’identité et les références CFE/NIF fournies ; les pièces qualité sont examinées lorsqu’elles s’appliquent. Ce badge ne remplace pas une autorisation officielle.">✓ Vendeur vérifié</span>':'')+(originOk?'<span class="verify-badge origin" title="Origine locale examinée manuellement dans le cadre de la maquette ; ce macaron ne constitue pas une certification officielle.">🇹🇬 Made in Togo</span>':'')+'</div>':'';
      const stock=Number(p.stock||0),stockLabel=stock<=0?"Indisponible":stock<=5?"Stock faible · "+stock+" unité(s)":"Disponible · "+stock+" unité(s)";
      const trace='<div class="product-trace"><span><b>Origine :</b> '+esc(p.origin||"À préciser")+'</span><span><b>Producteur :</b> '+esc(p.producer||p.seller)+'</span></div>';
      const contact=phone?'<a class="mini-action" href="'+whatsappUrl(phone,itemMessage)+'" target="_blank" rel="noopener">Commander WhatsApp</a><a class="mini-action secondary" href="tel:'+tel+'">Appeler</a><a class="mini-action secondary" href="'+whatsappUrl(phone,"Bonjour, je souhaite demander un devis en gros (B2B) pour "+p.name+". Quantité souhaitée : à préciser. Merci.")+'" target="_blank" rel="noopener">Devis en gros (B2B)</a>':'<span class="contact-pending">Contact vendeur non renseigné</span>';
      return '<article class="product-card"><div class="product-art '+categoryArt(p.category)+' photo">'+img+'<span class="badge">'+(p.featured?"Vendeur certifié · à la une":esc(p.tag||"Produit local"))+'</span>'+badges+'<button class="favorite '+(favorites.has(p.id)?"on":"")+'" data-fav="'+esc(p.id)+'" aria-label="'+(favorites.has(p.id)?"Retirer des":"Ajouter aux")+' favoris">'+(favorites.has(p.id)?"♥":"♡")+'</button></div><div class="product-info"><div class="product-type">'+esc(p.category)+" · "+esc(p.place||"Togo")+" · "+esc(regionOf(p))+'</div><div class="seller-location">Localité du vendeur : '+esc(sellerLocalityOf(p)||"non renseignée")+'</div><h3>'+esc(p.name)+'</h3><div class="seller">par '+esc(p.seller)+'</div><p class="product-desc">'+esc(p.desc||"Produit proposé par un vendeur local.")+'</p>'+trace+'<div class="stock-state '+(stock<=0?"out":stock<=5?"low":"")+'">'+stockLabel+'</div><div class="product-bottom"><span class="price">'+money(p.price)+' <small>/ unité</small></span><button class="add" data-add="'+esc(p.id)+'" aria-label="Ajouter '+esc(p.name)+' au panier" '+(stock<=0?"disabled":"")+'>+</button></div><div class="contact-actions">'+contact+'<button class="report-link" data-report="'+esc(p.id)+'">Signaler une incohérence</button></div></div></article>';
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
      const root=document.getElementById("adminContent");
      const pendingSellers=sellers.filter(function(s){return s.status!=="rejected"});
      const pendingListings=listings.filter(function(p){return p.status==="pending"});
      const pendingPlans=sellers.filter(function(s){return s.subscriptionStatus==="requested"});
      const openReports=reports.filter(function(r){return r.status!=="resolved"});
      root.innerHTML='<div class="admin-summary"><span><b>'+pendingSellers.filter(function(s){return s.status==="pending"}).length+'</b> vendeurs à valider</span><span><b>'+pendingListings.length+'</b> annonces à examiner</span><span><b>'+openReports.length+'</b> signalements ouverts</span></div><h3>Inscriptions vendeurs</h3>'+
        (pendingSellers.length?pendingSellers.map(function(s){return '<article class="admin-row"><div><b>'+esc(s.shop)+'</b><small>'+esc(s.name)+' · '+esc(s.category)+' · '+esc(s.phone)+'</small><small>Compte : '+statusLabel(s.status)+' · Certification : '+(s.certified?"validée":"non validée")+' · Abonnement : '+statusLabel(s.subscriptionStatus)+'</small><small>Références déclarées — CFE : '+esc(s.cfeNumber||"non renseigné")+' · NIF : '+esc(s.nif||"non renseigné")+' · ATN : '+esc(s.atnCert||"facultatif / non renseigné")+'</small><small>'+esc(s.story||"")+'</small></div><div class="admin-actions">'+(s.status==="pending"?'<button class="mini-action" data-admin="approve-seller" data-id="'+esc(s.id)+'">Valider</button>':'')+(!s.certified&&s.status==="approved"&&s.cfeNumber&&s.nif?'<button class="mini-action" data-admin="certify" data-id="'+esc(s.id)+'">Certifier vendeur</button>':'')+(s.subscriptionStatus==="requested"?'<button class="mini-action" data-admin="activate-plan" data-id="'+esc(s.id)+'">Confirmer abonnement démo</button>':'')+'</div></article>'}).join(""):'<p class="form-note">Aucune inscription vendeur.</p>')+
        '<h3>Produits soumis</h3>'+(pendingListings.length?pendingListings.map(function(p){return '<article class="admin-row"><div><b>'+esc(p.name)+'</b><small>'+esc(p.seller)+' · '+esc(p.place)+' · '+esc(p.region)+' · '+money(p.price)+'</small><small>Origine : '+esc(p.origin||"non renseignée")+' · Producteur : '+esc(p.producer||"non renseigné")+' · Stock : '+esc(p.stock)+'</small><small>Statut : '+statusLabel(p.status)+' · Origine certifiée : '+(p.originCertified?"oui":"non")+'</small></div><div class="admin-actions">'+(!p.originCertified?'<button class="mini-action" data-admin="certify-origin" data-id="'+esc(p.id)+'">Certifier origine locale</button>':'')+'<button class="mini-action" data-admin="publish-product" data-id="'+esc(p.id)+'">Publier</button><button class="mini-action secondary" data-admin="hide-product" data-id="'+esc(p.id)+'">Refuser</button></div></article>'}).join(""):'<p class="form-note">Aucune annonce en attente.</p>')+
        '<h3>Abonnements</h3>'+(pendingPlans.length?pendingPlans.map(function(s){return '<article class="admin-row"><div><b>'+esc(s.shop)+'</b><small>Demande d’abonnement vendeur à confirmer (simulation).</small></div><div class="admin-actions"><button class="mini-action" data-admin="activate-plan" data-id="'+esc(s.id)+'">Activer en simulation</button></div></article>'}).join(""):'<p class="form-note">Aucune demande.</p>')+
        '<h3>Signalements</h3>'+(reports.length?reports.map(function(r){return '<article class="admin-row"><div><b>'+esc(r.reason)+' · '+esc(r.productName)+'</b><small>'+esc(r.details||"Aucun détail")+' · '+new Date(r.createdAt).toLocaleString("fr-FR")+'</small><small>Statut : '+statusLabel(r.status)+'</small></div><div class="admin-actions">'+(r.status!=="resolved"?'<button class="mini-action" data-admin="resolve-report" data-id="'+esc(r.id)+'">Traiter</button>':'')+'<button class="mini-action secondary" data-admin="hide-report-product" data-id="'+esc(r.productId)+'">Masquer le produit</button></div></article>'}).join(""):'<p class="form-note">Aucun signalement ouvert.</p>')+
        '<p class="demo-warning">Espace protégé par vérification serveur. Les données de cette maquette restent locales au navigateur. Les références KYC et certifications sont fictives en soutenance.</p>';
    };
    document.getElementById("adminContent").addEventListener("click",async function(e){const b=e.target.closest('[data-admin="certify-origin"]');if(!b)return;if(!await authorizeAdmin())return;const p=listings.find(function(x){return String(x.id)===b.dataset.id});if(p&&p.status==="pending"&&p.origin){p.originCertified=true;write(STORE.listings,listings);addStoredListings();renderAdmin();render()}});
    const totalFor=function(items){return items.reduce(function(n,x){return n+x.product.price*x.qty},0)};
    escapeOrderMessage=function(name,phone,area,items,mode,payment,overallTotal){
      const lines=items.map(function(x){return "• "+x.product.name+" × "+x.qty+" = "+money(x.product.price*x.qty)}).join("\n");
      return "Bonjour, je souhaite commander sur Maplenou.\nClient : "+name+"\nTéléphone : "+phone+"\nVille/quartier : "+area+"\nRéception : "+mode+"\nPaiement choisi (simulation) : "+payment+"\n\nArticles de ce vendeur :\n"+lines+"\nSous-total vendeur : "+money(totalFor(items))+"\nTotal du panier : "+money(overallTotal);
    };
    // Un seul gestionnaire prépare le reçu et les messages destinés à chaque vendeur.
    checkoutForm.addEventListener("submit",function(e){
      e.preventDefault();
      const d=Object.fromEntries(new FormData(checkoutForm)),items=cartItems();
      if(!items.length){showToast("Votre panier est vide.");return}
      const allTotal=totalFor(items),groups=new Map();
      items.forEach(function(item){const key=item.product.sellerId||item.product.seller;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(item)});
      const actions=Array.from(groups.entries()).map(function(entry){
        const group=entry[1],p=group[0].product,phone=productPhone(p);
        const message=escapeOrderMessage(d.name,d.phone,d.area,group,d.mode,d.payment,allTotal);
        return phone?'<article class="order-contact"><b>'+esc(p.seller)+'</b><a class="mini-action" target="_blank" rel="noopener" href="'+whatsappUrl(phone,message)+'">Envoyer le récapitulatif sur WhatsApp</a><a class="mini-action secondary" href="tel:'+telPhone(phone)+'">Appeler '+esc(p.seller)+'</a></article>':'<article class="order-contact"><b>'+esc(p.seller)+'</b><small>Coordonnées absentes de cette fiche de démonstration.</small></article>';
      }).join("");
      const reference="MAP-"+Date.now().toString().slice(-6),createdAt=new Date().toLocaleString("fr-FR");
      const activeCustomer=customerRead("maplenou-customer-profile-v1",null);
      if(activeCustomer&&activeCustomer.email){
        const customerHistory=customerRead("maplenou-customer-orders-v1",[]);
        customerHistory.unshift({reference:reference,createdAt:new Date().toISOString(),payment:d.payment||"À convenir avec le vendeur",total:allTotal,customerEmail:activeCustomer.email,items:items.map(function(item){return {name:item.product.name,quantity:item.qty,unitPrice:item.product.price,seller:item.product.seller}})});
        customerWrite("maplenou-customer-orders-v1",customerHistory);
      }
      writeStore("maplenou-orders",[{reference:reference,createdAt:new Date().toISOString(),payment:d.payment,total:allTotal,items:items.map(function(x){return {name:x.product.name,quantity:x.qty,unitPrice:x.product.price}})}].concat(readStore("maplenou-orders",[])));
      cart={};writeStore("maplenou-cart",cart);renderCart();checkoutForm.hidden=true;
      const success=document.getElementById("orderSuccess");success.hidden=false;
      success.innerHTML='<div class="check">✓</div><h3>Commande simulée préparée</h3><div class="receipt-card"><strong>Reçu de démonstration · '+reference+'</strong><p>Date : '+createdAt+'</p><p>Moyen choisi : '+esc(d.payment)+' (simulation)</p><p>Total indicatif : <strong>'+money(allTotal)+'</strong></p><p>Aucun débit n’a été effectué.</p></div><p>Envoyez à chaque vendeur le récapitulatif exact de ses articles par WhatsApp.</p>'+actions+'<button class="btn" type="button" id="finishOrder">Retour au marché</button>';
      document.getElementById("finishOrder").addEventListener("click",function(){document.getElementById("checkoutDialog").close();checkoutForm.hidden=false;success.hidden=true;checkoutForm.reset()});
    });
    document.getElementById("productGrid").addEventListener("click",function(e){
      const quote=e.target.closest("a[href*='wa.me']");
      if(quote&&quote.textContent.includes("Devis en gros")){const p=allProducts.find(function(x){return String(x.id)===quote.closest(".product-card")?.querySelector("[data-report]")?.dataset.report});if(p){const phone=productPhone(p),message="Bonjour, je souhaite un devis B2B pour "+p.name+". Origine : "+(p.origin||"à préciser")+". Stock affiché : "+Number(p.stock||0)+" unité(s). Merci de préciser vos tarifs de gros.";quote.href=whatsappUrl(phone,message)}}
    });
    document.querySelector(".footer-links").insertAdjacentHTML("beforeend",'<button class="footer-button" type="button" id="maplenouReset">Mode démonstration · Réinitialiser</button><button class="footer-button" type="button" data-legal-open="terms">CGU / CGV</button><button class="footer-button" type="button" data-legal-open="privacy">Confidentialité</button>');
    document.querySelector(".footer-links").insertAdjacentHTML("beforeend", '<button class="footer-button" type="button" data-policy-open="notice">Mentions légales</button><button class="footer-button" type="button" data-policy-open="criteria">Critères de vérification des vendeurs</button>');document.getElementById("maplenouReset").addEventListener("click",function(){if(!window.confirm("Effacer les données de démonstration Maplenou enregistrées dans ce navigateur ?"))return;Object.keys(localStorage).filter(function(k){return k.startsWith("maplenou-")}).forEach(function(k){localStorage.removeItem(k)});location.reload()});
    const legalHtml='<dialog class="legal-dialog" id="termsDialog" aria-labelledby="termsTitle"><div class="modal-head"><h2 id="termsTitle">Conditions d’utilisation et de vente — projet</h2><button class="close" data-legal-close="termsDialog" aria-label="Fermer">×</button></div><p class="kyc-note">Projet pédagogique : brouillon à faire valider juridiquement et à compléter avant une activité réelle.</p><h3>1. Rôle de Maplenou</h3><p>Maplenou met en relation acheteurs et vendeurs. Chaque vendeur reste responsable de son identité, de l’exactitude des annonces, de la disponibilité, des prix, de la conformité et de la livraison. Un badge Maplenou ne vaut pas certification délivrée par une autorité publique.</p><h3>2. Commandes et paiement</h3><p>Le panier prépare une demande de commande. Disponibilité, retrait ou livraison et paiement sont à confirmer avec le vendeur. Mixx by Yas, Flooz et paiement à la livraison sont ici simulés : aucune transaction réelle n’a lieu.</p><h3>3. Informations à compléter</h3><p>Avant mise en service, renseigner l’identité juridique de l’éditeur, son adresse et contacts, les modalités de réclamation, frais, livraison, retour et remboursement, ainsi que les obligations applicables aux vendeurs. Référence de travail : loi togolaise n° 2017-007 du 22 juin 2017 relative aux transactions électroniques.</p><p><a href="https://jo.gouv.tg/sites/default/files/JO/JOS_07_07_2017-62E%20ANNEE%20N%C2%B021%20QUARTO.pdf#page=16" target="_blank" rel="noopener">Journal officiel — loi n° 2017-007</a></p></dialog><dialog class="legal-dialog" id="privacyDialog" aria-labelledby="privacyTitle"><div class="modal-head"><h2 id="privacyTitle">Politique de confidentialité — maquette</h2><button class="close" data-legal-close="privacyDialog" aria-label="Fermer">×</button></div><p class="kyc-note">Brouillon pédagogique : l’éditeur et le responsable de traitement doivent être identifiés ; validation IPDCP/juridique à effectuer avant collecte réelle.</p><h3>Données et stockage</h3><p>La démonstration peut conserver dans le navigateur les profils vendeurs, références CFE/NIF/ATN saisies, annonces, stock, commandes, favoris et signalements. Ces informations restent dans le stockage local de ce navigateur et ne sont pas synchronisées entre visiteurs.</p><h3>Commandes et choix</h3><p>Les coordonnées et le récapitulatif d’achat ne sont transmis au vendeur que lorsque l’acheteur choisit d’ouvrir WhatsApp ou d’appeler. Les paiements affichés sont simulés. N’entrez pas de vrais identifiants, documents ou données sensibles dans la maquette.</p><h3>Effacement et droits</h3><p>Le bouton « Mode démonstration · Réinitialiser » efface les données Maplenou du navigateur. Avant exploitation réelle, préciser les finalités, base juridique, destinataires, conservation, sécurité, contact et modalités d’exercice des droits auprès de l’IPDCP.</p><p>Référence : loi n° 2019-014 du 29 octobre 2019 relative à la protection des données à caractère personnel.</p><p><a href="https://jo.gouv.tg/sites/default/files/JO/JOS_29_10_2019-64E%20ANNEE%20N%C2%B026%20TER.pdf#page=1" target="_blank" rel="noopener">Journal officiel — loi n° 2019-014</a> · <a href="https://ipdcp.tg/" target="_blank" rel="noopener">IPDCP</a></p></dialog>';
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
    if(catalogNote) catalogNote.textContent="Catalogue d’illustration du projet universitaire : vendeurs, produits, prix et disponibilités sont fictifs. Les annonces réelles seront publiées après validation.";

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
    // Optional buyer profile for the static GitHub Pages demonstration.
    const customerProfileKey="maplenou-customer-profile-v1",customerOrdersKey="maplenou-customer-orders-v1";
    const customerRead=function(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
    const customerWrite=function(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}};
    let customerProfile=customerRead(customerProfileKey,null);
    const customerButton=document.createElement("button");customerButton.type="button";customerButton.id="customerAccountOpen";customerButton.className="mini-action secondary customer-account-button";customerButton.setAttribute("aria-label","Ouvrir mon compte client");customerButton.textContent="Mon compte";
    const headActionsForCustomer=document.querySelector(".head-actions"),navForCustomer=document.getElementById("mainNav"),searchForCustomer=document.getElementById("searchForm");
    headActionsForCustomer.insertBefore(customerButton,searchForCustomer);
    const customerStyle=document.createElement("style");customerStyle.textContent=`.customer-account-button{display:flex;align-items:center;gap:8px;white-space:nowrap}.account-hub-dialog{width:min(600px,calc(100vw - 28px));max-height:90vh;border:0;border-radius:22px;padding:0;background:#fffdf8;color:#1f3028;box-shadow:0 28px 90px #102c2038}.account-hub-body{padding:6px 24px 24px}.account-hub-intro{margin:4px 0 20px;color:#627168}.account-role-grid{display:grid;gap:11px}.account-role-card{display:flex;align-items:center;gap:14px;width:100%;padding:16px;border:1px solid #e1e8de;border-radius:16px;background:#fff;text-align:left;color:inherit;cursor:pointer;transition:transform .18s ease,border-color .18s ease,box-shadow .18s ease}.account-role-card:hover{transform:translateY(-2px);border-color:#8bad79;box-shadow:0 9px 24px #193b2514}.account-role-card>span:nth-child(2){display:grid;gap:4px;flex:1}.account-role-card strong{font-size:15px}.account-role-card small{color:#708076;font-size:12px}.account-role-icon{display:grid;place-items:center;width:46px;height:46px;border-radius:14px;background:#edf4e8;color:#285c3b;font-size:22px}.account-social{margin-top:20px}.account-divider{display:flex;align-items:center;gap:12px;color:#89948c;font-size:12px}.account-divider:before,.account-divider:after{content:"";height:1px;flex:1;background:#e7e9e2}.account-social-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:13px}.social-option{display:grid;grid-template-columns:34px 1fr;align-items:center;gap:2px 10px;padding:11px 13px;border:1px solid #e6e9e2;border-radius:14px;background:#f8f9f6;text-align:left;color:#66736b;cursor:not-allowed;opacity:.78}.social-option small{grid-column:2;font-size:10px;color:#8b6b25}.google-mark,.facebook-mark{grid-row:span 2;display:grid;place-items:center;width:30px;height:30px;border-radius:9px;background:white;font-weight:900;font-size:19px}.google-mark{color:#4285f4}.facebook-mark{background:#1877f2;color:#fff}.account-setup-note{margin:10px 0 0;font-size:11px;line-height:1.5;color:#718077}.account-hub-foot{display:flex;justify-content:space-between;align-items:center;gap:12px;padding-top:18px;margin-top:18px;border-top:1px solid #e8ebe5;font-size:12px;color:#6e7c72}.account-hub-foot .report-link{margin:0}@media(max-width:520px){.account-hub-body{padding:4px 17px 20px}.account-hub-foot{align-items:flex-start;flex-direction:column}}.customer-account-button.is-registered{background:#eff8f0;color:#185b36;border-color:#cfe8d5}.customer-account-button .customer-dot{width:8px;height:8px;border-radius:50%;background:#27a464}.customer-account-dialog{width:min(680px,calc(100vw - 28px));max-height:min(88vh,850px);overflow:auto}.customer-account-body{padding:4px 24px 25px}.customer-account-body p{line-height:1.6}.customer-demo-note{padding:12px 14px;background:#f3f5eb;border:1px solid #e3e9d7;border-radius:14px;color:#536457;font-size:13px}.customer-consent{display:flex;gap:10px;align-items:flex-start;font-size:13px;line-height:1.45}.customer-consent input{width:auto;margin-top:4px}.customer-history{display:grid;gap:12px;margin:16px 0}.customer-order-card{padding:15px;border:1px solid #e1e7db;border-radius:16px;background:#fff}.customer-order-card h3{margin:0 0 5px;font-size:17px}.customer-order-card p{margin:4px 0;color:#5e6e63;font-size:13px}.customer-account-actions{display:flex;flex-wrap:wrap;gap:10px;margin:18px 0}.customer-preferences{display:grid;gap:10px;margin:14px 0}.customer-checkout-note{padding:11px 13px;border-radius:12px;background:#f4f5ed;font-size:12px;color:#617168}@media(max-width:760px){.customer-account-button.nav-customer-account{margin:8px 0;width:max-content}.customer-account-body{padding:4px 17px 22px}}`;
    document.head.appendChild(customerStyle);
    document.body.insertAdjacentHTML("beforeend",'<dialog id="customerAccountDialog" class="customer-account-dialog" aria-labelledby="customerAccountTitle"><div class="modal-head"><h2 id="customerAccountTitle">Mon compte client</h2><button class="close" type="button" data-customer-close aria-label="Fermer">×</button></div><div class="customer-account-body" id="customerAccountBody"></div></dialog>');
    const customerDialog=document.getElementById("customerAccountDialog"),customerBody=document.getElementById("customerAccountBody");
    function renderCustomerAccount(editing){
      customerProfile=customerRead(customerProfileKey,null);
      if(customerProfile&&!editing){
        const history=customerRead(customerOrdersKey,[]).filter(function(order){return order.customerEmail===customerProfile.email});
        const ordersHtml=history.length?'<div class="customer-history">'+history.map(function(order){const articleList=(order.items||[]).map(function(item){return '<li>'+esc(item.name)+' × '+Number(item.quantity||1)+' — '+money(Number(item.unitPrice||0)*Number(item.quantity||1))+'</li>'}).join("");return '<article class="customer-order-card"><h3>Commande '+esc(order.reference)+'</h3><p>'+esc(new Date(order.createdAt).toLocaleString("fr-FR"))+' · '+money(order.total)+'</p><ul>'+articleList+'</ul><p>Commande de démonstration · '+esc(order.payment||"à convenir avec le vendeur")+'</p></article>'}).join("")+'</div>':'<div class="customer-demo-note">Aucun achat enregistré pour le moment. Les prochaines commandes passées avec ce profil apparaîtront ici.</div>';
        customerBody.innerHTML='<section><p>Bonjour <strong>'+esc(customerProfile.name)+'</strong> · '+esc(customerProfile.email)+'</p><h3>Mes préférences e-mail</h3><p>Promotions : <strong>'+(customerProfile.promotions?"activées":"désactivées")+'</strong><br>Nouveaux articles : <strong>'+(customerProfile.newProducts?"activées":"désactivées")+'</strong></p><h3>Mon historique d’achats</h3>'+ordersHtml+'<div class="customer-account-actions"><button type="button" class="btn" id="editCustomerPreferences">Modifier mes préférences</button><button type="button" class="mini-action secondary" id="customerLogout">Fermer ma session</button></div><p class="customer-demo-note">Profil et historique enregistrés uniquement dans ce navigateur pour la démonstration. Aucun e-mail n’est envoyé depuis le site actuel.</p></section>';
        document.getElementById("editCustomerPreferences").addEventListener("click",function(){renderCustomerAccount(true)});
        document.getElementById("customerLogout").addEventListener("click",function(){localStorage.removeItem(customerProfileKey);customerProfile=null;syncCustomerButton();renderCustomerAccount(false)});
        return;
      }
      customerBody.innerHTML='<p>Créez un profil facultatif pour retrouver vos commandes sur cet appareil et choisir les alertes que vous souhaitez recevoir. Vous pouvez aussi continuer vos achats sans compte.</p><form id="customerSignupForm" class="form"><div class="field"><label for="customerName">Nom complet</label><input id="customerName" name="name" autocomplete="name" maxlength="80" required></div><div class="field"><label for="customerEmail">Adresse e-mail</label><input id="customerEmail" name="email" type="email" autocomplete="email" maxlength="160" required></div><fieldset class="customer-preferences"><legend>Mes notifications (facultatives)</legend><label class="customer-consent"><input type="checkbox" name="promotions"> Recevoir les offres et promotions Maplenou par e-mail.</label><label class="customer-consent"><input type="checkbox" name="newProducts"> Recevoir les alertes de nouveaux articles par e-mail.</label><label class="customer-consent"><input type="checkbox" name="emailConsent"> J’accepte l’utilisation de mon adresse pour les notifications sélectionnées.</label></fieldset><p class="customer-demo-note">Mode démonstration : votre profil et vos choix restent dans ce navigateur. Les e-mails ne seront envoyés qu’après connexion du site à un serveur et à un service d’envoi.</p><div class="customer-account-actions"><button type="submit" class="btn">Enregistrer mon profil</button><button type="button" class="mini-action secondary" data-customer-guest>Continuer sans compte</button></div><p id="customerSignupFeedback" role="status" aria-live="polite"></p></form>';
      const form=document.getElementById("customerSignupForm");
      if(customerProfile){form.elements.name.value=customerProfile.name||"";form.elements.email.value=customerProfile.email||"";form.elements.promotions.checked=!!customerProfile.promotions;form.elements.newProducts.checked=!!customerProfile.newProducts;form.elements.emailConsent.checked=!!customerProfile.promotions||!!customerProfile.newProducts}
      form.addEventListener("submit",function(event){event.preventDefault();const data=Object.fromEntries(new FormData(form));if((data.promotions||data.newProducts)&&!data.emailConsent){document.getElementById("customerSignupFeedback").textContent="Cochez le consentement pour activer les notifications par e-mail.";return}const email=String(data.email||"").trim().toLowerCase();const previous=customerRead(customerProfileKey,null);customerProfile={name:String(data.name||"").trim(),email:email,promotions:!!data.promotions,newProducts:!!data.newProducts,createdAt:previous?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()};if(!customerWrite(customerProfileKey,customerProfile)){document.getElementById("customerSignupFeedback").textContent="Enregistrement impossible dans le stockage de démonstration.";return}syncCustomerButton();renderCustomerAccount(false)});
      form.querySelector("[data-customer-guest]").addEventListener("click",function(){customerDialog.close()});
    }
    function syncCustomerButton(){customerProfile=customerRead(customerProfileKey,null);const activeSeller=currentSeller&&sellerOf(currentSeller);customerButton.classList.toggle("is-registered",!!customerProfile||!!activeSeller);customerButton.innerHTML=activeSeller?'<span class="customer-dot" aria-hidden="true"></span>Espace vendeur · '+esc(activeSeller.shop):customerProfile?'<span class="customer-dot" aria-hidden="true"></span>Mon compte · '+esc(customerProfile.name.split(/\s+/)[0]):"Mon compte";customerButton.setAttribute("aria-label",activeSeller?"Ouvrir le compte vendeur de "+activeSeller.shop:customerProfile?"Ouvrir le compte de "+customerProfile.name:"Ouvrir Mon compte Maplenou")}
    syncCustomerButton();window.addEventListener('maplenou:seller-session',syncCustomerButton);
    document.body.insertAdjacentHTML("beforeend",'<dialog id="accountHubDialog" class="account-hub-dialog" aria-labelledby="accountHubTitle"><div class="modal-head"><h2 id="accountHubTitle">Mon compte Maplenou</h2><button class="close" type="button" data-account-close aria-label="Fermer">×</button></div><div class="account-hub-body"><p class="account-hub-intro">Un seul accès pour retrouver vos achats ou gérer votre activité sur le marché local.</p><div class="account-role-grid"><button type="button" class="account-role-card" id="accountBuyerOpen"><span class="account-role-icon">♡</span><span><strong>Espace acheteur</strong><small>Historique, préférences et alertes</small></span><b aria-hidden="true">→</b></button><button type="button" class="account-role-card" id="accountSellerOpen"><span class="account-role-icon">▣</span><span><strong>Espace vendeur</strong><small>Connexion et gestion de vos annonces</small></span><b aria-hidden="true">→</b></button></div><div class="account-social"><div class="account-divider"><span>ou continuer avec</span></div><div class="account-social-grid"><button type="button" class="social-option" disabled aria-describedby="socialSetupNote"><span class="google-mark" aria-hidden="true">G</span><span>Continuer avec Google</span><small>À configurer</small></button><button type="button" class="social-option" disabled aria-describedby="socialSetupNote"><span class="facebook-mark" aria-hidden="true">f</span><span>Continuer avec Facebook</span><small>À configurer</small></button></div><p id="socialSetupNote" class="account-setup-note">La connexion sociale sera activée après la configuration des fournisseurs Google et Facebook dans Supabase.</p></div><div class="account-hub-foot"><span>Vous pouvez acheter sans créer de compte.</span><button type="button" class="report-link" data-account-guest>Continuer sans compte</button></div></div></dialog>');
    const accountHubDialog=document.getElementById("accountHubDialog");
    function openAccountHub(){accountHubDialog.showModal();navForCustomer.classList.remove("open");const toggle=document.getElementById("menuToggle");if(toggle)toggle.setAttribute("aria-expanded","false")}
    customerButton.addEventListener("click",openAccountHub);
    document.getElementById("accountHubFooter").addEventListener("click",openAccountHub);
    accountHubDialog.querySelector("[data-account-close]").addEventListener("click",function(){accountHubDialog.close()});
    accountHubDialog.querySelector("[data-account-guest]").addEventListener("click",function(){accountHubDialog.close()});
    document.getElementById("accountBuyerOpen").addEventListener("click",function(){accountHubDialog.close();renderCustomerAccount(false);customerDialog.showModal()});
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
    render();
  })();

})();
