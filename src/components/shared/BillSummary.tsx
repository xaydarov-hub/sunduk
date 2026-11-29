'use client';

import { Check, Tag } from 'lucide-react';
import { CombinedBill } from '@/lib/calculations';
import { formatCurrency, formatNumber } from '@/lib/utils';
import { formatMinutes } from '@/lib/duration';
import { useStore } from '@/lib/store';
import { useT } from '@/lib/hooks';

/** Kassir/admin uchun "Aksiya" tugmalari (ofitsiantga ko'rsatilmaydi). */
export interface PromoControls {
  onToggleRoom: (on: boolean) => void;
  onToggleLine: (productId: string, on: boolean) => void;
  onToggleAll: (on: boolean) => void;
  busy?: boolean;
}

/** Qator oldidagi "Aksiya" tugmasi: bosilsa aksiya narxida hisoblanadi, yana bosilsa bekor bo'ladi. */
export function PromoButton({ on, saving, onClick, disabled }: { on: boolean; saving: number; onClick: () => void; disabled?: boolean }) {
  const t = useT();
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={on ? t('Aksiya yoqilgan — bekor qilish uchun bosing', 'Акция включена — нажмите, чтобы отменить') : t('Aksiya narxida hisoblash', 'Посчитать по акции')}
      className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors disabled:opacity-50 ${on ? 'bg-green-500 text-black' : 'border border-gold-500/50 bg-gold-500/10 text-gold-400 hover:bg-gold-500/20'}`}
    >
      {on ? <Check className="h-3.5 w-3.5" /> : <Tag className="h-3.5 w-3.5" />}
      {on ? t('Aksiya', 'Акция') : `${t('Aksiya', 'Акция')} −${formatNumber(saving)}`}
    </button>
  );
}

/**
 * Xona hisobi: xona ijarasi, taomlar (ASL narxda), aksiya, chegirma, xizmat haqi, jami, to'langan va qoldiq.
 * promo berilsa — kassir qator oldidagi "Aksiya" tugmalari orqali aksiya narxini yoqadi.
 */
export function BillSummary({ bill, showLines = true, promo }: { bill: CombinedBill; showLines?: boolean; promo?: PromoControls }) {
  const t = useT();
  const language = useStore(state => state.language);
  const roomPromoAvailable = bill.promoHourlyPrice > 0 && bill.promoHourlyPrice < bill.hourlyPrice;
  const roomSaving = roomPromoAvailable && !bill.roomPromoDiscount ? Math.max(0, Math.round(bill.roomAmount - (bill.roomAmount * bill.promoHourlyPrice) / bill.hourlyPrice)) : bill.roomPromoDiscount;
  const roomOn = bill.roomPromoDiscount > 0;
  const promoLines = bill.lines.filter(line => !!line.promoUnitPrice);
  const anyPromo = roomPromoAvailable || promoLines.length > 0;
  const allOn = anyPromo && (!roomPromoAvailable || roomOn) && promoLines.every(line => line.promoApplied);

  return (
    <div className="space-y-2 text-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-medium">{t('Xona ijarasi', 'Аренда комнаты')}</div>
          <div className="text-xs text-zinc-500">
            {bill.openEnded
              ? `${formatMinutes(bill.chargedMinutes, language)} × ${formatNumber(bill.hourlyPrice)}/${t('soat', 'ч')}`
              : `${bill.bookedHours} ${t('soat', 'ч')} × ${formatNumber(bill.hourlyPrice)}`}
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <b>{formatCurrency(bill.openEnded ? bill.roomAmount : bill.bookedHours * bill.hourlyPrice)}</b>
          {promo && roomPromoAvailable && <PromoButton on={roomOn} saving={roomSaving} disabled={promo.busy} onClick={() => promo.onToggleRoom(!roomOn)} />}
        </div>
      </div>
      {roomOn && (
        <div className="-mt-1 flex justify-between text-xs text-green-400">
          <span>{t('Aksiya narxi', 'Акционная цена')}: {formatNumber(bill.promoHourlyPrice)}/{t('soat', 'ч')}</span>
          <span>−{formatNumber(bill.roomPromoDiscount)}</span>
        </div>
      )}
      {bill.overtimeHours > 0 && (
        <div className="flex items-start justify-between gap-3 text-red-300">
          <div>
            <div className="font-medium">{t('Qo‘shimcha vaqt', 'Доп. время')}</div>
            <div className="text-xs opacity-80">{bill.overtimeHours} {t('soat', 'ч')} × {formatNumber(bill.hourlyPrice)}</div>
          </div>
          <b>{formatCurrency(bill.overtimeHours * bill.hourlyPrice)}</b>
        </div>
      )}

      {showLines && bill.lines.length > 0 && (
        <div className="space-y-2 rounded-lg bg-black/20 p-3">
          {bill.lines.map(line => (
            <div key={line.key}>
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0 text-zinc-300">
                  {line.quantity} × {language === 'uz' ? line.name : line.nameRu}
                  {line.custom && <span className="ml-1.5 rounded bg-white/10 px-1.5 py-0.5 align-middle text-[10px] font-bold text-gold-400">=</span>}
                  <span className="ml-2 text-xs text-zinc-500">{formatNumber(line.unitPrice)}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  {promo && line.promoUnitPrice && (
                    <PromoButton on={line.promoApplied} saving={(line.unitPrice - line.promoUnitPrice) * line.quantity} disabled={promo.busy} onClick={() => promo.onToggleLine(line.productId, !line.promoApplied)} />
                  )}
                  <span>{formatNumber(line.total)}</span>
                </span>
              </div>
              {line.promoApplied && line.promoUnitPrice && (
                <div className="mt-0.5 flex justify-between pl-4 text-xs text-green-400">
                  <span>{t('Aksiya', 'Акция')}: {formatNumber(line.promoUnitPrice)} × {line.quantity}</span>
                  <span>−{formatNumber(line.promoDiscount)}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      {promo && anyPromo && (
        <button type="button" disabled={promo.busy} onClick={() => promo.onToggleAll(!allOn)} className="flex w-full items-center justify-center gap-2 rounded-lg border border-gold-500/40 py-2 text-xs font-bold text-gold-400 hover:bg-gold-500/10 disabled:opacity-50">
          <Tag className="h-3.5 w-3.5" />{allOn ? t('Hamma aksiyani bekor qilish', 'Отменить все акции') : t('Hammasiga aksiya qilib berish', 'Применить акцию ко всему')}
        </button>
      )}

      <div className="flex justify-between"><span className="text-zinc-400">{t('Taomlar va ichimliklar', 'Блюда и напитки')}</span><b>{formatCurrency(bill.barAmount)}</b></div>
      {bill.promoDiscount > 0 && <div className="flex justify-between text-green-400"><span>{t('Aksiya chegirmasi', 'Скидка по акции')}</span><b>-{formatCurrency(bill.promoDiscount)}</b></div>}
      {bill.discount > 0 && <div className="flex justify-between text-green-400"><span>{t('Chegirma', 'Скидка')}</span><b>-{formatCurrency(bill.discount)}</b></div>}
      {bill.service > 0 && <div className="flex justify-between"><span className="text-zinc-400">{t('Xizmat haqi', 'Обслуживание')} ({bill.serviceRate}%)</span><b>+{formatCurrency(bill.service)}</b></div>}
      <div className="flex items-center justify-between border-t border-white/10 pt-3 text-lg">
        <span className="font-semibold">{t('Jami', 'Итого')}</span>
        <b className="text-gold-400">{formatCurrency(bill.total)}</b>
      </div>
      {bill.totalPaid > 0 && (
        <>
          <div className="flex justify-between text-zinc-400"><span>{t('To‘langan', 'Оплачено')}</span><b>{formatCurrency(bill.totalPaid)}</b></div>
          <div className="flex justify-between"><span>{t('Qoldiq', 'Остаток')}</span><b className="text-gold-400">{formatCurrency(bill.remaining)}</b></div>
        </>
      )}
    </div>
  );
}
