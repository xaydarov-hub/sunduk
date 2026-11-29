'use client';

import { useEffect, useState } from 'react';
import { Clock, Hourglass, Minus, Plus } from 'lucide-react';
import { useStore } from '@/lib/store';
import { formatCurrency } from '@/lib/utils';
import { useT } from '@/lib/hooks';
import { Modal } from '@/components/ui/Modal';
import { Room } from '@/types';

/**
 * Xonani ochish: ikki oddiy tanlov.
 *  1) Ochiq vaqt — xona yoqiladi, vaqt yuradi, narx o'tirgan vaqtga qarab yozilib boradi (standart).
 *  2) Aniq soatga — masalan 2 soat.
 */
export function OpenRoomDialog({ room, onClose, onOpened }: { room: Room | null; onClose: () => void; onOpened: (room: Room) => void }) {
  const t = useT();
  const { settings, openRoom, addToast } = useStore();
  const options = settings.durationOptions.length ? settings.durationOptions : [1, 2, 3];
  const [mode, setMode] = useState<'open' | 'hours'>('open');
  const [hours, setHours] = useState(options[0]);
  const [customer, setCustomer] = useState('');
  const [busy, setBusy] = useState(false);

  // Har safar yangi xona tanlanganda boshlang'ich qiymatlarga qaytamiz
  useEffect(() => {
    if (room) { setMode('open'); setHours(options[0]); setCustomer(''); setBusy(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.id]);

  if (!room) return <Modal open={false} onClose={onClose}>{null}</Modal>;

  const start = async () => {
    if (busy) return;
    setBusy(true);
    const result = await openRoom({ roomId: room.id, hours: mode === 'open' ? 0 : hours, customerName: customer });
    setBusy(false);
    if (!result.ok) { addToast({ type: 'error', title: t('Xona ochilmadi', 'Комната не открыта'), message: result.error }); return; }
    addToast({ type: 'success', title: `${room.number} ${t('ochildi — vaqt yoqildi', 'открыта — время пошло')}`, message: mode === 'open' ? t('Narx o‘tirgan vaqtga qarab yozilib boradi', 'Цена считается по времени') : `${hours} ${t('soat', 'ч')} · ${formatCurrency(hours * room.hourlyPrice)}` });
    onClose();
    onOpened(room);
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={<span>{room.number} <span className="text-sm font-normal text-zinc-500">— {room.name}</span></span>}
      footer={<button type="button" onClick={start} disabled={busy} className="btn-gold min-h-14 w-full text-lg">{busy ? t('Ochilmoqda…', 'Открывается…') : mode === 'open' ? t('XONANI YOQISH', 'ВКЛЮЧИТЬ КОМНАТУ') : `${t('BOSHLASH', 'НАЧАТЬ')} · ${formatCurrency(hours * room.hourlyPrice)}`}</button>}
    >
      <div className="space-y-4">
        <div className="text-sm text-zinc-400">{t('Narxi', 'Цена')}: <b className="text-gold-400">{formatCurrency(room.hourlyPrice)}</b> / {t('soat', 'час')}</div>

        <button
          type="button"
          onClick={() => setMode('open')}
          className={`flex w-full items-start gap-3 rounded-2xl border-2 p-4 text-left transition-all ${mode === 'open' ? 'border-gold-500 bg-gold-500/10' : 'border-white/10 bg-white/5 hover:border-gold-500/40'}`}
        >
          <Clock className={`mt-0.5 h-6 w-6 shrink-0 ${mode === 'open' ? 'text-gold-400' : 'text-zinc-400'}`} />
          <span>
            <span className="block text-lg font-bold">{t('Ochiq vaqt', 'Открытое время')} <span className="ml-1 rounded-full bg-green-500/20 px-2 py-0.5 align-middle text-[11px] font-semibold text-green-400">{t('tavsiya', 'рекомендуем')}</span></span>
            <span className="mt-0.5 block text-sm text-zinc-400">{t('Xona yoqiladi, vaqt yuradi. Narx o‘tirgan vaqtga qarab o‘zi yozilib boradi — chiqayotganda hisob tayyor.', 'Комната включается, время идёт. Цена растёт по времени сама — при выходе счёт готов.')}</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMode('hours')}
          className={`flex w-full items-start gap-3 rounded-2xl border-2 p-4 text-left transition-all ${mode === 'hours' ? 'border-gold-500 bg-gold-500/10' : 'border-white/10 bg-white/5 hover:border-gold-500/40'}`}
        >
          <Hourglass className={`mt-0.5 h-6 w-6 shrink-0 ${mode === 'hours' ? 'text-gold-400' : 'text-zinc-400'}`} />
          <span>
            <span className="block text-lg font-bold">{t('Aniq soatga', 'На определённое время')}</span>
            <span className="mt-0.5 block text-sm text-zinc-400">{t('Masalan 2 soatga. Vaqt tugasa, oshgan soat alohida hisoblanadi.', 'Например на 2 часа. После окончания лишнее время считается отдельно.')}</span>
          </span>
        </button>

        {mode === 'hours' && (
          <div className="rounded-xl bg-black/30 p-4">
            <div className="grid grid-cols-3 gap-2">
              {options.map(option => (
                <button key={option} type="button" onClick={() => setHours(option)} className={`min-h-14 rounded-xl border-2 text-lg font-bold transition-all ${hours === option ? 'border-gold-500 bg-gold-500 text-black' : 'border-white/10 bg-white/5 hover:border-gold-500/40'}`}>
                  {option} <span className="text-sm font-medium">{t('soat', 'ч')}</span>
                </button>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-center gap-4">
              <button type="button" aria-label="-" disabled={hours <= 1} onClick={() => setHours(h => Math.max(1, h - 1))} className="btn-secondary h-12 w-12 p-0"><Minus className="mx-auto h-5 w-5" /></button>
              <div className="min-w-24 text-center text-3xl font-bold tabular-nums">{hours} <span className="text-base text-zinc-500">{t('soat', 'ч')}</span></div>
              <button type="button" aria-label="+" disabled={hours >= 24} onClick={() => setHours(h => Math.min(24, h + 1))} className="btn-secondary h-12 w-12 p-0"><Plus className="mx-auto h-5 w-5" /></button>
            </div>
          </div>
        )}

        <label className="block text-sm text-zinc-400">
          {t('Mijoz ismi (ixtiyoriy)', 'Имя гостя (необязательно)')}
          <input value={customer} onChange={event => setCustomer(event.target.value)} className="input-dark mt-1" placeholder={t('Masalan: Aziz', 'Например: Азиз')} />
        </label>
      </div>
    </Modal>
  );
}
