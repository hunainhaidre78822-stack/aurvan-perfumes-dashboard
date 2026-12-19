import { useState } from 'react';
import { Ban, CheckCircle2, Mail, PackageCheck } from 'lucide-react';
import ConfirmDialog from '../common/ConfirmDialog';
import { Spinner } from '../common/StateBlocks';
import { useToast } from '../common/ToastProvider';
import { changeOrderStatus, sendOrderEmail } from '../../lib/orders';
import { getErrorMessage } from '../../lib/supabase';

const ACTIONS = {
  confirmed: {
    title: 'Confirm this order?',
    description:
      'The order will be marked as confirmed and the customer will receive an order confirmation email automatically. The status is saved even if the email fails.',
    confirmLabel: 'Confirm order',
    tone: 'primary',
  },
  delivered: {
    title: 'Mark this order as delivered?',
    description:
      'The order will be marked as delivered and the customer will receive a delivery email automatically. The status is saved even if the email fails.',
    confirmLabel: 'Mark delivered',
    tone: 'primary',
  },
  cancelled: {
    title: 'Cancel this order?',
    description:
      'The order will be marked as cancelled and the customer will no longer see it as active. Stock is not adjusted automatically — you can increase product stock from the Products page if needed.',
    confirmLabel: 'Cancel order',
    tone: 'danger',
  },
};

export default function OrderStatusActions({ order, onUpdated, size = 'md', className = '' }) {
  const toast = useToast();
  const [busy, setBusy] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [resending, setResending] = useState(false);

  const status = String(order?.status || 'pending').toLowerCase();
  const isPending = status === 'pending';
  const canConfirm = isPending;
  const canDeliver = ['confirmed', 'processing', 'shipped'].includes(status);
  const canCancel = ['pending', 'confirmed', 'processing', 'shipped'].includes(status);
  const btnSize = size === 'sm' ? 'btn-sm' : '';

  const runAction = async (action) => {
    setBusy(action);
    try {
      const result = await changeOrderStatus(order, action);
      onUpdated?.(result.order);
      if (action === 'cancelled') {
        toast.success(`Order ${order.order_number || ''} cancelled.`.replace(/\s+/g, ' ').trim());
      } else if (result.email?.sent) {
        toast.success(
          action === 'confirmed'
            ? 'Order confirmed — confirmation email sent.'
            : 'Order marked delivered — delivery email sent.'
        );
      } else {
        toast.error(
          `Order status saved as "${action}", but the customer email failed: ${
            result.email?.error || 'The email service did not respond.'
          }`
        );
      }
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not update the order status.'));
    } finally {
      setBusy(null);
      setConfirmAction(null);
    }
  };

  const handleResendEmail = async (event, label) => {
    setResending(true);
    try {
      const result = await sendOrderEmail(event, order.id);
      if (result.sent) toast.success(`${label} email sent.`);
      else toast.error(`The ${label.toLowerCase()} email failed: ${result.error || 'Unknown error'}`);
    } finally {
      setResending(false);
    }
  };

  if (!canConfirm && !canDeliver && !canCancel) {
    return null;
  }

  const config = confirmAction ? ACTIONS[confirmAction] : null;

  return (
    <>
      <div className={`flex flex-wrap items-center gap-2 ${className}`}>
        {canConfirm && (
          <button type="button" className={`btn btn-primary ${btnSize}`} onClick={() => setConfirmAction('confirmed')} disabled={Boolean(busy)}>
            {busy === 'confirmed' ? <Spinner size={13} /> : <CheckCircle2 size={14} />}
            Confirm order
          </button>
        )}
        {canDeliver && (
          <button type="button" className={`btn btn-primary ${btnSize}`} onClick={() => setConfirmAction('delivered')} disabled={Boolean(busy)}>
            {busy === 'delivered' ? <Spinner size={13} /> : <PackageCheck size={14} />}
            Mark delivered
          </button>
        )}
        {canCancel && (
          <button type="button" className={`btn btn-danger-outline ${btnSize}`} onClick={() => setConfirmAction('cancelled')} disabled={Boolean(busy)}>
            {busy === 'cancelled' ? <Spinner size={13} /> : <Ban size={14} />}
            Cancel order
          </button>
        )}
        {(isPending || status === 'confirmed' || status === 'delivered') && (
          <button
            type="button"
            className={`btn btn-ghost ${btnSize}`}
            onClick={() => handleResendEmail(isPending ? 'new_order' : status === 'confirmed' ? 'order_confirmed' : 'order_delivered', isPending ? 'New-order' : status === 'confirmed' ? 'Confirmation' : 'Delivery')}
            disabled={resending || Boolean(busy)}
            title="Send the relevant order email again"
          >
            {resending ? <Spinner size={13} /> : <Mail size={14} />}
            {isPending ? 'Resend new-order email' : status === 'confirmed' ? 'Resend confirmation email' : 'Resend delivery email'}
          </button>
        )}
      </div>

      {config && (
        <ConfirmDialog
          title={config.title}
          description={config.description}
          confirmLabel={config.confirmLabel}
          cancelLabel="Keep order"
          tone={config.tone}
          busy={busy === confirmAction}
          onConfirm={() => runAction(confirmAction)}
          onCancel={() => { if (!busy) setConfirmAction(null); }}
        />
      )}
    </>
  );
}
