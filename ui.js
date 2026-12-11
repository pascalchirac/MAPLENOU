export const $=id=>document.getElementById(id);
export const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const money=n=>new Intl.NumberFormat('fr-FR').format(Number(n)||0)+' FCFA';
export const date=value=>new Date(value).toLocaleString('fr-FR');
export function openDialog(id) {
  const dialog=$(id);
  if(dialog.open)return;
  const trigger=document.activeElement;
  const key=trigger?.getAttributeNames().find(name=>name.startsWith('data-')&&trigger.getAttribute(name));
  const focusKey=key?'['+key+'="'+CSS.escape(trigger.getAttribute(key))+'"]':null;
  const parent=trigger?.closest('dialog, section')||document;
  dialog.addEventListener('close',()=>{
    if(document.activeElement!==document.body||trigger?.isConnected)return;
    const replacement=trigger?.id?$(trigger.id):focusKey?parent.querySelector(focusKey):null;
    replacement?.focus({preventScroll:true});
  },{once:true});
  dialog.showModal();
}
export function toast(message){const el=$('toast');const parent=document.querySelector('dialog:modal:last-of-type')||Array.from(document.querySelectorAll('dialog:modal')).at(-1)||document.body;if(el.parentElement!==parent)parent.append(el);el.textContent=message;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),3600);}
export function phoneDigits(value){let digits=String(value||'').replace(/\D/g,'').replace(/^00/,'');if(digits.length===8)digits='228'+digits;return digits;}
export function validPhone(value){return /^\+?[\d\s().-]+$/.test(String(value).trim())&&/^\d{8,15}$/.test(phoneDigits(value));}
export function matches(row,input){const key=String(input||'').trim();return key.includes('@')?!!row.email&&row.email.toLowerCase()===key.toLowerCase():!!row.phone&&validPhone(key)&&phoneDigits(row.phone)===phoneDigits(key);}
export const salt=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
export async function hash(password,salt){const raw=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(salt+':'+password));return Array.from(new Uint8Array(raw),x=>x.toString(16).padStart(2,'0')).join('');}
export async function photoData(file){
  if(!file?.size)return '';
  if(!file.type.startsWith('image/')||file.size>12*1024*1024)throw Error('Choisissez une image de moins de 12 Mo.');
  const img=await createImageBitmap(file);try{const zoom=Math.min(1,900/Math.max(img.width,img.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*zoom));canvas.height=Math.max(1,Math.round(img.height*zoom));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/jpeg',.72);}finally{img.close();}
}
export function photo(p){
  const alt=esc('Photo de '+p.name+', proposé par '+p.seller);
  const src=p.imageData||p.image||'';
  if(/^data:image\/(jpeg|png|webp|gif);base64,/i.test(src))return `<img loading="lazy" class="product-photo uploaded-photo" src="${esc(src)}" alt="${alt}">`;
  if(p.sellerId)return '<span class="no-photo">Photo non fournie</span>';
  const [x,y]=String(p.photo||'0% 0%').split(' ').map(v=>parseFloat(v)||0);
  return `<img loading="lazy" class="product-photo" src="./maplenou-products.jpg" alt="${alt}" style="left:-${esc(x*3)}%;top:-${esc(y)}%">`;
}
export const statusLabel=code=>({pending:'À examiner',approved:'Validé',published:'Validé / Publié',rejected:'Rejeté',hidden:'Masqué',requested:'Demandé',active:'Actif',resolved:'Traité',new:'Ouvert',none:'Aucun'}[code]||'À examiner');
