import type {ShippingSnapshot} from '../../lib/shipping';

export function ShippingBreakdown({shipping}:{shipping?:ShippingSnapshot}) {
 if(!shipping)return null;
 return <section className="shipping-breakdown">
  <h3>Shipping by weight</h3>
  <div className="shipping-calculation"><span>{shipping.billable_kg} kg × ${shipping.settings.rate_usd.toFixed(2)} / kg</span><strong>${shipping.cost_usd.toFixed(2)}</strong></div>
  <ul className="shipping-packages">{shipping.lines.map((line,index)=><li key={index}>
   {shipping.lines.length>1&&<h4>{line.product}</h4>}
   <p className="shipping-unit-label">{line.quantity} {line.quantity===1?'unit':'units'} · weights below are per unit</p>
   <dl className="shipping-weights"><div><dt>Actual weight</dt><dd>{line.weight_kg} kg</dd></div>{line.volumetric_kg!==null&&<div><dt>Size-based weight</dt><dd>{Number(line.volumetric_kg.toFixed(3))} kg</dd></div>}<div><dt>Charged weight</dt><dd>{line.billable_kg} kg</dd></div></dl>
   {line.length_cm!=null&&<p className="shipping-dimensions">Package size: {line.length_cm} × {line.width_cm} × {line.height_cm} cm{line.volumetric_kg!==null?` · size-based weight = length × width × height ÷ ${shipping.settings.divisor}`:''}.</p>}
  </li>)}</ul>
  <p className="shipping-rule">{shipping.settings.method==='higher'?'We use the higher of actual and size-based weight.':'We use actual package weight.'} Each unit is rounded up to the next {shipping.settings.increment_kg} kg.</p>
  <p className="shipping-assurance">Staff confirmed these measurements. This quote keeps this rate; warehouse differences need your review before any extra charge.</p>
 </section>;
}
