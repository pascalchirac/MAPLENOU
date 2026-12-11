import {examples} from './data.js';
import {keys,read,write,transact} from './state.js';
import {$,esc,photo,money} from './ui.js';

export const sellerById=id=>read(keys.sellers).find(s=>s.id===id);
export const activeSeller=()=>sellerById(read(keys.sellerSession,null));
export const activeBuyer=()=>read(keys.buyers).find(s=>s.id===read(keys.buyerSession,null));
export const shopKey=p=>p.sellerId||'sample:'+p.seller;
export function shopOf(p){
  const s=p.sellerId?sellerById(p.sellerId):null;
  return {key:shopKey(p),name:s?.shop||p.seller,locality:s?.locality||p.place,story:s?.story,phone:s?s.phone:(p.sellerPhone||''),sample:!p.sellerId,
    status:s?(s.certified?'Certification interne simulée':'Vendeur validé dans la démo'):'Boutique fictive'};
}
export function catalog(){
  const hidden=new Set(read(keys.hidden).map(String)), approved=new Set(read(keys.sellers).filter(s=>s.status==='approved').map(s=>s.id));
  return [...examples.filter(p=>!hidden.has(String(p.id))),...read(keys.listings).filter(p=>p.status==='published'&&approved.has(p.sellerId))];
}
export const findProduct=id=>catalog().find(p=>String(p.id)===String(id));
export const shopProducts=key=>catalog().filter(p=>shopKey(p)===key&&p.stock>0);
export function shopByKey(key){
  const seller=sellerById(key);
  if(seller?.status==='approved')return shopOf({sellerId:key,seller:seller.shop,place:seller.locality});
  const p=examples.find(item=>shopKey(item)===key);return p?shopOf(p):null;
}
export const viewCount=p=>Number(read('maplenou-views-v1-'+p.id,0))||0;
export const addCount=p=>Number(read('maplenou-adds-v1-'+p.id,0))||0;
export const recordView=p=>transact(()=>write('maplenou-views-v1-'+p.id,viewCount(p)+1));
export function cartItems(){
  const index=new Map(catalog().map(product=>[String(product.id),product]));
  return Object.entries(read(keys.cart,{})).map(([id,q])=>({product:index.get(id),qty:Number(q)})).filter(r=>r.product&&Number.isSafeInteger(r.qty)&&r.qty>0);
}
const fold=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('fr');
export function selectProducts(items,{category,region,city,query,sort},favorites){
  const search=fold(query);
  const found=items.filter(p=>(category==='Tous'||p.category===category)&&(!region||p.region===region)&&(!city||(p.place||shopOf(p).locality)===city)&&fold([p.name,p.seller,p.category,p.place,p.producer,p.origin].join(' ')).includes(search));
  if(sort==='price-asc'||sort==='price-desc')return found.sort((a,b)=>(a.price-b.price)*(sort==='price-asc'?1:-1));
  if(sort==='newest')return found.sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
  const trend=p=>viewCount(p)+addCount(p)*2+(favorites.has(String(p.id))?5:0);
  return found.sort((a,b)=>sort==='trending'?trend(b)-trend(a):Number(!!b.featured)-Number(!!a.featured));
}
export function mountCatalog(){
  const filters={category:'Tous',region:'',city:'',query:'',sort:$('sortSelect').value};
  const render=()=>{
    const all=catalog(),cities=$('cityFilter'),favorites=new Set(read(keys.favorites).map(String));
    const values=[...new Set(all.filter(p=>!filters.region||p.region===filters.region).map(p=>p.place||shopOf(p).locality).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr'));
    if(!values.includes(filters.city))filters.city='';
    cities.replaceChildren(new Option('Toutes les localités',''),...values.map(v=>new Option(v,v)));cities.value=filters.city;
    const results=selectProducts(all,filters,favorites);
    $('productGrid').innerHTML=results.map(p=>{
      const s=shopOf(p),id=esc(p.id),favorite=favorites.has(String(p.id));
      return `<article class="product-card"><div class="product-art photo">${photo(p)}<span class="badge">${esc(p.featured?'À la une · démo':p.tag||p.category)}</span><button class="favorite ${favorite?'on':''}" aria-pressed="${favorite}" aria-label="Favori · ${esc(p.name)}" data-fav="${id}">${favorite?'♥':'♡'}</button></div>
        <div class="product-info"><div class="product-type">${esc(p.category)} · ${esc(p.place||s.locality)}</div><h3><button class="product-title-link" data-item="${id}">${esc(p.name)}</button></h3>
        <div class="seller">par <button class="shop-link" data-shop="${id}">${esc(s.name)}</button></div><p class="product-desc">${esc(p.desc)}</p>
        <div class="stock-state ${p.stock>0?'':'out'}">${p.stock>0?esc(p.stock)+' en stock':'Épuisé'}</div><div class="product-bottom"><span class="price">${esc(money(p.price))}</span>
        <button class="add" data-add="${id}" aria-label="Ajouter ${esc(p.name)} au panier" ${p.stock>0?'':'disabled'}>+</button></div>
        <button class="report-link" data-report="${id}">Signaler une incohérence</button></div></article>`;
    }).join('')||'<div class="empty">Aucun produit ne correspond à votre recherche. <button type="button" class="shop-link" data-clear-filters>Effacer les filtres</button></div>';
    document.querySelectorAll('[data-filter],[data-category]').forEach(b=>{const selected=(b.dataset.filter||b.dataset.category)===filters.category;b.classList.toggle('active',selected);b.setAttribute('aria-pressed',String(selected));});
  };
  function search(){filters.query=$('searchInput').value.trim();render();}
  $('searchInput').oninput=search;$('searchForm').onsubmit=e=>{e.preventDefault();if(matchMedia('(max-width:760px)').matches&&!$('searchForm').classList.contains('active')){$('searchForm').classList.add('active');$('searchInput').focus();return;}search();$('marche').scrollIntoView();};
  $('searchInput').onfocus=()=>$('searchForm').classList.add('active');$('searchInput').onblur=()=>{if(!$('searchInput').value)$('searchForm').classList.remove('active');};
  for(const [id,key] of [['regionFilter','region'],['cityFilter','city'],['sortSelect','sort']])$(id).onchange=e=>{filters[key]=e.target.value;render();};
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-filter],[data-category],[data-fav],[data-clear-filters]');if(!b)return;
    if(b.hasAttribute('data-fav')){const id=b.dataset.fav;transact(()=>{const list=read(keys.favorites);write(keys.favorites,list.some(k=>String(k)===id)?list.filter(k=>String(k)!==id):[...list,id]);});return;}
    if(b.hasAttribute('data-clear-filters')){Object.assign(filters,{category:'Tous',region:'',city:'',query:''});$('searchInput').value='';$('regionFilter').value='';}
    else filters.category=b.dataset.filter||b.dataset.category;
    render();if(b.dataset.category)$('marche').scrollIntoView();
  });
  return render;
}
