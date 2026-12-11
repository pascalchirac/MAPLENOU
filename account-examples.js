import {keys,read} from './state.js';
import {examples} from './data.js';

export function firstVisitExamples(role,account){
  const createdAt=new Date().toISOString();
  if(role==='seller'){
    const product={id:crypto.randomUUID(),sellerId:account.id,seller:account.shop,name:'Étoffe tissée de Kpalimé · exemple',category:'Mode & textile',place:'Kpalimé',region:'Plateaux',origin:'Togo',producer:account.shop,price:4500,stock:6,desc:'Échantillon de tissage pour la démonstration du suivi vendeur.',status:'pending',createdAt};
    return [[keys.listings,[product,...read(keys.listings)]]];
  }
  const p=examples.find(item=>item.id===1),threadId=crypto.randomUUID(),shopKey='sample:'+p.seller;
  const thread={id:threadId,shopKey,shopName:p.seller,buyerId:account.id,selection:[{name:p.name,qty:1}],sample:true,updatedAt:createdAt,messages:[{role:'demo',text:'Voici un exemple de discussion liée à votre ticket de miel.',at:createdAt}]};
  const order={reference:'MAP-DEMO-'+crypto.randomUUID().slice(0,8).toUpperCase(),createdAt,status:'simulé',shopKey,shopName:p.seller,phone:p.sellerPhone,buyerId:account.id,buyerName:account.name,buyerPhone:'',area:'Kovié',mode:'Retrait',payment:'Paiement à la livraison',threadId,items:[{name:p.name,productId:p.id,quantity:1,unitPrice:p.price}],total:p.price};
  return [['maplenou-thread-v1-'+threadId,thread],[keys.orders,[order,...read(keys.orders)]]];
}

