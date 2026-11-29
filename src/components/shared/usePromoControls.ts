'use client';

import { useState } from 'react';
import { CombinedBill } from '@/lib/calculations';
import { useStore } from '@/lib/store';
import { useT } from '@/lib/hooks';
import type { PromoControls } from '@/components/shared/BillSummary';

/**
 * Kassir/admin uchun "Aksiya" tugmalari. Ofitsiantga (va sessiya yo'q bo'lsa) undefined qaytaradi — tugmalar ko'rinmaydi.
 */
export function usePromoControls(sessionId: string | undefined, bill: CombinedBill | null): PromoControls | undefined {
  const t = useT();
  const { setPromo, addToast, currentUser } = useStore();
  const [busy, setBusy] = useState(false);
  if (!sessionId || !currentUser || (currentUser.role !== 'bar' && currentUser.role !== 'admin')) return undefined;

  const run = async (params: { productIds?: string[]; room?: boolean; on: boolean }) => {
    if (busy) return;
    setBusy(true);
    const result = await setPromo({ sessionId, ...params });
    setBusy(false);
    if (!result.ok) addToast({ type: 'error', title: t('Aksiya o‘zgarmadi', 'Акция не изменена'), message: result.error });
  };

  return {
    busy,
    onToggleRoom: on => run({ room: on, on }),
    onToggleLine: (productId, on) => run({ productIds: [productId], on }),
    onToggleAll: on => {
      const roomAvailable = !!bill && bill.promoHourlyPrice > 0 && bill.promoHourlyPrice < bill.hourlyPrice;
      const productIds = Array.from(new Set((bill?.lines ?? []).filter(line => !!line.promoUnitPrice).map(line => line.productId)));
      return run({ room: roomAvailable ? on : undefined, productIds, on });
    },
  };
}
