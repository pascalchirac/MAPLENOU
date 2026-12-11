// Catalogue pédagogique. Seule la ferme de Kovié utilise la ligne de test fournie pour les tickets.
const products = [
      {id:1,name:'Miel doré des collines',category:'Alimentation',seller:'Ferme Démo Kovié',place:'Kovié',price:3500,emoji:'🍯',art:'art-miel',photo:'0% 0%',tag:'Récolte artisanale',desc:'Miel de démonstration'},
      {id:2,name:'Savon doux au karité',category:'Beauté & soin',seller:'Atelier Démo Afi',place:'Lomé',price:1500,emoji:'🧼',art:'art-savon',photo:'33.333% 0%',tag:'Soin naturel',desc:'Savon de démonstration'},
      {id:3,name:'Pagne tissé — Soleil',category:'Mode & textile',seller:'Tissage Démo Nunya',place:'Kpalimé',price:12000,emoji:'🧵',art:'art-pagne',photo:'66.667% 0%',tag:'Pièce artisanale',desc:'Textile de démonstration'},
      {id:4,name:'Panier tressé à la main',category:'Maison & artisanat',seller:'Mains Démo d’Or',place:'Tsévié',price:6500,emoji:'🧺',art:'art-panier',photo:'100% 0%',tag:'Fait main',desc:'Panier de démonstration'},
      {id:5,name:'Gari fin — sachet 1 kg',category:'Alimentation',seller:'Coopérative Démo Agou',place:'Agou',price:1800,emoji:'🌾',art:'art-gari',photo:'0% 100%',tag:'Produit du terroir',desc:'Gari de démonstration'},
      {id:6,name:'Piment rouge séché',category:'Alimentation',seller:'Jardin Démo d’Akou',place:'Atakpamé',price:1200,emoji:'🌶️',art:'art-piment',photo:'33.333% 100%',tag:'Récolte locale',desc:'Piment de démonstration'},
      {id:7,name:'Beurre de karité brut',category:'Beauté & soin',seller:'Atelier Démo Kékéli',place:'Sokodé',price:2800,emoji:'🫙',art:'art-karite',photo:'66.667% 100%',tag:'Ingrédient naturel',desc:'Karité de démonstration'},
      {id:8,name:'Café torréfié — 250 g',category:'Boissons',seller:'Maison Démo des Monts',place:'Kpalimé',price:4200,emoji:'☕',art:'art-cafe',photo:'100% 100%',tag:'Petite production',desc:'Café de démonstration'},
      {id:9,name:'Miel doré — petit pot',category:'Alimentation',seller:'Ferme Démo Kovié',place:'Kovié',price:1800,art:'art-miel',photo:'0% 0%',tag:'Format découverte',desc:'Petit pot de miel de la même exploitation de démonstration.'}
    ];
const regions = {Kovié:'Maritime', Lomé:'Maritime', Tsévié:'Maritime', Kpalimé:'Plateaux', Agou:'Plateaux', Atakpamé:'Plateaux', Sokodé:'Centrale', Kara:'Kara', Dapaong:'Savanes'};
export const examples = products.map(p => ({
  ...p, stock:20, region:regions[p.place], origin:p.place, producer:p.seller,
  sellerPhone:p.seller==='Ferme Démo Kovié'?'+22891958980':'', status:'published'
}));
