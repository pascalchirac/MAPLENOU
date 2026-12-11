import {read,write,saveAll,transact,keys,storageKeys} from './state.js';
import {esc,money,phoneDigits,validPhone,photo,openDialog,toast as showToast} from './ui.js';
import {shopOf,shopProducts,shopByKey,findProduct,recordView,activeBuyer,activeSeller,addCount,cartItems} from './catalog.js';
const phoneLink=phone=>'+'+phoneDigits(phone);
const waLink=(phone,message)=>'https://wa.me/'+phoneDigits(phone)+'?text='+encodeURIComponent(message);
export function mountLocalMarket() {
  const orderKey='maplenou-orders', threadPrefix='maplenou-thread-v1-';
  const orders=()=>read(orderKey,[]);
  const $=id=>document.getElementById(id);
  const owner=()=>{
    const buyer=activeBuyer(); if(buyer) return buyer.id;
    let guest=read('maplenou-guest-v1',null);
    if(!guest){guest='guest-'+crypto.randomUUID();write('maplenou-guest-v1',guest);}
    return guest;
  };
  const show=openDialog;
  let viewedItem=null,viewedShop=null;
  function paintItem(){
    const item=findProduct(viewedItem);
    if(!item){$('itemBody').textContent='Cet article ne figure plus au catalogue.';return;}
    const shop=shopOf(item);
    $('itemTitle').textContent=item.name;
    $('itemBody').innerHTML=`<div class="product-art photo detail-photo">${photo(item)}</div>
      <button class="shop-link" data-shop="${esc(item.id)}">${esc(shop.name)}</button>
      <p>${esc(item.desc)}</p><p>${esc(item.place||shop.locality)} · ${esc(item.category)}</p><p>Origine : ${esc(item.origin||'À préciser')} · Producteur : ${esc(item.producer||item.seller)}</p>
      <p>${item.originCertified?'Origine examinée dans la maquette. ':''}${esc(shop.status)}</p>
      <p><strong>${esc(money(item.price))}</strong> · ${esc(item.stock)} en stock</p>
      <button class="btn" data-add="${esc(item.id)}" ${item.stock>0?'':'disabled'}>Ajouter au panier</button>`;
  }
  function showProduct(id){
    const p=findProduct(id);if(!p)return;viewedItem=id;recordView(p);paintItem();show('itemDialog');
  }
  function paintShop(){
    const shop=shopByKey(viewedShop);
    if(!shop){$('shopBody').textContent='Cette boutique est actuellement indisponible.';return;}
    $('shopTitle').textContent=shop.name;
    const items=shopProducts(shop.key);
    $('shopBody').innerHTML=`<p class="product-type">${esc(shop.locality)} · ${esc(shop.status)}</p><p>${esc(shop.story||'Boutique de démonstration de produits locaux togolais.')}</p>
      <button class="btn secondary" data-shop-chat>Discuter avec la boutique</button>
      <h3>Articles disponibles</h3><div class="shop-products">${items.map(p=>`<div><button class="shop-link" data-item="${esc(p.id)}">${esc(p.name)}</button><span>${esc(money(p.price))} · ${esc(p.stock)} en stock</span><button class="mini-action" data-add="${esc(p.id)}">Ajouter</button></div>`).join('')||'<p>Aucun article disponible pour le moment.</p>'}</div>`;
  }
  function showShop(id){const p=findProduct(id);if(!p)return;viewedShop=shopOf(p).key;paintShop();show('shopDialog');}
  const cartShops=()=>[...new Set(cartItems().map(row=>shopOf(row.product).key))];
  function saveCart(next,item=null){
    const changes=[[keys.cart,next]];
    if(item)changes.push(['maplenou-adds-v1-'+item.id,addCount(item)+1]);
    return saveAll(changes);
  }
  function renderCart(){
    const rows=cartItems(),count=rows.reduce((n,r)=>n+r.qty,0);
    $('cartCount').textContent=count;$('cartSubCount').textContent='('+count+')';
    $('cartTotal').textContent=money(rows.reduce((n,r)=>n+r.qty*r.product.price,0));
    $('checkoutOpen').disabled=!count;$('cartChat').disabled=!count;
    $('cartLines').innerHTML=rows.length?rows.map(({product:p,qty})=>`<div class="cart-line"><div><b>${esc(p.name)}</b><small>${esc(p.seller)} · ${esc(money(p.price))} / unité</small>
      <div class="qty"><button data-qty="${esc(p.id)}" data-step="-1" aria-label="Retirer une unité de ${esc(p.name)}">−</button><span>${esc(qty)}</span><button data-qty="${esc(p.id)}" data-step="1" aria-label="Ajouter une unité de ${esc(p.name)}" ${qty>=p.stock?'disabled':''}>+</button></div>
      <button class="report-link" data-remove="${esc(p.id)}">Supprimer</button></div><strong>${esc(money(qty*p.price))}</strong></div>`).join(''):'<div class="cart-empty">Votre panier est vide. Découvrez les produits d’une boutique pour commencer.</div>';
  }
  $('cartLines').onclick=e=>{
    const b=e.target.closest('[data-qty],[data-remove]');if(!b)return;
    transact(()=>{
      const id=b.dataset.qty||b.dataset.remove,p=findProduct(id),next=read(keys.cart,{});
      if(!p||!(id in next))return;
      if(b.dataset.remove)delete next[id];
      else{const qty=Number(next[id])+Number(b.dataset.step);if(qty>p.stock)return;if(qty<=0)delete next[id];else next[id]=qty;}
      saveCart(next,b.dataset.step==='1'?p:null);
    });
  };
  function chooseShop(items,action){
    const first=items[0];
    $('switchText').textContent=action==='add'?'Votre panier contient déjà des articles d’une autre boutique.':'Votre ancien panier contient plusieurs boutiques. Choisissez celle à conserver pour ce ticket.';
    $('switchChoices').replaceChildren();
    for(const item of items){
      const b=document.createElement('button');b.className='btn';b.textContent=action==='add'?'Vider le panier et passer sur la boutique de ce vendeur · '+shopOf(first).name:'Conserver '+shopOf(item).name;
      b.onclick=()=>transact(()=>{
        const available=findProduct(item.id);if(!available||available.stock<=0){$('switchDialog').close();return;}
        const next=action==='add'?{[item.id]:1}:Object.fromEntries(cartItems().filter(row=>shopOf(row.product).key===shopOf(item).key).map(row=>[row.product.id,row.qty]));
        if(saveCart(next,action==='add'?available:null)){$('switchDialog').close();if(action==='checkout')checkout();else showToast('Panier mis à jour.');}
      });
      $('switchChoices').append(b);
    }
    show('switchDialog');
  }
  function add(id){
    const item=findProduct(id);if(!item||item.stock<=0){showToast('Article indisponible.');return;}
    if(cartShops().some(key=>key!==shopOf(item).key)){chooseShop([item],'add');return;}
    const cart=read(keys.cart,{}),quantity=Number(cart[id]||0)+1;
    if(quantity>item.stock){showToast('Le stock disponible est atteint.');return;}
    if(saveCart({...cart,[id]:quantity},item))showToast('Ajouté à votre panier');
  }
  function checkout(){
    const items=cartItems();if(!items.length)return;
    if(cartShops().length>1){chooseShop([...new Map(items.map(x=>[shopOf(x.product).key,x.product])).values()],'checkout');return;}
    $('cartDrawer').close();show('checkoutDialog');
  }
  function threads(){
    return storageKeys(threadPrefix).map(k=>read(k,null)).filter(Boolean).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
  }
  function draft(shop){
    const buyerId=owner(),used=new Set(orders().map(o=>o.threadId).filter(Boolean));
    const selection=cartItems().filter(row=>shopOf(row.product).key===shop.key).map(row=>({name:row.product.name,qty:row.qty}));
    const existing=threads().find(t=>t.shopKey===shop.key && t.buyerId===buyerId && !used.has(t.id));if(existing){
      if(JSON.stringify(existing.selection||[])!==JSON.stringify(selection)){existing.selection=selection;if(!write(threadPrefix+existing.id,existing))return null;}
      return existing;
    }
    const thread={id:crypto.randomUUID(),shopKey:shop.key,shopName:shop.name,buyerId,selection,sample:shop.sample,messages:[],updatedAt:new Date().toISOString()};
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
    const selection=ticket?ticket.items.map(i=>i.name+' × '+i.quantity):((t.selection||[]).map(i=>i.name+' × '+i.qty));
    if(selection.length)$('chatContext').textContent+=' Articles : '+selection.join(', ')+'.';
    $('chatMessages').innerHTML=t.messages.length?t.messages.map(m=>`<p class="chat-line"><b>${esc(m.role==='seller'?'Vendeur':m.role==='demo'?'Vendeur simulé':'Acheteur')}</b><br>${esc(m.text)}</p>`).join(''):'<p>Commencez la discussion sur les articles sélectionnés.</p>';
    $('chatMessages').scrollTop=$('chatMessages').scrollHeight;
  }
  function openChat(id,role){
    const t=read(threadPrefix+id,null);if(!allowed(t,role))return;
    chat={id,role};$('chatForm').reset();paintChat();show('chatDialog');
  }
  $('chatForm').onsubmit=e=>{
    e.preventDefault();if(!chat)return;
    const {id,role}=chat,message=$('chatMessage').value.trim();const field=$('chatMessage');
    if(!message||field.readOnly)return;field.readOnly=true;
    transact(()=>{const t=read(threadPrefix+id,null);
    if(!allowed(t,role)||!message)return;
    const time=new Date().toISOString();t.messages.push({role,text:message,at:time});
    if(t.sample && role==='buyer')t.messages.push({role:'demo',text:'Merci pour votre message. Cette boutique illustre le fonctionnement du chat Maplenou.',at:time});
    t.updatedAt=time;if(write(threadPrefix+t.id,t)&&chat?.id===id){if(field.value.trim()===message)field.value='';paintChat();}}).finally(()=>{field.readOnly=false;});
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
    const contact=role==='seller'?o.buyerPhone:o.phone;
    const target=validPhone(contact)?contact:'';
    const summary=['Ticket Maplenou '+o.reference,o.shopName,...o.items.map(i=>i.name+' × '+i.quantity+' — '+money(i.quantity*i.unitPrice)),'Total indicatif : '+money(o.total),'Statut : simulé','Client : '+o.buyerName,'Téléphone : '+o.buyerPhone,'Localité : '+o.area,'Réception : '+o.mode].join('\n');
    return `<div class="receipt-card"><strong>Ticket Maplenou · ${esc(o.reference)}</strong><p>${esc(new Date(o.createdAt).toLocaleString('fr-FR'))} · ${esc(o.shopName)}</p>
      <ul>${o.items.map(i=>`<li>${esc(i.name)} × ${esc(i.quantity)} · ${esc(money(i.unitPrice*i.quantity))}</li>`).join('')}</ul>
      <p>Total indicatif : <strong>${esc(money(o.total))}</strong></p><p>Réception : ${esc(o.mode)}. Statut : simulé · ${esc(o.payment)} · Aucun débit.</p></div>
      <div class="ticket-actions"><button class="mini-action" data-thread="${esc(o.threadId)}" data-role="${esc(role)}">Ouvrir le chat</button>
      </div><details class="ticket-contact"><summary>Autre moyen de contact</summary>${target?`<a class="mini-action secondary" href="tel:${esc(phoneLink(target))}">Appeler ${role==='seller'?'l’acheteur':'le vendeur'}</a>`:''}
      ${target?`<label class="customer-consent"><input type="checkbox" data-ticket-consent ${consent?'checked':''}> J’accepte d’inclure les coordonnées de la commande et son contenu dans le message WhatsApp.</label>
      <a class="btn" data-ticket-wa data-ticket-ref="${esc(o.reference)}" ${consent?'href="'+esc(waLink(target,summary))+'"':''} aria-disabled="${!consent}" target="_blank" rel="noopener">Partager le ticket sur WhatsApp</a>`:'<p>Aucun numéro de contact renseigné. Vous pouvez poursuivre dans le chat intégré.</p>'}</details>`;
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
    const record={reference:'MAP-'+crypto.randomUUID().toUpperCase(),createdAt:new Date().toISOString(),status:'simulé',shopKey:shop.key,shopName:shop.name,phone:shop.phone,buyerId:owner(),buyerName:f.name,buyerPhone:f.phone,area:f.area,mode:f.mode,payment:f.payment,threadId:thread.id,
      items:items.map(({product:p,qty})=>({name:p.name,productId:p.id,quantity:qty,unitPrice:p.price})),total:items.reduce((n,row)=>n+row.product.price*row.qty,0)};
    if(!saveAll([[orderKey,[record,...orders()]],[keys.cart,{}]]))return;
    form.hidden=true;$('orderSuccess').hidden=false;
    receipt(record.reference,'orderSuccess',!!f.shareConsent);
    const done=document.createElement('button');done.className='btn secondary';done.textContent='Retour au marché';done.onclick=()=>$('checkoutDialog').close();$('orderSuccess').append(done);
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-item],[data-shop],[data-add],[data-thread],[data-ticket]');if(!b)return;
    if(b.hasAttribute('data-item'))showProduct(b.dataset.item);
    if(b.hasAttribute('data-shop'))showShop(b.dataset.shop);
    if(b.hasAttribute('data-add'))transact(()=>add(b.dataset.add));
    if(b.dataset.thread)openChat(b.dataset.thread,b.dataset.role||'buyer');
    if(b.dataset.ticket && receipt(b.dataset.ticket,'ticketBody',false,b.closest('#sellerWorkspaceDialog')?'seller':'buyer'))show('ticketDialog');
  });
  $('checkoutOpen').onclick=checkout;
  function chatFromCart(){
    const items=cartItems();if(!items.length)return;
    if(cartShops().length!==1){showToast('Choisissez d’abord une seule boutique pour discuter.');return;}
    const t=draft(shopOf(items[0].product));if(t)openChat(t.id,'buyer');
  };
  $('cartChat').onclick=()=>transact(chatFromCart);
  $('checkoutChat').onclick=()=>transact(chatFromCart);
  $('shopBody').addEventListener('click',e=>{if(e.target.closest('[data-shop-chat]'))transact(()=>{const s=shopByKey(viewedShop);if(s){const t=draft(s);if(t)openChat(t.id,'buyer');}});});
  $('cartHistory').onclick=history;
  function refresh(batch){
    if($('shopDialog').open)paintShop();
    if($('itemDialog').open)paintItem();
    if($('ticketsDialog').open)history();
    if($('chatDialog').open)paintChat();
    if($('ticketDialog').open && (batch.has(keys.buyerSession)||batch.has(keys.sellerSession)||batch.has('*')))$('ticketDialog').close();
    renderCart();
  }
  return {orders,submitOrder:form=>transact(()=>submitOrder(form)),sellerInbox,refresh};
}
