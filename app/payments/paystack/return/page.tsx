import ReturnResult from './result';
export default async function PaymentReturn({searchParams}:{searchParams:Promise<{reference?:string;order?:string}>}){
 const {reference,order}=await searchParams;
 if(!reference||!/^buyam-[a-f0-9-]{36}$/.test(reference)||!order||!/^[a-f0-9-]{36}$/i.test(order))return <><h1>Payment reference unavailable</h1><p>Open your saved order to check its payment status.</p><a href="/account?view=orders">My orders</a></>;
 return <ReturnResult reference={reference} order={order}/>;
}
