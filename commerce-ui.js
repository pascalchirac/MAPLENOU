function mountLocalMarket({read,write,shopOf,shopProducts,findProduct,photo,recordView,activeBuyer,activeSeller,phoneLink,waLink,money}) {
  const orderKey='maplenou-orders', threadPrefix='maplenou-thread-v1-';
  const orders=()=>read(orderKey,[]);
  const $=id=>document.getElementById(id);
  const owner=()=>{
    const buyer=activeBuyer(); if(buyer) return buyer.id;
    let guest=read('maplenou-guest-v1',null);
    if(!guest){guest='guest-'+crypto.randomUUID();write('maplenou-guest-v1',guest);}
    return guest;
  };
  const show=id=>{if(!$(id).open)$(id).showModal();};
  function links(shop,message){
    if(!shop.phone)return '<span class="contact-pending">Contact non renseigné</span>';
    return `<a class="mini-action" href="${esc(waLink(shop.phone,message))}" target="_blank" rel="noopener">WhatsApp</a>
      <a class="mini-action secondary" href="tel:${esc(phoneLink(shop.phone))}">Appeler</a>`;
  }
  function showProduct(id){
    const item=findProduct(id);if(!item)return;
    recordView(item);
    const shop=shopOf(item);
    $('itemTitle').textContent=item.name;
    $('itemBody').innerHTML=`<div class="product-art photo detail-photo">${photo(item)}</div>
      <button class="shop-link" data-shop="${esc(item.id)}">${esc(shop.name)}</button>
      <p>${esc(item.desc)}</p><p>${esc(shop.locality)} · ${esc(item.category)}</p><p>Origine : ${esc(item.origin || 'À préciser')}</p>
      <p><strong>${esc(money(item.price))}</strong> · Stock : ${esc(item.stock)} unité(s)</p>
      <button class="btn" data-add="${esc(item.id)}" ${item.stock>0?'':'disabled'}>Ajouter au panier</button>`;
    show('itemDialog');
  }
  function showShop(id){
    const p=findProduct(id);if(!p)return;
    const shop=shopOf(p);
    $('shopTitle').textContent=shop.name;
    $('shopBody').innerHTML=`<p>${esc(shop.story||'Boutique de démonstration de produits locaux togolais.')}</p>
      <p><strong>${esc(shop.locality)}</strong> · ${esc(shop.status)}</p>
      <p>${esc(shop.sample?'Contact de démonstration Maplenou': 'Contact de la boutique')} : ${esc(shop.phone || shop.email || 'Non renseigné')}</p>
      <div class="contact-actions">${links(shop,'Bonjour, je découvre votre boutique '+shop.name+' sur Maplenou.')}
      ${shop.email?`<a class="mini-action secondary" href="mailto:${esc(encodeURI(shop.email))}">E-mail</a>`:''}</div>
      <h3>Articles de la boutique</h3><div class="shop-products">${shopProducts(shop.key).map(item=>`<div><button class="shop-link" data-item="${esc(item.id)}">${esc(item.name)}</button><span>${esc(money(item.price))}</span><button class="mini-action" data-add="${esc(item.id)}" ${item.stock>0?'':'disabled'}>Ajouter</button></div>`).join('')}</div>`;
    show('shopDialog');
  }
  const cartShops=()=>[...new Set(cartItems().map(row=>shopOf(row.product).key))];
  function saveCart(next){
    if(!write('maplenou-cart',next))return false;
    cart=next;renderCart();return true;
  }
  function chooseShop(items,action){
    const first=items[0];
    $('switchText').textContent=action==='add'?'Votre panier contient déjà des articles d’une autre boutique.':'Votre ancien panier contient plusieurs boutiques. Choisissez celle à conserver pour ce ticket.';
    $('switchChoices').replaceChildren();
    for(const item of items){
      const b=document.createElement('button');b.className='btn';b.textContent=action==='add'?'Vider le panier et passer sur la boutique de ce vendeur · '+shopOf(first).name:'Conserver '+shopOf(item).name;
      b.onclick=()=>{
        const available=findProduct(item.id);if(!available){$('switchDialog').close();return;}
        const next=action==='add'?{[item.id]:1}:Object.fromEntries(cartItems().filter(row=>shopOf(row.product).key===shopOf(item).key).map(row=>[row.product.id,row.qty]));
        if(saveCart(next)){$('switchDialog').close();if(action==='checkout')checkout();else showToast('Panier mis à jour.');}
      };
      $('switchChoices').append(b);
    }
    show('switchDialog');
  }
  function add(id){
    const item=findProduct(id);if(!item||item.stock<=0){showToast('Article indisponible.');return;}
    if(cartShops().some(key=>key!==shopOf(item).key)){chooseShop([item],'add');return;}
    const quantity=Number(cart[id]||0)+1;
    if(quantity>item.stock){showToast('Le stock disponible est atteint.');return;}
    if(saveCart({...cart,[id]:quantity}))showToast('Ajouté à votre panier');
  }
  function checkout(){
    const items=cartItems();if(!items.length)return;
    if(cartShops().length>1){chooseShop([...new Map(items.map(x=>[shopOf(x.product).key,x.product])).values()],'checkout');return;}
    closeCart();show('checkoutDialog');
  }
  function threads(){
    return Object.keys(localStorage).filter(k=>k.startsWith(threadPrefix)).map(k=>read(k,null)).filter(Boolean).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
  }
  function draft(shop){
    const buyerId=owner(),used=new Set(orders().map(o=>o.threadId).filter(Boolean));
    const existing=threads().find(t=>t.shopKey===shop.key && t.buyerId===buyerId && !used.has(t.id));if(existing)return existing;
    const thread={id:crypto.randomUUID(),shopKey:shop.key,shopName:shop.name,buyerId,sample:shop.sample,messages:[],updatedAt:new Date().toISOString()};
    return write(threadPrefix+thread.id,thread)?thread:null;
  }
  let chat=null;
  const allowed=(t,role)=>t && (role==='seller'?t.shopKey===activeSeller()?.id:t.buyerId===owner());
  function paintChat(){
    if(!chat)return;
    const t=read(threadPrefix+chat.id,null);
    if(!allowed(t,chat.role)){if($('chatDialog').open)$('chatDialog').close();return;}
    const ticket=orders().find(o=>o.threadId===t.id);
    $('chatTitle').textContent=t.shopName;
    $('chatContext').textContent=(ticket?'Ticket '+ticket.reference:'Discussion avant commande')+' · Simulation locale sur cet appareil.';
    $('chatMessages').innerHTML=t.messages.length?t.messages.map(m=>`<p class="chat-line"><b>${esc(m.role==='seller'?'Vendeur':m.role==='demo'?'Vendeur simulé':'Acheteur')}</b><br>${esc(m.text)}</p>`).join(''):'<p>Commencez la discussion sur les articles sélectionnés.</p>';
    $('chatMessages').scrollTop=$('chatMessages').scrollHeight;
  }
  function openChat(id,role){
    const t=read(threadPrefix+id,null);if(!allowed(t,role))return;
    chat={id,role};$('chatForm').reset();paintChat();show('chatDialog');
  }
  $('chatForm').onsubmit=e=>{
    e.preventDefault();if(!chat)return;
    const t=read(threadPrefix+chat.id,null),message=$('chatMessage').value.trim();
    if(!allowed(t,chat.role)||!message)return;
    const time=new Date().toISOString();t.messages.push({role:chat.role,text:message,at:time});
    if(t.sample && chat.role==='buyer')t.messages.push({role:'demo',text:'Merci pour votre message. Cette boutique illustre le fonctionnement du chat Maplenou.',at:time});
    t.updatedAt=time;if(write(threadPrefix+t.id,t)){$('chatForm').reset();paintChat();}
  };
  $('chatDialog').addEventListener('close',()=>{chat=null;});
  function sellerInbox(sellerId){
    const list=threads().filter(t=>t.shopKey===sellerId);
    return `<section class="seller-listings-section"><h3>Messages et commandes</h3>${list.length?list.map(t=>{
      const order=orders().find(o=>o.threadId===t.id);
      return `<div class="thread-row"><button class="shop-link" data-thread="${esc(t.id)}" data-role="seller">${esc(order?'Ticket '+order.reference:'Discussion avant commande')}</button>
        <small>${esc(t.messages.at(-1)?.text||'Aucun message')}</small>${order?`<button class="report-link" data-ticket="${esc(order.reference)}">Voir le ticket</button>`:''}</div>`;
    }).join(''):'<p>Aucune discussion pour le moment.</p>'}</section>`;
  }
  function history(){
    const buyerId=owner(), list=orders().filter(o=>o.threadId && o.buyerId===buyerId);
    const used=new Set(list.map(o=>o.threadId)),drafts=threads().filter(t=>t.buyerId===buyerId&&!used.has(t.id));
    $('ticketsBody').innerHTML=list.map(o=>`<div class="thread-row"><button class="shop-link" data-ticket="${esc(o.reference)}">${esc(o.reference)} · ${esc(o.shopName)}</button><small>${esc(money(o.total))}</small></div>`).join('')+drafts.map(t=>`<button class="shop-link" data-thread="${esc(t.id)}">Discussion · ${esc(t.shopName)}</button>`).join('')||'<p>Aucun ticket ni échange pour le moment.</p>';
    show('ticketsDialog');
  }
  function ticketContent(o,role,consent){
    const target=role==='seller'?o.buyerPhone:o.phone;
    const summary=['Ticket Maplenou '+o.reference,o.shopName,...o.items.map(i=>i.name+' × '+i.quantity+' — '+money(i.quantity*i.unitPrice)),'Total indicatif : '+money(o.total),'Statut : simulé','Client : '+o.buyerName,'Téléphone : '+o.buyerPhone,'Localité : '+o.area,'Réception : '+o.mode].join('\n');
    return `<div class="receipt-card"><strong>Ticket Maplenou · ${esc(o.reference)}</strong><p>${esc(new Date(o.createdAt).toLocaleString('fr-FR'))} · ${esc(o.shopName)}</p>
      <ul>${o.items.map(i=>`<li>${esc(i.name)} × ${esc(i.quantity)} · ${esc(money(i.unitPrice*i.quantity))}</li>`).join('')}</ul>
      <p>Total indicatif : <strong>${esc(money(o.total))}</strong></p><p>Statut : simulé · ${esc(o.payment)} · Aucun débit.</p></div>
      <div class="ticket-actions"><button class="mini-action" data-thread="${esc(o.threadId)}" data-role="${esc(role)}">Ouvrir le chat</button>
      ${target?`<a class="mini-action secondary" href="tel:${esc(phoneLink(target))}">Appeler ${role==='seller'?'l’acheteur':'le vendeur'}</a>`:''}</div>
      ${target?`<label class="customer-consent"><input type="checkbox" data-ticket-consent ${consent?'checked':''}> J’accepte d’inclure les coordonnées de la commande et son contenu dans le message WhatsApp.</label>
      <a class="btn" data-ticket-wa data-ticket-ref="${esc(o.reference)}" ${consent?'href="'+esc(waLink(target,summary))+'"':''} aria-disabled="${!consent}" target="_blank" rel="noopener">Partager le ticket sur WhatsApp</a>`:''}`;
  }
  function receipt(ref,where,consent=false,requestedRole='buyer'){
    const root=$(where);root.replaceChildren();
    const o=orders().find(x=>x.reference===ref && x.threadId);if(!o)return false;
    const asSeller=o.shopKey===activeSeller()?.id;
    const role=requestedRole==='seller' && asSeller?'seller':o.buyerId===owner()?'buyer':asSeller?'seller':null;if(!role)return;
    root.innerHTML=ticketContent(o,role,consent);
    const check=root.querySelector('[data-ticket-consent]');
    if(check)check.onchange=()=>{const tmp=document.createElement('template');tmp.innerHTML=ticketContent(o,role,check.checked);const link=root.querySelector('[data-ticket-wa]');const next=tmp.content.querySelector('[data-ticket-wa]');if(next.hasAttribute('href'))link.href=next.href;else link.removeAttribute('href');link.setAttribute('aria-disabled',String(!check.checked));};
    return true;
  }
  function submitOrder(form){
    const items=cartItems();if(!items.length||cartShops().length!==1){showToast('Choisissez une seule boutique pour ce ticket.');return;}
    if(items.some(row=>row.qty>row.product.stock)){showToast('Ajustez la quantité au stock disponible.');return;}
    const shop=shopOf(items[0].product),thread=draft(shop);if(!thread)return;
    const f=Object.fromEntries(new FormData(form));
    const record={reference:'MAP-'+crypto.randomUUID().slice(0,13).toUpperCase(),createdAt:new Date().toISOString(),status:'simulé',shopKey:shop.key,shopName:shop.name,phone:shop.phone,buyerId:owner(),buyerName:f.name,buyerPhone:f.phone,area:f.area,mode:f.mode,payment:f.payment,threadId:thread.id,
      items:items.map(({product:p,qty})=>({name:p.name,productId:p.id,quantity:qty,unitPrice:p.price})),total:items.reduce((n,row)=>n+row.product.price*row.qty,0)};
    if(!write(orderKey,[record,...orders()]))return;
    saveCart({});form.hidden=true;$('orderSuccess').hidden=false;
    receipt(record.reference,'orderSuccess',!!f.shareConsent);
    const done=document.createElement('button');done.className='btn secondary';done.textContent='Retour au marché';done.onclick=()=>$('checkoutDialog').close();$('orderSuccess').append(done);
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-item],[data-shop],[data-add],[data-thread],[data-ticket]');if(!b)return;
    if(b.hasAttribute('data-item'))showProduct(b.dataset.item);
    if(b.hasAttribute('data-shop'))showShop(b.dataset.shop);
    if(b.hasAttribute('data-add'))add(b.dataset.add);
    if(b.dataset.thread)openChat(b.dataset.thread,b.dataset.role||'buyer');
    if(b.dataset.ticket && receipt(b.dataset.ticket,'ticketBody',false,b.closest('#sellerWorkspaceDialog')?'seller':'buyer'))show('ticketDialog');
  });
  $('checkoutOpen').onclick=checkout;
  $('cartChat').onclick=()=>{
    const items=cartItems();if(!items.length)return;
    if(cartShops().length!==1){showToast('Choisissez d’abord une seule boutique pour discuter.');return;}
    const t=draft(shopOf(items[0].product));if(t)openChat(t.id,'buyer');
  };
  $('cartHistory').onclick=history;
  window.addEventListener('storage',e=>{if(e.key?.startsWith(threadPrefix)&&chat)paintChat();});
  return {orders,submitOrder,sellerInbox,add};
}
