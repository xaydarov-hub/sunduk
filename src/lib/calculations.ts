import { Order, Payment, RoomSession, Settings } from '@/types';
import { nowMs } from '@/lib/clock';

export type BillingSettings = Pick<Settings, 'overtimeBilling' | 'overtimeGraceMinutes'>
  & Partial<Pick<Settings, 'serviceRate' | 'serviceBase' | 'openStepMinutes' | 'openMinMinutes'>>;

export const DEFAULT_BILLING: BillingSettings = {
  overtimeBilling: true, overtimeGraceMinutes: 10, serviceRate: 0, serviceBase: 'all', openStepMinutes: 1, openMinMinutes: 0,
};

/**
 * Xizmat haqi (ofitsiant uslugasi): chegirmadan keyingi summadan foiz.
 * 'items' rejimida faqat taom/ichimlik ulushidan (chegirma xona va taomlarga mutanosib taqsimlanadi).
 */
export function calculateService(
  parts: { roomAmount: number; barAmount: number; discount: number },
  billing: BillingSettings,
): { rate: number; amount: number } {
  const rate = Math.max(0, Math.min(100, Number(billing.serviceRate) || 0));
  const subtotal = parts.roomAmount + parts.barAmount;
  if (rate <= 0 || subtotal <= 0) return { rate, amount: 0 };
  const afterDiscount = Math.max(0, subtotal - parts.discount);
  const base = billing.serviceBase === 'items' ? parts.barAmount * (afterDiscount / subtotal) : afterDiscount;
  return { rate, amount: Math.round((base * rate) / 100) };
}

export interface RoomCharge {
  elapsedSeconds: number;
  bookedHours: number;
  bookedSeconds: number;
  /** Manfiy bo'lsa — belgilangan vaqt tugagan. Ochiq vaqtli sessiyada cheksiz (Infinity). */
  remainingSeconds: number;
  overtimeSeconds: number;
  /** Bepul daqiqalardan keyin hisoblangan qo'shimcha soatlar. */
  overtimeHours: number;
  /** Hisoblangan soatlar (ochiq vaqtda kasr bo'lishi mumkin: 1.5 = 1 soat 30 daqiqa). */
  billedHours: number;
  hourlyPrice: number;
  /** Xona ijarasi ASL soatlik narxda (aksiyasiz). */
  roomAmount: number;
  /** Xona aksiyada bo'lsa: aksiya chegirmasi (asl − aksiya). Aks holda 0. */
  roomPromoDiscount: number;
  /** Aksiya soatlik narxi (xonada bo'lsa va narxdan past bo'lsa). */
  promoHourlyPrice: number;
  isOvertime: boolean;
  /** Ochiq vaqtli sessiya (vaqt o'tgan sari narx o'sadi). */
  openEnded: boolean;
  /** Ochiq vaqtda hisoblangan daqiqalar (qadam va minimalga yaxlitlangan). */
  chargedMinutes: number;
  /** 0..1 (vaqt o'tgan ulushi), oshib ketsa 1 dan katta bo'lmaydi. Ochiq vaqtda 0. */
  progress: number;
}

function toMs(value: number | string): number {
  return typeof value === 'number' ? value : new Date(value).getTime();
}

const STEPS = [1, 5, 10, 15, 30, 60];
export const normalizeStep = (value: unknown): number => {
  const n = Math.floor(Number(value));
  return STEPS.includes(n) ? n : 1;
};

/**
 * Xona narxi.
 *  • Soatlik (belgilangan) sessiya: (belgilangan soatlar + qo'shimcha soatlar) × soatlik narx.
 *    Qo'shimcha soat belgilangan vaqtdan keyin bepul daqiqalar tugagach, har boshlangan soat uchun hisoblanadi.
 *  • Ochiq vaqtli sessiya: o'tirilgan vaqt (qadamga yaxlitlab) × soatlik narx / 60 — vaqt o'tgan sari o'sib boradi.
 * Aksiya (roomPromo) yoqilgan bo'lsa chegirma sifatida alohida qaytariladi; roomAmount doim ASL narxda.
 */
export function calculateRoomCharge(
  session: Pick<RoomSession, 'startTime' | 'endTime' | 'bookedHours' | 'hourlyPriceSnapshot'> & Partial<Pick<RoomSession, 'openEnded' | 'promoHourlyPriceSnapshot' | 'roomPromo' | 'roomPromoHourly'>>,
  billing: BillingSettings = DEFAULT_BILLING,
  at: number | string = nowMs(),
): RoomCharge {
  const startMs = new Date(session.startTime).getTime();
  const endMs = session.endTime ? new Date(session.endTime).getTime() : toMs(at);
  const elapsedSeconds = Math.max(0, Math.floor((endMs - startMs) / 1000));
  const rate = session.hourlyPriceSnapshot;
  // Kassir qo'lda kiritgan aksiya narxi (roomPromoHourly) xonadagi belgilangan aksiya narxidan ustun
  const promoCandidate = session.roomPromoHourly && session.roomPromoHourly > 0 ? session.roomPromoHourly : session.promoHourlyPriceSnapshot;
  const promoRate = promoCandidate && promoCandidate > 0 && promoCandidate < rate ? promoCandidate : 0;
  const promoOn = !!session.roomPromo && promoRate > 0;

  if (session.openEnded) {
    const step = normalizeStep(billing.openStepMinutes);
    const minMinutes = Math.max(0, Math.floor(Number(billing.openMinMinutes) || 0));
    const chargedMinutes = Math.max(minMinutes, Math.ceil(elapsedSeconds / 60 / step - 1e-9) * step);
    const roomAmount = Math.round((chargedMinutes * rate) / 60);
    const promoAmount = promoOn ? Math.round((chargedMinutes * promoRate) / 60) : roomAmount;
    return {
      elapsedSeconds, bookedHours: 0, bookedSeconds: 0, remainingSeconds: Number.POSITIVE_INFINITY, overtimeSeconds: 0, overtimeHours: 0,
      billedHours: chargedMinutes / 60, hourlyPrice: rate, roomAmount, roomPromoDiscount: Math.max(0, roomAmount - promoAmount), promoHourlyPrice: promoRate,
      isOvertime: false, openEnded: true, chargedMinutes, progress: 0,
    };
  }

  const bookedHours = Math.max(1, Math.floor(session.bookedHours || 1));
  const bookedSeconds = bookedHours * 3600;
  const remainingSeconds = bookedSeconds - elapsedSeconds;
  const overtimeSeconds = Math.max(0, -remainingSeconds);
  const chargeable = Math.max(0, overtimeSeconds - Math.max(0, billing.overtimeGraceMinutes) * 60);
  const overtimeHours = billing.overtimeBilling ? Math.ceil(chargeable / 3600) : 0;
  const billedHours = bookedHours + overtimeHours;
  const roomAmount = billedHours * rate;
  return {
    elapsedSeconds, bookedHours, bookedSeconds, remainingSeconds, overtimeSeconds, overtimeHours, billedHours, hourlyPrice: rate,
    roomAmount, roomPromoDiscount: promoOn ? billedHours * (rate - promoRate) : 0, promoHourlyPrice: promoRate,
    isOvertime: remainingSeconds < 0, openEnded: false, chargedMinutes: billedHours * 60, progress: Math.min(1, elapsedSeconds / bookedSeconds),
  };
}

export interface BillLine {
  key: string;
  productId: string;
  name: string;
  nameRu: string;
  quantity: number;
  /** Chekda ko'rsatiladigan ASL birlik narxi. */
  unitPrice: number;
  /** ASL narxdagi qator summasi (unitPrice × quantity). */
  total: number;
  /** Mavjud aksiya narxi (kassir yoqsa qo'llanadi). */
  promoUnitPrice?: number;
  /** Kassir shu qator uchun "Aksiya" ni yoqqan. */
  promoApplied: boolean;
  /** Aksiya chegirmasi (promoApplied bo'lsa): (asl − aksiya) × soni. */
  promoDiscount: number;
  custom?: boolean;
}

export function lineSavings(line: Pick<BillLine, 'promoDiscount'>): number {
  return line.promoDiscount;
}

export function totalSavings(lines: Array<Pick<BillLine, 'promoDiscount'>>): number {
  return lines.reduce((sum, line) => sum + line.promoDiscount, 0);
}

/**
 * Sessiyadagi bekor qilinmagan buyurtmalar pozitsiyalari (bir xil mahsulot va narx yig'iladi).
 * Narx — buyurtma paytidagi ASL narx. Aksiya faqat kassir shu mahsulot uchun "Aksiya" ni bossa (promoProductIds)
 * qo'llanadi. Aksiya narxi: kassir qo'lda kiritgan (promoPrices) yoki pozitsiyadagi (promoUnitPrice).
 */
export function sessionBillLines(sessionId: string, orders: Order[], promoProductIds: string[] = [], promoPrices: Record<string, number> = {}): BillLine[] {
  const map = new Map<string, BillLine>();
  for (const order of orders) {
    if (order.sessionId !== sessionId || order.status === 'cancelled' || order.cancelledAt) continue;
    for (const item of order.items) {
      if (item.voided) continue;
      // Kassir qo'lda kiritgan aksiya narxi (promoPrices) mahsulotdagi belgilangan aksiya narxidan ustun
      const manual = promoPrices[item.productId];
      const candidate = manual && manual > 0 ? manual : item.promoUnitPrice;
      const promoPrice = candidate && candidate > 0 && candidate < item.unitPrice ? candidate : undefined;
      const applied = !!promoPrice && promoProductIds.includes(item.productId);
      const key = `${item.productId}@${item.unitPrice}@${promoPrice ?? 0}`;
      const discount = applied && promoPrice ? (item.unitPrice - promoPrice) * item.quantity : 0;
      const existing = map.get(key);
      if (existing) {
        existing.quantity += item.quantity;
        existing.total += item.totalPrice;
        existing.promoDiscount += discount;
      } else {
        map.set(key, {
          key, productId: item.productId, name: item.productName, nameRu: item.productNameRu, quantity: item.quantity,
          unitPrice: item.unitPrice, total: item.totalPrice, promoApplied: applied, promoDiscount: discount,
          ...(promoPrice ? { promoUnitPrice: promoPrice } : {}),
          ...(item.custom ? { custom: true } : {}),
        });
      }
    }
  }
  return Array.from(map.values());
}

export interface CombinedBill extends RoomCharge {
  lines: BillLine[];
  /** Taom va ichimliklar — buyurtma paytidagi ASL narxda. */
  barAmount: number;
  /** Xona (asl) + taomlar (asl). */
  subtotal: number;
  /** Qo'lda berilgan chegirma. */
  discount: number;
  /** Aksiya chegirmasi (xona + taomlar). */
  promoDiscount: number;
  itemsPromoDiscount: number;
  /** Xizmat haqi (ofitsiant uslugasi) summasi va foizi. */
  service: number;
  serviceRate: number;
  total: number;
  totalPaid: number;
  remaining: number;
}

export interface BillOptions {
  /** Sessiyadagi saqlangan chegirma o'rniga ko'rib chiqish uchun vaqtincha qiymat. */
  discount?: number;
  at?: number | string;
}

/**
 * Xona + bar hisobi. To'langan sessiya uchun saqlangan yakuniy (muzlatilgan) hisob ishlatiladi.
 * JAMI = (xona + taomlar, asl narxda) − aksiya − chegirma + xizmat haqi.
 */
export function calculateCombinedBill(
  session: RoomSession,
  orders: Order[],
  payments: Payment[],
  billing: BillingSettings = DEFAULT_BILLING,
  options: BillOptions = {},
): CombinedBill {
  const charge = calculateRoomCharge(session, billing, options.at ?? nowMs());
  const lines = sessionBillLines(session.id, orders, session.promoProductIds ?? [], session.promoPrices ?? {});
  // Jami to'lov va taomlar summasi sessiya hujjatida tranzaksiya bilan yuritiladi (eng ishonchli manba)
  const totalPaid = session.paidTotal ?? payments
    .filter(payment => payment.sessionId === session.id && payment.status !== 'cancelled')
    .reduce((sum, payment) => sum + payment.amount, 0);

  if (session.finalBill) {
    const snap = session.finalBill;
    const roomPromo = snap.roomPromo ?? 0;
    const itemsPromo = snap.itemsPromo ?? 0;
    return {
      ...charge,
      billedHours: snap.billedHours,
      overtimeHours: snap.overtimeHours,
      roomAmount: snap.roomAmount,
      roomPromoDiscount: roomPromo,
      openEnded: !!snap.openEnded,
      chargedMinutes: snap.chargedMinutes ?? Math.round(snap.billedHours * 60),
      lines,
      barAmount: snap.barAmount,
      subtotal: snap.roomAmount + snap.barAmount,
      discount: snap.discount,
      promoDiscount: snap.promo ?? roomPromo + itemsPromo,
      itemsPromoDiscount: itemsPromo,
      service: snap.service ?? 0,
      serviceRate: snap.serviceRate ?? 0,
      total: snap.total,
      totalPaid,
      remaining: Math.max(0, snap.total - totalPaid),
    };
  }

  const barAmount = session.itemsTotal ?? lines.reduce((sum, line) => sum + line.total, 0);
  const subtotal = charge.roomAmount + barAmount;
  const itemsPromoDiscount = lines.reduce((sum, line) => sum + (line.promoApplied ? line.promoDiscount : 0), 0);
  const promoDiscount = Math.min(subtotal, charge.roomPromoDiscount + itemsPromoDiscount);
  const discount = Math.min(subtotal - promoDiscount, Math.max(0, Math.round(options.discount ?? session.discount ?? 0)));
  const { rate: serviceRate, amount: service } = calculateService(
    { roomAmount: Math.max(0, charge.roomAmount - charge.roomPromoDiscount), barAmount: Math.max(0, barAmount - itemsPromoDiscount), discount },
    billing,
  );
  const total = subtotal - promoDiscount - discount + service;
  return { ...charge, lines, barAmount, subtotal, discount, promoDiscount, itemsPromoDiscount, service, serviceRate, total, totalPaid, remaining: Math.max(0, total - totalPaid) };
}

/** To'langan/yopilgan hisobdagi yoki to'langan savdodagi buyurtmani o'zgartirib (bekor qilib) bo'lmaydi. */
export function isOrderLocked(order: Order, sessions: RoomSession[], payments: Payment[]): boolean {
  if (order.status === 'cancelled') return true;
  if (order.sessionId) {
    const session = sessions.find(s => s.id === order.sessionId);
    return !!session && session.status !== 'active';
  }
  return payments.some(p => p.orderId === order.id && p.status !== 'cancelled');
}

export function snapshotBill(bill: CombinedBill): NonNullable<RoomSession['finalBill']> {
  return {
    billedHours: bill.billedHours,
    overtimeHours: bill.overtimeHours,
    roomAmount: bill.roomAmount,
    barAmount: bill.barAmount,
    discount: bill.discount,
    promo: bill.promoDiscount,
    roomPromo: bill.roomPromoDiscount,
    itemsPromo: bill.itemsPromoDiscount,
    openEnded: bill.openEnded,
    chargedMinutes: bill.chargedMinutes,
    service: bill.service,
    serviceRate: bill.serviceRate,
    total: bill.total,
  };
}
