'use client';

import { useEffect, useState } from 'react';
import { Tag } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { MoneyInput } from '@/components/ui/MoneyInput';
import { useT } from '@/lib/hooks';
import { formatCurrency, formatNumber } from '@/lib/utils';

interface PromoPriceDialogProps {
  open: boolean;
  onClose: () => void;
  /** Masalan: "Fanta" yoki "Xona ijarasi". */
  title: string;
  /** ASL narx (1 dona yoki 1 soat uchun). */
  regularPrice: number;
  /** Mahsulot yoki soat: "dona" / "soat" (matnlar uchun). */
  per: 'item' | 'hour';
  /** Soni yoki soatlar — tejalgan summani ko'rsatish uchun. */
  quantity: number;
  initial?: number;
  onSubmit: (price: number) => void | Promise<void>;
}

/**
 * Aksiya narxini to'lov paytida qo'lda kiritish: mahsulot yoki xona uchun aksiya narxi oldindan belgilanmagan bo'lsa
 * (yoki kassir uni o'zgartirmoqchi bo'lsa). Chekda "narx edi → sizga shu narx qilib berildi" deb chiqadi.
 */
export function PromoPriceDialog({ open, onClose, title, regularPrice, per, quantity, initial = 0, onSubmit }: PromoPriceDialogProps) {
  const t = useT();
  const [price, setPrice] = useState(initial);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (open) { setPrice(initial); setBusy(false); } }, [open, initial]);

  const valid = price > 0 && price < regularPrice;
  const saving = valid ? (regularPrice - price) * quantity : 0;
  const unit = per === 'hour' ? t('soat', 'час') : t('dona', 'шт.');
  const chips = [5, 10, 15, 20, 30].map(percent => ({ percent, value: Math.max(1, Math.round((regularPrice * (1 - percent / 100)) / 500) * 500) })).filter(c => c.value < regularPrice);

  const submit = async () => {
    if (!valid || busy) return;
    setBusy(true);
    try { await onSubmit(price); onClose(); } finally { setBusy(false); }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title={<span className="flex items-center gap-2"><Tag className="h-5 w-5 text-gold-400" />{t('Aksiya', 'Акция')}: {title}</span>}
      footer={
        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={onClose} className="btn-secondary min-h-12">{t('Bekor qilish', 'Отмена')}</button>
          <button type="button" onClick={submit} disabled={!valid || busy} className="btn-gold min-h-12">{t('AKSIYA QILIB BERISH', 'ДАТЬ ПО АКЦИИ')}</button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="rounded-xl bg-black/30 p-3 text-sm">
          <div className="text-zinc-400">{t('Asl narx', 'Обычная цена')}: <b className="text-white">{formatCurrency(regularPrice)}</b> / {unit}</div>
        </div>
        <label className="block text-sm text-zinc-400">
          {t('Aksiya narxi (1', 'Акционная цена (за 1')} {unit})
          <MoneyInput className="mt-1 !text-xl" value={price} onChange={setPrice} placeholder="0" autoFocus onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void submit(); } }} />
        </label>
        {chips.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {chips.map(chip => (
              <button key={chip.percent} type="button" onClick={() => setPrice(chip.value)} className={`rounded-lg px-3 py-2 text-xs font-bold ${price === chip.value ? 'bg-gold-500 text-black' : 'bg-white/5 text-zinc-300 hover:bg-white/10'}`}>−{chip.percent}% · {formatNumber(chip.value)}</button>
            ))}
          </div>
        )}
        {price > 0 && !valid && <p className="text-sm text-red-400">{t('Aksiya narxi asl narxdan kichik bo‘lishi kerak', 'Акционная цена должна быть ниже обычной')}</p>}
        {valid && (
          <p className="rounded-xl bg-green-500/10 p-3 text-sm text-green-300">
            {t('Chekda shunday chiqadi', 'В чеке будет так')}: <b>{formatNumber(regularPrice)} {t('edi', 'было')} → {formatNumber(price)} {t('qilib berildi', 'стало')}</b>. {t('Tejaladi', 'Экономия')}: <b>{formatCurrency(saving)}</b>
          </p>
        )}
      </div>
    </Modal>
  );
}
