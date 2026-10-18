import {pageProduct} from './extract.mjs';
import {mountBuyAm} from './ui.mjs';
// Styles are injected at build time. Source runs in Chrome's isolated content-script world.
let mounted=null,host=null,scheduled=null,lastURL=location.href;
const readProduct=()=>pageProduct(document,location.href);
function attach(){
  try{readProduct();}catch{if(host)host.remove();host=null;mounted=null;return;}
  const anchor=document.querySelector(location.hostname.includes('amazon.com')?'#desktop_buybox, #buybox, #rightCol':'#RightSummaryPanel, .x-buybox, .x-buybox-section');
  if(!host){host=document.createElement('div');host.id='buyam-extension-panel';}
  if(!host.isConnected){if(anchor)anchor.prepend(host);else{host.style.cssText='position:fixed;right:20px;bottom:20px;width:290px;z-index:2147483000;max-height:85vh;overflow:auto';document.body.append(host);}}
  // If the store renders its purchase box later, move the existing panel into it.
  if(anchor&&!anchor.contains(host)){host.style.cssText='';anchor.prepend(host);}
  if(!mounted)mounted=mountBuyAm({host,styles:BUYAM_STYLES,fontURL:chrome.runtime.getURL('inter.ttf'),send:message=>chrome.runtime.sendMessage(message),readProduct});
  if(lastURL!==location.href){lastURL=location.href;mounted.refresh();}
}
attach();
// Store pages can replace the purchase box or switch variants without navigation.
const observer=new MutationObserver(()=>{if(scheduled)return;scheduled=setTimeout(()=>{scheduled=null;attach();},500);});
observer.observe(document.body,{childList:true,subtree:true});
chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&changes['buyam-cart-v1'])void mounted?.sync();});
