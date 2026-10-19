import {displayMoney,listingReviewChange} from './core.mjs';
export function mountBuyAm({host,styles,fontURL,send,readProduct,popup=false}) {
  const root=host.attachShadow({mode:'open'});
  // Chrome does not consistently register @font-face rules inside a shadow tree.
  const face=new FontFace('Inter',`url("${fontURL}")`);document.fonts.add(face);void face.load().catch(()=>{});
  const sheet=document.createElement('style');sheet.textContent=`@font-face{font-family:Inter;src:url("${fontURL}")}\n${styles}`;root.append(sheet);
  const el=(tag,props={},...children)=>{const node=document.createElement(tag);for(const [key,value]of Object.entries(props)){if(key.startsWith('on'))node.addEventListener(key.slice(2).toLowerCase(),value);else if(key==='class')node.className=value;else if(key==='text')node.textContent=value;else node.setAttribute(key,String(value));}for(const child of children.flat())if(child)node.append(child);return node;};
  const button=(label,fn,kind='secondary')=>el('button',{type:'button',class:kind,text:label,onClick:fn});
  let items=[],busy=false,current=null,origin='',returnFocus=null;
  const message=el('p',{role:'status',class:'message','aria-live':'polite'});
  const cartTitle=el('h2',{id:'buyam-cart-heading',text:'Your BuyAm cart'});
  const cartBody=el('div',{class:'cart-body'}),cartFoot=el('div',{class:'cart-foot'});
  const close=button('Close',()=>dialog.close(),'text');close.setAttribute('aria-label','Close BuyAm cart');
  const dialog=el('dialog',{'aria-labelledby':'buyam-cart-heading'},el('header',{},cartTitle,close),cartBody,cartFoot);
  dialog.addEventListener('close',()=>returnFocus?.focus());
  dialog.addEventListener('click',event=>{if(event.target===dialog){const rect=dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();}});
  const cartButton=button('Cart (0)',()=>openCart(),'text');
  const brand=el('strong',{class:'brand',text:'BUYAM'});
  const panel=el('section',{class:popup?'panel popup':'panel','aria-label':'Shop with BuyAm'},el('header',{},brand,cartButton));
  const productBody=el('div',{class:'product-body'});
  panel.append(productBody,message);
  root.append(panel,dialog);
  async function act(action){
    if(busy)return null;busy=true;panel.setAttribute('aria-busy','true');dialog.setAttribute('aria-busy','true');
    for(const node of root.querySelectorAll('button'))node.disabled=true;
    try{const response=await send(action);if(!response?.ok)throw new Error(response?.error||'Your cart could not be saved. Try again.');items=response.items;origin=response.origin;message.textContent='';renderCart();return response;}
    catch(error){message.textContent=error.message;message.className='message error';if(dialog.open){const note=el('p',{class:'error',role:'alert',text:error.message});cartBody.prepend(note);}return null;}
    finally{busy=false;panel.removeAttribute('aria-busy');dialog.removeAttribute('aria-busy');for(const node of root.querySelectorAll('button'))node.disabled=false;}
  }
  function openCart(){returnFocus=root.activeElement;if(!dialog.open)dialog.showModal();renderCart();}
  function renderCart(){
    cartButton.textContent=`Cart (${items.reduce((n,item)=>n+item.quantity,0)})`;cartBody.replaceChildren();cartFoot.replaceChildren();
    if(!items.length){cartBody.append(el('p',{class:'empty',text:'Your cart is empty. Add an item from Amazon or eBay to request a delivered quote.'}));cartFoot.append(button('Keep shopping',()=>dialog.close()));return;}
    const list=el('ul',{class:'items'});
    for(const item of items){
      const row=el('li');
      if(item.image){const image=el('img',{src:item.image,alt:'',width:64,height:64,referrerpolicy:'no-referrer'});image.addEventListener('error',()=>image.hidden=true);row.append(image);}
      const info=el('div',{class:'item-info'},el('h3',{text:item.product}),el('p',{text:item.variation||'No options specified'}),el('a',{href:item.url,target:'_blank',rel:'noreferrer',text:item.url.includes('amazon.com')?'Amazon.com':'eBay.com'}));
      const controls=el('div',{class:'item-controls'});
      const quantity=el('input',{type:'number',min:1,max:100,value:item.quantity,'aria-label':`Quantity of ${item.product}`});
      quantity.addEventListener('change',()=>{const n=Number(quantity.value);if(!Number.isInteger(n)||n<1||n>100){quantity.value=String(item.quantity);return;}void act({type:'quantity',id:item.id,quantity:n});});
      controls.append(quantity,button('Remove',()=>act({type:'remove',id:item.id}),'text'));
      const amount=el('strong',{class:'amount',text:displayMoney(item.unit_price_minor===null?null:item.unit_price_minor*item.quantity,item.currency)});
      info.append(controls);row.append(info,amount);list.append(row);
    }
    cartBody.append(list);
    const subtotal=items.every(item=>item.unit_price_minor!==null&&item.currency==='USD')?items.reduce((n,item)=>n+item.unit_price_minor*item.quantity,0):null;
    const checkout=button('Continue on BuyAm',async()=>{const result=await act({type:'checkout'});if(result){message.textContent='Your cart opened on BuyAm. Confirm the items there to continue.';}},'primary');
    cartFoot.append(el('div',{class:'subtotal'},el('span',{text:'Item subtotal'}),el('strong',{text:displayMoney(subtotal,'USD')})),el('p',{text:'Shipping by kg and fees are confirmed in your quote. Nothing is purchased yet.'}),checkout,button('Keep shopping',()=>dialog.close(),'text'));
  }
  function renderProduct(draft=null){
    message.textContent='';message.className='message';
    productBody.replaceChildren();
    if(popup){productBody.append(el('h1',{text:'Shop. Add. We deliver.'}),el('p',{text:'Open an Amazon or eBay product and use the BuyAm panel to add it.'}),button('Review cart',()=>openCart(),'primary'),button('Settings',()=>chrome.runtime.openOptionsPage(),'text'));return;}
    try{current=readProduct();}catch{current=null;}
    if(!current){productBody.append(el('p',{text:'Open an Amazon or eBay product to add it.'}));return;}
    productBody.append(el('p',{class:'intro',text:'Delivered to Nigeria'}));
    const form=el('form');
    const title=el('input',{id:'buyam-product',value:draft?.product??current.product,required:'',maxlength:300});
    const options=el('input',{id:'buyam-options',value:draft?.variation??current.variation,maxlength:500,placeholder:'Size, colour, seller, condition'});
    const quantity=el('input',{id:'buyam-quantity',type:'number',value:draft?.quantity??1,min:1,max:100,required:''});
    const price=el('p',{class:'price',text:displayMoney(current.unit_price_minor,current.currency)});
    const update=button('Read page again',()=>renderProduct(),'text');
    const add=el('button',{type:'submit',class:'primary',text:'Add to BuyAm cart'});
    form.append(el('label',{for:'buyam-product',text:'Item'}),title,price,el('label',{for:'buyam-options',text:'Item options'}),options,el('div',{class:'add-row'},el('div',{},el('label',{for:'buyam-quantity',text:'Qty'}),quantity),add),el('p',{class:'fine',text:current.measurements?.weight_kg?`Listed ${current.measurements.basis} weight: ${current.measurements.weight_kg} kg · to confirm`:'Shipping weight confirmed during review.'}),update);
    form.addEventListener('submit',async event=>{
      event.preventDefault();if(busy)return;
      let latest;try{latest=readProduct();}catch{message.className='message error';message.textContent='This page could not be read. Try Read page again before adding the item.';return;}
      const changed=listingReviewChange(current,latest);
      if(changed){
        renderProduct(changed==='price'?{product:title.value,variation:options.value,quantity:quantity.value}:null);
        message.className='message error';
        message.textContent=changed==='product'?'The product changed. Check its details and add it again.':changed==='options'?'The selected options changed. Check the refreshed item before adding.':latest.unit_price_minor===null?'The listing price is now unavailable. Review the item before adding it for a staff quotation.':`The listing price changed to ${displayMoney(latest.unit_price_minor,latest.currency)}. Review it, then add the item again.`;
        productBody.querySelector('button[type="submit"]')?.focus();
        return;
      }
      const result=await act({type:'add',item:{...latest,product:title.value,variation:options.value,quantity:Number(quantity.value)}});
      if(result){message.className='message';message.textContent='Added to your BuyAm cart.';openCart();}
    });
    productBody.append(form);
  }
  renderProduct();void act({type:'get'});
  return {refresh:()=>{if(!busy)renderProduct();},sync:()=>act({type:'get'}),openCart};
}
