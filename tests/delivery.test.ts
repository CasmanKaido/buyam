import test from 'node:test';import assert from 'node:assert/strict';
import {nigerianPhone,validateDelivery,deliveryAddress,nigeriaStates} from '../lib/delivery.ts';
import {createDemoOrder,refreshOrderAcceptance} from '../lib/order-workflow.ts';
const contact={recipient_name:'  Àmàra   Okafor ',phone:'0801 234 5678',state:'lagos',city:' Ikeja ',address_line:'14 Example Street\nNear test landmark',country:'NG'};
test('delivery normalizes names, whitespace, state and Nigerian mobile format without retaining unknown fields',()=>{
 const delivery=validateDelivery({...contact,token:'PRIVATE',email:'PRIVATE',owner:'PRIVATE'});
 assert.deepEqual(delivery,{recipient_name:'Àmàra Okafor',phone:'+2348012345678',state:'Lagos',city:'Ikeja',address_line:'14 Example Street Near test landmark',country:'NG'});
 assert.equal(nigeriaStates.length,37);assert.equal(deliveryAddress(delivery),'14 Example Street Near test landmark, Ikeja, Lagos, Nigeria');
 for(const phone of ['08012345678','+234 801 234 5678','2348012345678','(0801) 234-5678'])assert.equal(nigerianPhone(phone),delivery.phone);
 assert.equal(validateDelivery({...contact,state:'Federal Capital Territory'}).state,'Federal Capital Territory');
});
test('delivery rejects missing, foreign, malformed and oversized contact fields',()=>{
 for(const value of [null,{},[],{...contact,recipient_name:'1'},{...contact,recipient_name:'a'.repeat(101)},{...contact,phone:'+1 202 555 0100'},{...contact,phone:'0801234'},{...contact,phone:'08012345678 ext2'},{...contact,phone:'+234+8012345678'},{...contact,state:'Not a state'},{...contact,country:'US'},{...contact,city:' '},{...contact,address_line:'x'.repeat(401)},{...contact,recipient_name:'Name\u0000test'}])assert.throws(()=>validateDelivery(value));
});
test('accepted orders copy the delivery snapshot without mutating it; legacy addresses remain readable',()=>{
 const delivery=validateDelivery(contact),at='2026-10-17T12:00:00Z';
 const quote={id:'q',revision:1,customer_id:'customer',product:'Item',quantity:1,variation:'Black',address:deliveryAddress(delivery),delivery,total_minor:10000,accepted_at:at};
 const order=createDemoOrder(quote,'order',at);assert.deepEqual(order.delivery,delivery);assert.notEqual(order.delivery,delivery);
 refreshOrderAcceptance(order,{...quote,revision:2},at);assert.deepEqual(order.delivery,delivery);order.delivery!.city='Changed only in test copy';assert.equal(delivery.city,'Ikeja');
 const {delivery:_,...legacy}=quote;assert.equal(createDemoOrder(legacy,'legacy',at).delivery,undefined);
});
