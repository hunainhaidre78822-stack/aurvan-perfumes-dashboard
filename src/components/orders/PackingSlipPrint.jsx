import { formatAddress, formatCurrency, formatDate, paymentMethodLabel } from '../../utils/format';

function PackingSlip({ order }) {
  const address = formatAddress(order.shipping_address);
  const items = order.order_items || [];
  return (
    <article className="packing-slip">
      <header className="packing-slip-head">
        <div className="packing-slip-brand">
          <img src="/images/aurevan-logo.png" alt="Aurevan" />
          <div><strong>AUREVAN</strong><small>FRAGRANCE · LEAVE AN IMPRESSION</small></div>
        </div>
        <div className="packing-slip-label">PACKING SLIP<small>Customer parcel copy</small></div>
      </header>
      <div className="packing-slip-rule" />
      <div className="packing-slip-order">
        <div><small>ORDER NUMBER</small><strong>{order.order_number || order.id}</strong></div>
        <div><small>ORDER DATE</small><strong>{formatDate(order.created_at)}</strong></div>
      </div>
      <section className="packing-slip-address">
        <small>SHIP TO</small>
        <strong>{order.shipping_name || 'Customer'}</strong>
        <span>{order.shipping_phone || 'Phone not provided'}</span>
        <span>{address.length ? address.join(', ') : 'Address not provided'}</span>
      </section>
      <table className="packing-slip-items">
        <thead><tr><th>ITEM</th><th>QTY</th></tr></thead>
        <tbody>{items.map((item, index) => <tr key={item.id || index}><td><strong>{item.product_name || 'Product'}</strong>{item.product_sku ? <small>SKU: {item.product_sku}</small> : null}</td><td>{item.quantity || 0}</td></tr>)}</tbody>
      </table>
      <div className="packing-slip-bottom">
        <div><small>PAYMENT</small><strong>{paymentMethodLabel(order.payment_method)} · {String(order.payment_status || 'unpaid').toUpperCase()}</strong></div>
        <div className="packing-slip-total"><small>COLLECT / ORDER TOTAL</small><strong>{formatCurrency(order.grand_total, order.currency || 'PKR')}</strong></div>
      </div>
      {order.customer_note ? <p className="packing-slip-note"><b>Note:</b> {order.customer_note}</p> : null}
      <footer className="packing-slip-thanks">Thank you for choosing AUREVAN.</footer>
    </article>
  );
}

export default function PackingSlipPrint({ orders = [] }) {
  if (!orders.length) return null;
  const pages = [];
  for (let index = 0; index < orders.length; index += 4) pages.push(orders.slice(index, index + 4));
  return <div className="packing-slips-print-root" aria-hidden="true">{pages.map((page, index) => <section className="packing-slips-page" key={page[0]?.id || index}>{page.map(order => <PackingSlip key={order.id} order={order} />)}</section>)}</div>;
}
