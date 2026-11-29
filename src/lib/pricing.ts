/** Mahsulotning haqiqiy aksiya narxi: asl narxdan past bo'lsa shu narx, aks holda 0 (aksiya yo'q). */
export function promoPriceOf(product: { salePrice: number; promoPrice?: number }): number {
  return product.promoPrice && product.promoPrice > 0 && product.promoPrice < product.salePrice ? product.promoPrice : 0;
}
