import {addToCart,cleanCart,appOrigin,handoffURL} from './core.mjs';
const CART='buyam-cart-v1', ORIGIN='buyam-origin';
let queue=Promise.resolve();
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
  if(sender.id!==chrome.runtime.id)return;
  const operation=async()=>{
    const saved=await chrome.storage.local.get([CART,ORIGIN]);
    const config=await (await fetch(chrome.runtime.getURL('config.json'))).json();
    const origin=appOrigin(saved[ORIGIN]||config.origin);
    let items=cleanCart(saved[CART]||[]);
    switch(message?.type){
      case 'get':break;
      case 'add':items=addToCart(items,message.item,crypto.randomUUID());break;
      case 'quantity':items=cleanCart(items.map(item=>item.id===message.id?{...item,quantity:message.quantity}:item));break;
      case 'remove':items=items.filter(item=>item.id!==message.id);break;
      case 'clear':items=[];break;
      case 'origin':
        if(sender.url!==chrome.runtime.getURL('options.html'))throw new Error('Change the BuyAm address from extension settings.');
        await chrome.storage.local.set({[ORIGIN]:appOrigin(message.origin)});return {items,origin:appOrigin(message.origin)};
      case 'checkout':await chrome.tabs.create({url:handoffURL(origin,items)});return {items,origin};
      default:throw new Error('Unknown cart action.');
    }
    if(message.type!=='get')await chrome.storage.local.set({[CART]:items});
    await chrome.action.setBadgeText({text:items.length?String(items.reduce((n,item)=>n+item.quantity,0)):''});
    await chrome.action.setBadgeBackgroundColor({color:'#17c7ba'});
    return {items,origin};
  };
  queue=queue.catch(()=>{}).then(operation);
  queue.then(data=>reply({ok:true,...data}),error=>reply({ok:false,error:error instanceof Error?error.message:'Your cart could not be saved. Please try again.'}));
  return true;
});
