import {keys,read,write,saveAll,transact} from './state.js';
import {$,esc,money,openDialog,statusLabel,toast} from './ui.js';

export function mountModeration(){
  let session=false;
  const dialog=$('adminDialog'),login=$('demoAdminDialog'),form=$('demoAdminForm'),root=$('adminContent');
  const action=(verb,id,label)=>`<button type="button" class="mini-action secondary" data-admin="${esc(verb)}" data-id="${esc(id)}">${esc(label)}</button>`;
  const row=(title,desc,buttons)=>`<article class="admin-row"><div><b>${esc(title)}</b><small>${esc(desc)}</small></div><div class="admin-actions">${buttons}</div></article>`;
  function render(){
    if(!session){root.replaceChildren();return;}
    const sellers=read(keys.sellers),pending=read(keys.listings).filter(p=>p.status==='pending').sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))),reports=read(keys.reports);
    root.innerHTML=`<p class="demo-warning">Simulation locale. Ces décisions s’appliquent aux données de ce navigateur. La production requiert une authentification et des rôles vérifiés côté serveur.</p>
      <div class="admin-summary"><span><b>${esc(sellers.filter(s=>s.status==='pending').length)}</b> vendeurs à examiner</span><span><b>${esc(pending.length)}</b> annonces à examiner</span><span><b>${esc(reports.filter(r=>r.status!=='resolved').length)}</b> signalements ouverts</span></div>
      <h3>Vendeurs inscrits</h3>${sellers.map(s=>row(s.shop,[s.name,statusLabel(s.status),s.email||s.phone].filter(Boolean).join(' · '),
        (s.status!=='approved'?action('approve-seller',s.id,'Valider'):'')+(s.status!=='rejected'?action('reject-seller',s.id,'Rejeter'):'')+
        (s.status==='approved'&&s.certificationStatus==='requested'?action('certify',s.id,'Valider la certification simulée'):'')+
        (s.certified&&s.subscriptionStatus==='requested'?action('activate-plan',s.id,'Valider l’abonnement simulé'):''))).join('')||'<p>Aucune inscription pour le moment.</p>'}
      <h3>Annonces récentes à examiner</h3>${pending.map(p=>row(p.name,p.seller+' · '+money(p.price),
        action('publish-product',p.id,'Valider / Publier')+(p.origin&&!p.originCertified?action('origin',p.id,'Marquer l’origine examinée'):'')+
        `<form class="reject-form" data-reject="${esc(p.id)}"><input name="reason" required maxlength="300" placeholder="Motif du rejet" aria-label="Motif du rejet de ${esc(p.name)}"><button class="mini-action secondary">Rejeter l’article</button></form>`)).join('')||'<p>Aucune annonce en attente.</p>'}
      <h3>Signalements</h3>${reports.map(r=>row(r.productName,r.reason+' · '+(r.details||'')+' · '+statusLabel(r.status),r.status==='resolved'?'':action('resolve-report',r.id,'Marquer comme traité')+action('hide-report-product',r.id,'Masquer la fiche et traiter'))).join('')||'<p>Aucun signalement.</p>'}
      <button type="button" class="btn secondary" id="leaveModeration">Fermer la session de modération</button>`;
  }
  async function decide(verb,id,reason=''){
    await transact(()=>{
      if(!session||!dialog.open)return;
      const sellers=read(keys.sellers),listings=read(keys.listings),reports=read(keys.reports),hidden=read(keys.hidden),cart=read(keys.cart,{});
      const s=sellers.find(r=>r.id===id),p=listings.find(r=>String(r.id)===id),report=reports.find(r=>r.id===id);
      switch(verb){
        case 'approve-seller': if(!s)return;s.status='approved';break;
        case 'reject-seller':
          if(!s)return;Object.assign(s,{status:'rejected',certified:false,subscriptionStatus:'none',certificationStatus:'none'});
          listings.filter(x=>x.sellerId===id&&x.status==='published').forEach(x=>{x.status='pending';x.featured=false;delete cart[x.id];});break;
        case 'certify': if(s?.status!=='approved'||s.certificationStatus!=='requested')return;s.certified=true;s.certificationStatus='approved';break;
        case 'activate-plan': if(!s?.certified||s.subscriptionStatus!=='requested')return;s.subscriptionStatus='active';listings.filter(x=>x.sellerId===id&&x.status==='published').forEach(x=>x.featured=true);break;
        case 'origin': if(p?.status!=='pending')return;p.originCertified=true;break;
        case 'publish-product': {
          const shop=sellers.find(x=>x.id===p?.sellerId);if(p?.status!=='pending')return;
          if(shop?.status!=='approved'){toast('Validez le vendeur avant de publier son article.');return;}
          Object.assign(p,{status:'published',rejectionReason:'',featured:shop.certified&&shop.subscriptionStatus==='active'});break;
        }
        case 'reject-product': if(p?.status!=='pending'||!reason.trim())return;p.status='rejected';p.rejectionReason=reason.trim();delete cart[p.id];break;
        case 'hide-report-product':
          if(!report)return;
          {const listing=listings.find(x=>String(x.id)===String(report.productId));
          if(listing){listing.status='hidden';listing.rejectionReason=report.reason;}else if(!hidden.map(String).includes(String(report.productId)))hidden.push(report.productId);
          delete cart[report.productId];}
          report.status='resolved';break;
        case 'resolve-report': if(!report)return;report.status='resolved';break;
        default:return;
      }
      saveAll([[keys.sellers,sellers],[keys.listings,listings],[keys.reports,reports],[keys.hidden,hidden],[keys.cart,cart]]);
    });
  }
  $('adminOpen').onclick=()=>{form.reset();$('demoAdminError').textContent='';openDialog('demoAdminDialog');};
  form.onsubmit=e=>{e.preventDefault();if(form.elements.login.value!=='admin'||form.elements.password.value!=='admin'){$('demoAdminError').textContent='Identifiant ou mot de passe incorrect.';return;}
    form.reset();session=true;login.close();render();openDialog('adminDialog');};
  dialog.addEventListener('close',()=>{session=false;root.replaceChildren();});
  root.onclick=e=>{if(e.target.closest('#leaveModeration'))return dialog.close();const b=e.target.closest('[data-admin]');if(b)decide(b.dataset.admin,b.dataset.id);};
  root.onsubmit=e=>{e.preventDefault();const f=e.target,reason=f.elements.reason.value.trim();if(!reason){f.elements.reason.focus();toast('Précisez le motif du rejet.');return;}decide('reject-product',f.dataset.reject,reason);};
  return render;
}
