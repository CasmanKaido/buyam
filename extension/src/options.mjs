const input=document.querySelector('#origin'),status=document.querySelector('#status');
const initial=await chrome.runtime.sendMessage({type:'get'});if(initial.ok)input.value=initial.origin;
document.querySelector('form').addEventListener('submit',async event=>{event.preventDefault();const result=await chrome.runtime.sendMessage({type:'origin',origin:input.value});status.textContent=result.ok?'Website address saved.':result.error;});
document.querySelector('#clear').addEventListener('click',async()=>{if(!confirm('Remove all items from your extension cart? Submitted BuyAm requests are not affected.'))return;const result=await chrome.runtime.sendMessage({type:'clear'});status.textContent=result.ok?'Extension cart cleared.':result.error;});
