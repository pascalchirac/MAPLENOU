import {firstVisitExamples} from './account-examples.js';
import {keys, read, saveAll, transact} from './state.js';
import {$, openDialog, validPhone, matches, hash, salt} from './ui.js';

const accountsKey = {buyer: keys.buyers, seller: keys.sellers};
const oldBuyerKey = 'maplenou-customer-profile-v1';
const demoNames = {buyer:'Ama Démo', seller:'Sika Démo'};

function session(role, id) {
  return [[keys.buyerSession, role==='buyer' ? id : null], [keys.sellerSession, role==='seller' ? id : null]];
}
function hasDuplicate(rows, email, phone, id) {
  return rows.some(row=>row.id!==id && ((email && matches(row,email)) || (phone && matches(row,phone))));
}
async function passwordFields(password) {
  const passwordSalt=salt();
  return {passwordSalt,passwordHash:await hash(password,passwordSalt)};
}
export function mountAccess(onEnter) {
  const dialog=$('accountHubDialog'), login=$('memberLogin'), signup=$('memberSignup'), legacy=$('memberLegacy');
  const roles=$('accountRoles'), feedback=$('accessFeedback'), demo=$('accessDemo');
  let verified=[], version=0, pending=false;
  function report(message){feedback.textContent=message;}
  function chooseRole(role) {
    signup.elements.role.value=role;
    $('buyerOptions').hidden=role!=='buyer';$('buyerOptions').disabled=role!=='buyer';
    $('sellerDetails').disabled=role!=='seller';
    $('sellerDetails').hidden=role!=='seller';
  }
  function mode(value,role='buyer') {
    version++;verified=[];report('');roles.hidden=true;login.hidden=value!=='login';
    signup.hidden=value!=='signup';legacy.hidden=value!=='legacy';demo.hidden=value!=='login';demo.open=false;
    $('accessTitle').textContent=({login:'Se connecter',signup:'Créer un compte',legacy:'Activer mon accès'})[value];
    dialog.querySelectorAll('[data-access-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.accessMode===value)));
    $('accessLegacy').hidden=value!=='login'||(!read(oldBuyerKey,null)&&!read(keys.sellers).some(s=>!s.passwordHash&&!s.passwordSalt));
    if(value==='signup')chooseRole(role);
  }
  function open(value='login',role='buyer'){
    $('toast').classList.remove('show');
    login.reset();signup.reset();legacy.reset();chooseRole(role);mode(value,role);openDialog(dialog.id);
    (value==='login'?login.elements.identifier:signup.querySelector('input:checked'))?.focus({preventScroll:true});
  }
  function enter(role,id) {
    if(!saveAll(session(role,id)))return report('Impossible d’ouvrir la session dans ce navigateur.');
    finish(role);
  }
  function finish(role){$('toast').classList.remove('show');dialog.close();onEnter(role);}
  function guard(work) {
    return async event=>{
      event.preventDefault();if(pending)return;pending=true;const stamp=version;
      const button=event.submitter||event.currentTarget;
      button.disabled=true;report('');
      try{await work(event,()=>stamp===version&&dialog.open);}
      catch{report('Le navigateur n’a pas pu terminer cette opération. Réessayez sur cette page HTTPS.');}
      finally{pending=false;button.disabled=false;}
    };
  }
  dialog.addEventListener('close',()=>{version++;verified=[];login.reset();signup.reset();legacy.reset();});
  dialog.querySelectorAll('[data-access-mode]').forEach(b=>b.onclick=()=>mode(b.dataset.accessMode,signup.elements.role.value));
  signup.elements.role.forEach(r=>r.onchange=()=>chooseRole(r.value));
  $('accessLegacy').onclick=()=>mode('legacy');
  login.onsubmit=guard(async(e,current)=>{
    const {identifier,password}=Object.fromEntries(new FormData(login));const found=[];
    for(const role of ['buyer','seller']){
      const rows=read(accountsKey[role]).filter(row=>matches(row,identifier)&&row.passwordHash&&row.passwordSalt);
      for(const row of rows)if(await hash(password,row.passwordSalt)===row.passwordHash){found.push({role,id:row.id});break;}
    }
    if(!current())return;
    if(!found.length)return report('E-mail, téléphone ou mot de passe incorrect.');
    if(found.length===1)return enter(found[0].role,found[0].id);
    verified=found;roles.hidden=false;login.hidden=true;roles.querySelector('button').focus();
  });
  roles.onclick=e=>{const role=e.target.closest('[data-auth-role]')?.dataset.authRole;const hit=verified.find(s=>s.role===role);if(hit)enter(role,hit.id);};
  signup.onsubmit=guard(async(e,current)=>{
    const d=Object.fromEntries(new FormData(signup)),role=d.role,email=d.email.trim().toLowerCase(),phone=d.phone.trim();
    if(!d.name.trim()||(!email&&!phone)||(phone&&!validPhone(phone)))return report('Indiquez votre nom et au moins un e-mail ou un téléphone valide.');
    if(d.password!==d.confirm||d.password.length<8)return report('Vérifiez les deux mots de passe (8 caractères minimum).');
    if((d.promotions||d.newProducts)&&(!email||!d.consent))return report('Indiquez un e-mail et confirmez votre consentement aux préférences choisies.');
    if(role==='seller'&&!d.shop.trim())return report('Indiquez le nom de votre boutique.');
    const creds=await passwordFields(d.password);
    await transact(()=>{
      if(!current())return;
      const rows=read(accountsKey[role]);
      if(hasDuplicate(rows,email,phone))return report('Cet identifiant existe déjà dans cet espace. Utilisez Connexion.');
      if(role==='buyer'&&email&&read(oldBuyerKey,null)?.email?.toLowerCase()===email)return report('Cet e-mail possède un ancien profil. Choisissez Connexion puis Activer un ancien profil local.');
      const account={id:crypto.randomUUID(),name:d.name.trim(),email,phone,...creds,createdAt:new Date().toISOString()};
      if(role==='buyer')Object.assign(account,{promotions:!!d.promotions,newProducts:!!d.newProducts});
      if(role==='seller')Object.assign(account,{shop:d.shop.trim(),locality:d.locality.trim(),category:d.category,story:d.story,cfeNumber:d.cfeNumber,nif:d.nif,atnCert:d.atnCert,formalizationHelp:!!d.formalizationHelp,status:'pending',certified:false,subscriptionStatus:'none'});
      if(saveAll([[accountsKey[role],[account,...rows]],...session(role,account.id)]))finish(role);
      else report('Le compte n’a pas pu être enregistré sur cet appareil.');
    });
  });
  legacy.onsubmit=guard(async(e,current)=>{
    const d=Object.fromEntries(new FormData(legacy)),role=d.role;
    if(d.password!==d.confirm||d.password.length<8)return report('Vérifiez les deux mots de passe.');
    const creds=await passwordFields(d.password);
    await transact(()=>{
      if(!current())return;
      const rows=read(accountsKey[role]);let row,changes=[];
      if(role==='seller')row=rows.find(s=>matches(s,d.identifier)&&!s.passwordHash&&!s.passwordSalt);
      else {
        const old=read(oldBuyerKey,null);
        if(old&&matches(old,d.identifier)&&!hasDuplicate(rows,old.email,old.phone)){
          row={...old,id:crypto.randomUUID(),createdAt:new Date().toISOString(),legacyEmail:old.email};
          rows.unshift(row);changes.push([oldBuyerKey,null]);
        }
      }
      if(!row)return report('Aucun ancien profil à activer pour cet identifiant dans cet espace.');
      Object.assign(row,creds);
      if(saveAll([[accountsKey[role],rows],...changes,...session(role,row.id)]))finish(role);
    });
  });
  for(const button of demo.querySelectorAll('[data-demo-role]')){
    button.onclick=guard(async(e,current)=>{
      const role=button.dataset.demoRole, id='maplenou-demo-'+role, email=(role==='seller'?'sika':'ama')+'@maplenou.example';
      const creds=await passwordFields('demo1234');
      await transact(()=>{
        if(!current())return;const rows=read(accountsKey[role]),existing=rows.find(row=>row.id===id);
        if(hasDuplicate(rows,email,'',id)||existing&&!existing.demo)return report('Ces identifiants de démonstration sont déjà utilisés sur cet appareil.');
        const changes=[];
        if(!existing){
          const row={id,email,phone:'',name:demoNames[role],demo:true,createdAt:new Date().toISOString(),...creds};
          if(role==='seller')Object.assign(row,{shop:'Atelier Sika · Démo',locality:'Kpalimé',category:'Mode & textile',story:'Tissage artisanal de démonstration.',status:'approved',certified:false,subscriptionStatus:'none'});
          changes.push([accountsKey[role],[row,...rows]],...firstVisitExamples(role,row));
        }
        if(saveAll([...changes,...session(role,id)]))finish(role);
      });
    });
  }
  return {open};
}

