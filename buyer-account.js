import {esc} from './ui.js';
import {saveAll,transact} from './state.js';
export function mountBuyerAccount({read, write, salt, hash, matches, validPhone, money, onChange, orders}) {
  const sessionKey = 'maplenou-customer-session-v2';
  const oldKey = 'maplenou-customer-profile-v1';
  const accountKey = 'maplenou-buyers-v2';
  const dialog = document.querySelector('#customerAccountDialog');
  const body = document.querySelector('#customerAccountBody');
  const accounts = () => read(accountKey, []);
  const current = () => accounts().find(row => row.id === read(sessionKey, null));
  const legacy = () => read(oldKey, null);
  const field = (id, text, type, attrs) => `<label class="field" for="${id}">${text}<input id="${id}" name="${id}" type="${type}" ${attrs}></label>`;
  const preferences = `<fieldset class="customer-preferences"><legend>Notifications facultatives</legend>
    <label class="customer-consent"><input type="checkbox" name="promotions"> Offres et promotions</label>
    <label class="customer-consent"><input type="checkbox" name="newProducts"> Nouveaux articles</label>
    <label class="customer-consent"><input type="checkbox" name="consent"> J’accepte l’utilisation de mon e-mail pour les notifications sélectionnées.</label></fieldset>`;
  function render(mode) {
    const active = current();
    if (active && mode !== 'edit') {
      const previous = active.legacyEmail ? read('maplenou-customer-orders-v1', []).filter(o => o.customerEmail === active.legacyEmail) : [];
      const history = orders().filter(o => o.buyerId === active.id).concat(previous);
      body.innerHTML = `<p>Bonjour <strong>${esc(active.name)}</strong></p>
        <p>${esc([active.email, active.phone].filter(Boolean).join(' · '))}</p>
        <h3>Mes préférences e-mail</h3><p>Promotions : ${active.promotions?'activées':'désactivées'} · Nouveaux articles : ${active.newProducts?'activés':'désactivés'}</p>
        <h3>Mon historique d’achats</h3>${history.length ? history.map(o => `<article class="customer-order-card"><b>${esc(o.reference)}</b> · ${esc(money(o.total))}<p>${esc(o.shopName || 'Commande de démonstration')} · ${esc(new Date(o.createdAt).toLocaleDateString('fr-FR'))}</p><ul>${(o.items||[]).map(item=>`<li>${esc(item.name)} × ${esc(item.quantity)}</li>`).join('')}</ul>${o.threadId?`<button class="report-link" data-ticket="${esc(o.reference)}">Ouvrir le ticket</button>`:''}</article>`).join('') : '<p>Aucun achat enregistré.</p>'}
        <div class="customer-account-actions"><button class="btn" data-edit>Modifier mes préférences</button><button class="mini-action secondary" data-logout>Se déconnecter</button></div>`;
      body.querySelector('[data-edit]').onclick = () => render('edit');
      body.querySelector('[data-logout]').onclick = () => { if (write(sessionKey,null)) {onChange(); render('login');} };
      return;
    }
    const old = !active && legacy();
    const edit = mode === 'edit' && active;
    const signup = mode === 'signup' || mode === 'activate';
    const migrating = mode === 'activate' && old;
    const registering = signup || edit;
    body.innerHTML = `<p class="customer-demo-note">Compte de démonstration enregistré dans ce navigateur. Utilisez un mot de passe réservé à la maquette.</p>
      ${!edit ? '<div class="account-switch"><button type="button" data-mode="login" aria-pressed="'+!signup+'">Se connecter</button><button type="button" data-mode="signup" aria-pressed="'+signup+'">Créer un compte</button></div>' : ''}
      ${old && !migrating ? '<p>Un ancien profil est présent sur cet appareil. <button class="report-link" data-mode="activate">Activer mon ancien profil</button></p>' : ''}
      <form class="form" id="buyerAccountForm">
      ${registering ? field('customerName','Nom complet','text','required autocomplete="name" maxlength="80"') +
        field('customerEmail','Adresse e-mail','email','autocomplete="email" maxlength="160"') +
        field('customerPhone','Numéro de téléphone','tel','autocomplete="tel" maxlength="22"') + '<small>Renseignez au moins une adresse e-mail ou un numéro de téléphone.</small>' :
        field('customerIdentifier','E-mail ou téléphone','text','required autocomplete="username" autocapitalize="none"')}
      ${!edit ? field('customerPassword',signup?'Mot de passe (8 caractères minimum)':'Mot de passe','password',signup?'required minlength="8" autocomplete="new-password"':'required autocomplete="current-password"') : ''}
      ${signup ? field('customerConfirm','Confirmer le mot de passe','password','required autocomplete="new-password"') : ''}
      ${registering ? preferences : ''}<p role="status" aria-live="polite" class="form-note" id="buyerFeedback"></p>
      <div class="customer-account-actions"><button class="btn" type="submit">${edit?'Enregistrer mes préférences':migrating?'Activer mon accès':signup?'Créer mon compte':'Se connecter'}</button>
      <button class="mini-action secondary" type="button" data-cancel>${edit?'Retour':'Continuer sans compte'}</button></div></form>`;
    const form = body.querySelector('form'), f = form.elements;
    const profile = edit || migrating;
    if (profile) {
      f.customerName.value = profile.name || ''; f.customerEmail.value = profile.email || ''; f.customerPhone.value = profile.phone || '';
      if (migrating) f.customerEmail.readOnly = true;
      f.newProducts.checked = !!profile.newProducts; f.promotions.checked = !!profile.promotions; f.consent.checked = !!(profile.newProducts || profile.promotions);
    }
    body.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {render(b.dataset.mode);body.querySelector('input')?.focus();});
    body.querySelector('[data-cancel]').onclick = () => edit ? render() : dialog.close();
    form.onsubmit = async event => {
      event.preventDefault();
      const submit = form.querySelector('[type=submit]'); if (submit.disabled) return;
      submit.disabled = true;
      const fail = message => {body.querySelector('#buyerFeedback').textContent=message;};
      try {
        let account;
        if (!registering) {
          account = accounts().find(row => matches(row,f.customerIdentifier.value));
          if (!account || await hash(f.customerPassword.value,account.passwordSalt) !== account.passwordHash) return fail('Identifiant ou mot de passe incorrect.');
        } else {
          const name=f.customerName.value.trim(), email=f.customerEmail.value.trim().toLowerCase(), phone=f.customerPhone.value.trim();
          if (!name || (!email && !phone) || (phone && !validPhone(phone))) return fail('Renseignez votre nom et un e-mail ou un téléphone valide.');
          if ((f.newProducts.checked || f.promotions.checked) && (!email || !f.consent.checked)) return fail('Pour recevoir des notifications, renseignez un e-mail et cochez le consentement.');
          if (signup && f.customerPassword.value !== f.customerConfirm.value) return fail('Les mots de passe ne correspondent pas.');
          if (!migrating && old?.email && email === old.email.toLowerCase()) return fail('Utilisez « Activer mon ancien profil » pour cette adresse.');
          account = edit ? {...active} : {id:crypto.randomUUID(),createdAt:new Date().toISOString()};
          if (signup) {
            account.passwordSalt=salt();account.passwordHash=await hash(f.customerPassword.value,account.passwordSalt);
            if (migrating) account.legacyEmail=old.email;
          }
          const saved=await transact(()=>{
          const rows=accounts();
          if(edit&&current()?.id!==account.id)return false;
          if(rows.some(row => row.id!==account.id && ((email && matches(row,email)) || (phone && matches(row,phone))))) return fail('Cet e-mail ou ce téléphone est déjà utilisé dans cet espace acheteur.');
          Object.assign(account,{name,email,phone,promotions:f.promotions.checked,newProducts:f.newProducts.checked});
          const updates=[[accountKey,[account,...rows.filter(row=>row.id!==account.id)]],[sessionKey,account.id]];
          if(migrating)updates.push([oldKey,null]);
          if(!saveAll(updates)){fail('Le navigateur ne peut pas enregistrer ce compte.');return false;}
          return true;
          });
          if(!saved)return;
          onChange();render();return;
        }
        if (!write(sessionKey,account.id)) return fail('La session locale ne peut pas être ouverte.');
        onChange();render();
      } catch { fail('Le navigateur n’a pas pu enregistrer ou ouvrir cette session.'); }
      finally { submit.disabled=false; }
    };
  }
  return {current,render,refresh(){if(dialog.open && !body.querySelector("form"))render();}};
}
