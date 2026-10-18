import type {Delivery} from '../../lib/delivery';
export function DeliveryDetails({delivery,address}:{delivery?:Delivery|null;address?:string}){
 if(!delivery)return address?<p>{address}</p>:null;
 return <div className="delivery-details"><p><strong>{delivery.recipient_name}</strong><br/><a href={`tel:${delivery.phone}`}>{delivery.phone}</a></p><p>{delivery.address_line}<br/>{delivery.city}, {delivery.state}<br/>Nigeria</p></div>;
}
