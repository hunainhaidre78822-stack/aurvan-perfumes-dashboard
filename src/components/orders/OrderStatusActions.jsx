import { useState } from 'react';
import { Ban, CheckCircle2, Mail, PackageCheck, RefreshCw } from 'lucide-react';
import ConfirmDialog from '../common/ConfirmDialog';
import { Spinner } from '../common/StateBlocks';
import { useToast } from '../common/ToastProvider';
import { changeOrderStatus, updateOrderPaymentStatus, sendOrderEmail, reviewSafepayCancellation, fetchOrder } from '../../lib/orders';
import { getErrorMessage } from '../../lib/supabase';

const ACTIONS = {
  mark_paid: { title: 'Mark COD payment as paid?', description: 'Confirm that the cash for this Cash on Delivery order has been received. The payment status will change to PAID.', confirmLabel: 'Mark as Paid', tone: 'primary' },
  mark_unpaid: { title: 'Mark COD payment as unpaid?', description: 'This will change the payment status back to UNPAID. Use this only if the cash has not been received or the previous status was incorrect.', confirmLabel: 'Mark as Unpaid', tone: 'danger' },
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
  approve_cancellation: {
    title: 'Approve cancellation and refund?',
    description:
      'This will cancel the paid Safepay order, restore its stock once, and request a full refund from Safepay. The refund status will update only after Safepay confirms it.',
    confirmLabel: 'Approve & refund',
    tone: 'danger',
  },
  reject_cancellation: {
    title: 'Reject cancellation request?',
    description:
      'The customer cancellation request will be rejected and the order will return to Pending. No refund will be issued.',
    confirmLabel: 'Reject request',
    tone: 'primary',
  },
  retry_refund: {
    title: 'Retry Safepay refund?',
    description:
      'This will submit the full refund again to Safepay. Safepay enforces the original payment limit so an already completed full refund cannot be refunded twice.',
    confirmLabel: 'Retry refund',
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
  const isPaidSafepay = String(order?.payment_method || '').toLowerCase() === 'safepay' && String(order?.payment_status || '').toLowerCase() === 'paid';
  const isCancellationRequested = status === 'cancellation_requested';
  const isRefundFailed = status === 'cancelled' && isPaidSafepay && String(order?.refund_status || '').toLowerCase() === 'failed';
  const canCancel = ['pending', 'confirmed', 'processing', 'shipped'].includes(status) && !isPaidSafepay;
  const isCod = String(order?.payment_method || '').toLowerCase() === 'cod';
  const canManageCodPayment = isCod && ['confirmed', 'processing', 'shipped', 'delivered'].includes(status) && String(order?.payment_status || '').toLowerCase() !== 'refunded';
  const paymentStatus = String(order?.payment_status || 'unpaid').toLowerCase();
  const btnSize = size === 'sm' ? 'btn-sm' : '';

  const runAction = async (action) => {
    setBusy(action);
    try {
      if (action === 'mark_paid' || action === 'mark_unpaid') {
        const nextPaymentStatus = action === 'mark_paid' ? 'paid' : 'unpaid';
        const updated = await updateOrderPaymentStatus(order, nextPaymentStatus);
        onUpdated?.(updated);
        toast.success('COD payment marked ' + nextPaymentStatus.toUpperCase() + '.');
        return;
      }
      if (action === 'approve_cancellation' || action === 'reject_cancellation' || action === 'retry_refund') {
        const decision = action === 'approve_cancellation' ? 'approve' : action === 'reject_cancellation' ? 'reject' : 'retry_refund';
        const result = await reviewSafepayCancellation(order.id, decision);
        const fresh = await fetchOrder(order.id, { force: true });
        if (fresh) onUpdated?.(fresh);
        if (action === 'approve_cancellation' || action === 'retry_refund') {
          toast.success(result.refund_status === 'refunded'
            ? 'Safepay refund confirmed successfully.'
            : result.refund_status === 'failed'
              ? 'Safepay refund failed again. Please check the Safepay dashboard.'
              : 'Safepay refund is being processed.');
        } else {
          toast.success('Cancellation request rejected. Order returned to Pending.');
        }
        return;
      }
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

  if (!canConfirm && !canDeliver && !canCancel && !isCancellationRequested && !isRefundFailed && !canManageCodPayment) {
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
        {canManageCodPayment && paymentStatus !== 'paid' && (
          <button type="button" className={'btn btn-primary ' + btnSize} onClick={() => setConfirmAction('mark_paid')} disabled={Boolean(busy)}>
            {busy === 'mark_paid' ? <Spinner size={13} /> : <CheckCircle2 size={14} />}
            Mark Paid
          </button>
        )}
        {canManageCodPayment && paymentStatus === 'paid' && (
          <button type="button" className={'btn btn-outline ' + btnSize} onClick={() => setConfirmAction('mark_unpaid')} disabled={Boolean(busy)}>
            {busy === 'mark_unpaid' ? <Spinner size={13} /> : <RefreshCw size={14} />}
            Mark Unpaid
          </button>
        )}
        {canDeliver && (
          <button type="button" className={`btn btn-primary ${btnSize}`} onClick={() => setConfirmAction('delivered')} disabled={Boolean(busy)}>
            {busy === 'delivered' ? <Spinner size={13} /> : <PackageCheck size={14} />}
            Mark delivered
          </button>
        )}
        {isRefundFailed && (
          <button type="button" className={`btn btn-danger-outline ${btnSize}`} onClick={() => setConfirmAction('retry_refund')} disabled={Boolean(busy)}>
            {busy === 'retry_refund' ? <Spinner size={13} /> : <RefreshCw size={14} />}
            Retry refund
          </button>
        )}
        {isCancellationRequested && (
          <>
            <button type="button" className={`btn btn-danger-outline ${btnSize}`} onClick={() => setConfirmAction('approve_cancellation')} disabled={Boolean(busy)}>
              {busy === 'approve_cancellation' ? <Spinner size={13} /> : <CheckCircle2 size={14} />}
              Approve & refund
            </button>
            <button type="button" className={`btn btn-outline ${btnSize}`} onClick={() => setConfirmAction('reject_cancellation')} disabled={Boolean(busy)}>
              {busy === 'reject_cancellation' ? <Spinner size={13} /> : <Ban size={14} />}
              Reject request
            </button>
          </>
        )}
        {canCancel && (
          <button type="button" className={`btn btn-danger-outline ${btnSize}`} onClick={() => setConfirmAction('cancelled')} disabled={Boolean(busy)}>
            {busy === 'cancelled' ? <Spinner size={13} /> : <Ban size={14} />}
            Cancel order
          </button>
        )}
        {(isPending || status === 'confirmed' || status === 'delivered') && !isCancellationRequested && (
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
