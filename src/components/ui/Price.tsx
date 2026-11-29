'use client';

import { useStore } from '@/lib/store';
import { useT } from '@/lib/hooks';
import { formatNumber } from '@/lib/utils';
import { promoPriceOf } from '@/lib/pricing';

/** Mahsulot narxi: ASL narx katta; aksiya narxi (bo'lsa) pastida kichik yashil — kassir "Aksiya" ni bossa shu narxda hisoblanadi. */
export function ProductPrice({ product, className = '' }: { product: { salePrice: number; promoPrice?: number }; className?: string }) {
  const t = useT();
  const promo = promoPriceOf(product);
  return (
    <span className={`inline-flex flex-col leading-tight ${className}`}>
      <Price amount={product.salePrice} />
      {promo > 0 && <span className="text-xs font-normal text-green-400">{t('aksiya', 'акция')}: {formatNumber(promo)}</span>}
    </span>
  );
}

/** Narx: raqam katta, valyuta belgisi kichik — kartochkada bir qatorda qoladi. */
export function Price({ amount, className = '' }: { amount: number; className?: string }) {
  const symbol = useStore(state => state.settings.currencySymbol);
  return <span className={`whitespace-nowrap ${className}`}>{formatNumber(amount)} <span className="text-[0.62em] font-medium opacity-70">{symbol}</span></span>;
}
