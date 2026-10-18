import {mountBuyAm} from './ui.mjs';
const styles=await(await fetch(chrome.runtime.getURL('ui.css'))).text();
const ui=mountBuyAm({host:document.querySelector('#app'),styles,fontURL:chrome.runtime.getURL('inter.ttf'),send:message=>chrome.runtime.sendMessage(message),popup:true});
chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&changes['buyam-cart-v1'])void ui.sync();});
