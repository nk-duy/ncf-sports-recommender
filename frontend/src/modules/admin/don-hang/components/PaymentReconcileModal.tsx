'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  Check,
  CheckCircle2,
  Copy,
  FileCheck2,
  Landmark,
  RotateCcw,
  Truck,
  X,
} from 'lucide-react';
import type { OrderItem } from '../types';

export interface PaymentUpdateMeta {
  transaction_id?: string;
  payment_note?: string;
}

interface PaymentReconcileModalProps {
  order: OrderItem | null;
  onClose: () => void;
  formatPrice: (price: number) => string;
  formatDate: (dateStr?: string) => string;
  onConfirmPayment: (
    id: string,
    newPaymentStatus: string,
    meta?: PaymentUpdateMeta
  ) => Promise<void>;
}

function PaymentReconcileModalInner({
  order,
  onClose,
  formatPrice,
  formatDate,
  onConfirmPayment,
}: {
  order: OrderItem;
  onClose: () => void;
  formatPrice: (price: number) => string;
  formatDate: (dateStr?: string) => string;
  onConfirmPayment: (
    id: string,
    newPaymentStatus: string,
    meta?: PaymentUpdateMeta
  ) => Promise<void>;
}) {
  const shortCode = `ORD-${(order._id || '').slice(-6).toUpperCase()}`;
  const methodLower = (order.payment_method || '').toLowerCase();
  const isCod =
    !methodLower ||
    methodLower.includes('cod') ||
    methodLower.includes('tiền mặt') ||
    methodLower.includes('thu hộ');
  const isPaid = order.payment_status === 'paid';
  const expectedTransferRef = order.payment_reference || `KADY ${shortCode.replace('ORD-', '')}`;

  const [verifiedChecked, setVerifiedChecked] = useState(false);
  const [transactionId, setTransactionId] = useState(order.transaction_id || '');
  const [paymentNote, setPaymentNote] = useState(order.payment_note || '');
  const [submitting, setSubmitting] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);

  const handleCopyRef = () => {
    void navigator.clipboard.writeText(expectedTransferRef);
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 2000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifiedChecked || submitting) return;
    setSubmitting(true);
    try {
      if (isPaid) {
        await onConfirmPayment(order._id, 'unpaid', {
          payment_note: paymentNote.trim() || 'Admin hoàn tác trạng thái đối soát',
        });
      } else {
        await onConfirmPayment(order._id, 'paid', {
          transaction_id: transactionId.trim() || undefined,
          payment_note:
            paymentNote.trim() ||
            (isCod
              ? `Đã đối soát COD ${order.carrier ? `qua ${order.carrier}` : 'từ ĐVVC'}`
              : `Đã đối soát sao kê khớp nội dung ${expectedTransferRef}`),
        });
      }
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      <form
        onSubmit={handleSubmit}
        className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150"
      >
        {/* Header */}
        <div
          className={`px-5 py-4 flex items-center justify-between border-b ${
            isPaid ? 'bg-emerald-50/70 border-emerald-100' : 'bg-slate-50 border-slate-200/80'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                isPaid
                  ? 'bg-emerald-600 text-white'
                  : isCod
                    ? 'bg-indigo-600 text-white'
                    : 'bg-blue-600 text-white'
              }`}
            >
              {isPaid ? <FileCheck2 size={18} /> : isCod ? <Banknote size={18} /> : <Landmark size={18} />}
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                {isPaid
                  ? 'Chi tiết & Hoàn tác Đối soát Thanh toán'
                  : isCod
                    ? 'Đối soát Tiền Thu hộ (COD)'
                    : 'Đối soát Chuyển khoản Ngân hàng'}
              </h3>
              <p className="text-xs text-slate-500 font-mono">
                #{shortCode} • {order.customer_name} ({order.customer_phone})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-slate-200/70 flex items-center justify-center text-slate-500 cursor-pointer"
          >
            <X size={17} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 text-xs sm:text-sm">
          {/* Amount & Payment Method Box */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 flex items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-semibold text-slate-500 uppercase block">
                {isPaid ? 'Số tiền đã ghi nhận' : 'Số tiền cần đối soát'}
              </span>
              <span className="text-xl font-black text-blue-600 tabular-nums">
                {formatPrice(order.total_amount)}
              </span>
            </div>
            <div className="text-right">
              <span className="text-[11px] font-semibold text-slate-500 uppercase block">
                Hình thức
              </span>
              <span className="inline-block mt-0.5 px-2.5 py-0.5 rounded-md bg-white border border-slate-200 text-xs font-bold text-slate-800 uppercase">
                {order.payment_method || 'COD'}
              </span>
            </div>
          </div>

          {!isPaid ? (
            <>
              {/* Verification Guide Box */}
              {isCod ? (
                <div className="bg-indigo-50/70 border border-indigo-200/80 rounded-xl p-3.5 space-y-1.5 text-xs text-indigo-950">
                  <div className="font-bold flex items-center gap-1.5">
                    <Truck size={15} className="text-indigo-600" />
                    <span>Kiểm tra đối soát COD từ Đơn vị vận chuyển</span>
                  </div>
                  <p className="text-indigo-900/85 leading-relaxed">
                    Đơn COD do shipper thu tiền mặt khi giao hàng. Chỉ bấm xác nhận khi bạn đã kiểm tra{' '}
                    <strong>phiên đối soát tiền về từ {order.carrier || 'ĐVVC'}</strong>
                    {order.tracking_code ? (
                      <>
                        {' '}
                        (Mã vận đơn:{' '}
                        <span className="font-mono font-bold">#{order.tracking_code}</span>)
                      </>
                    ) : null}
                    .
                  </p>
                </div>
              ) : (
                <div className="bg-blue-50/70 border border-blue-200/80 rounded-xl p-3.5 space-y-2 text-xs text-blue-950">
                  <div className="font-bold flex items-center gap-1.5">
                    <Landmark size={15} className="text-blue-600" />
                    <span>Kiểm tra App Ngân hàng / Sao kê trước khi bấm Đã thu</span>
                  </div>
                  <p className="text-blue-900/85 leading-relaxed">
                    Mở ứng dụng ngân hàng nhận tiền của shop và đối chiếu đúng{' '}
                    <strong>Số tiền ({formatPrice(order.total_amount)})</strong> kèm{' '}
                    <strong>Nội dung chuyển khoản</strong> bên dưới:
                  </p>
                  <div className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-lg border border-blue-200">
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">
                        Nội dung CK cần khớp
                      </span>
                      <span className="font-mono font-black text-emerald-700 text-sm">
                        {expectedTransferRef}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyRef}
                      className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedRef ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                      <span>{copiedRef ? 'Đã chép' : 'Chép'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Optional Audit Reference Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isCod ? 'Mã phiên đối soát ĐVVC (nếu có)' : 'Mã giao dịch NH (FT / Ref)'}
                  </label>
                  <input
                    type="text"
                    value={transactionId}
                    onChange={(e) => setTransactionId(e.target.value)}
                    placeholder={isCod ? 'VD: COD-GHN-2026...' : 'VD: FT2633900123'}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Ghi chú kiểm chứng
                  </label>
                  <input
                    type="text"
                    value={paymentNote}
                    onChange={(e) => setPaymentNote(e.target.value)}
                    placeholder={isCod ? 'VD: Đã đối soát kỳ 05/12' : 'VD: Đã nhận trên app MB Bank'}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Mandatory Verification Checkbox */}
              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-emerald-200 bg-emerald-50/50 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={verifiedChecked}
                  onChange={(e) => setVerifiedChecked(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                />
                <span className="text-xs font-medium text-emerald-950 leading-relaxed">
                  {isCod
                    ? `Tôi xác nhận đơn vị vận chuyển đã đối soát và bàn giao đủ ${formatPrice(order.total_amount)} tiền thu hộ COD của đơn hàng #${shortCode}.`
                    : `Tôi đã kiểm tra sao kê / biến động số dư và xác nhận đã nhận đủ ${formatPrice(order.total_amount)} với nội dung chuyển khoản "${expectedTransferRef}".`}
                </span>
              </label>
            </>
          ) : (
            <>
              {/* Paid Audit Trail */}
              <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-3.5 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Trạng thái:</span>
                  <span className="font-bold text-emerald-700 inline-flex items-center gap-1">
                    <CheckCircle2 size={13} /> Đã đối soát &amp; thu tiền
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Thời gian ghi nhận:</span>
                  <span className="font-semibold text-slate-800">
                    {order.paid_at ? formatDate(order.paid_at) : 'Tự động theo đơn hoàn tất'}
                  </span>
                </div>
                {!isCod && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Nội dung CK:</span>
                    <span className="font-mono font-bold text-slate-800">{expectedTransferRef}</span>
                  </div>
                )}
                {order.transaction_id && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Mã GD / Đối soát:</span>
                    <span className="font-mono font-bold text-blue-700">{order.transaction_id}</span>
                  </div>
                )}
                {order.payment_note && (
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500 shrink-0">Ghi chú:</span>
                    <span className="font-medium text-slate-800 text-right">{order.payment_note}</span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Lý do hoàn tác (nếu cần đổi về Chưa thu)
                </label>
                <input
                  type="text"
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  placeholder="VD: Bấm nhầm đối soát / ĐVVC chưa chuyển khoản"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-amber-200 bg-amber-50/60 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={verifiedChecked}
                  onChange={(e) => setVerifiedChecked(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
                />
                <span className="text-xs font-medium text-amber-900 leading-relaxed flex items-start gap-1.5">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-600" />
                  Tôi chắc chắn muốn hoàn tác trạng thái thanh toán của đơn #{shortCode} về{' '}
                  <strong>Chưa thu tiền</strong>.
                </span>
              </label>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200/80 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
          >
            Đóng
          </button>
          <button
            type="submit"
            disabled={!verifiedChecked || submitting}
            className={`px-4 py-2 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
              isPaid
                ? 'bg-amber-600 hover:bg-amber-700'
                : 'bg-emerald-600 hover:bg-emerald-700 shadow-sm'
            }`}
          >
            {isPaid ? <RotateCcw size={14} /> : <CheckCircle2 size={14} />}
            <span>
              {submitting
                ? 'Đang lưu...'
                : isPaid
                  ? 'Hoàn tác về Chưa thu'
                  : 'Xác nhận Đã thu đủ tiền'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}

export default function PaymentReconcileModal({
  order,
  onClose,
  formatPrice,
  formatDate,
  onConfirmPayment,
}: PaymentReconcileModalProps) {
  if (!order) return null;
  return (
    <PaymentReconcileModalInner
      key={`${order._id}-${order.payment_status}`}
      order={order}
      onClose={onClose}
      formatPrice={formatPrice}
      formatDate={formatDate}
      onConfirmPayment={onConfirmPayment}
    />
  );
}
