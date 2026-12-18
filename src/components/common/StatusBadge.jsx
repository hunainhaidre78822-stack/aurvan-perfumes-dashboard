import { getOrderStatusMeta, getPaymentStatusMeta } from '../../utils/format';

export function OrderStatusBadge({ status }) {
  const meta = getOrderStatusMeta(status);
  return (
    <span className={`badge badge-${meta.tone}`}>
      <span className="badge-dot" aria-hidden="true" />
      {meta.label}
    </span>
  );
}

export function PaymentStatusBadge({ status }) {
  const meta = getPaymentStatusMeta(status);
  return <span className={`badge badge-${meta.tone}`}>{meta.label}</span>;
}

export function SoftBadge({ tone = 'neutral', children }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}
