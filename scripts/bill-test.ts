/* Hisob-kitob yadrosini tekshiradi: ochiq vaqt, xona va mahsulot aksiyasi, xizmat haqi, muzlatilgan hisob, menyudan tashqari pozitsiya.
 *   npx tsx scripts/bill-test.ts      (emulator kerak emas)
 */
import { calculateCombinedBill, calculateRoomCharge, calculateService, sessionBillLines, snapshotBill } from '../src/lib/calculations';
import { cleanCustomItem } from '../src/lib/customItem';
import type { Order, RoomSession } from '../src/types';

let passed = 0; let failed = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) { passed += 1; console.log(`  ✓ ${name}`); } else { failed += 1; console.log(`  ✗ ${name}`, extra ?? ''); } };
const eq = (name: string, actual: unknown, expected: unknown) => check(`${name} (${JSON.stringify(actual)})`, JSON.stringify(actual) === JSON.stringify(expected), `kutilgan: ${JSON.stringify(expected)}`);

const START = new Date('2026-01-01T10:00:00Z').getTime();
const MIN = 60 * 1000;
const session = (over: Partial<RoomSession> = {}): RoomSession => ({
  id: 'S1', roomId: 'r1', roomNumber: 'VIP 01', roomName: 'Room', waiterId: 'w', waiterName: 'W', billType: 'combined',
  startTime: new Date(START).toISOString(), hourlyPriceSnapshot: 100000, bookedHours: 2, itemsTotal: 100000, paidTotal: 0, status: 'active', ...over,
});
const open = (over: Partial<RoomSession> = {}) => session({ openEnded: true, bookedHours: 0, hourlyPriceSnapshot: 150000, itemsTotal: 0, ...over });
const billing = (over: Record<string, unknown> = {}) => ({ overtimeBilling: true, overtimeGraceMinutes: 10, serviceRate: 0, serviceBase: 'all' as const, openStepMinutes: 1, openMinMinutes: 0, ...over });
const at = (minutes: number, seconds = 0) => START + minutes * MIN + seconds * 1000;

console.log('\n[ochiq vaqt: o‘tirilgan vaqtga qarab o‘sib boradi]');
let c = calculateRoomCharge(open(), billing(), at(0));
eq('ochilgan zahoti: 0 daqiqa, 0 so‘m, vaqt cheksiz', [c.chargedMinutes, c.roomAmount, c.openEnded, c.isOvertime, Number.isFinite(c.remainingSeconds)], [0, 0, true, false, false]);
c = calculateRoomCharge(open(), billing(), at(0, 1));
eq('1 soniyadan keyin: 1 daqiqa = 2 500', [c.chargedMinutes, c.roomAmount], [1, 2500]);
c = calculateRoomCharge(open(), billing(), at(59, 59));
eq('59:59 → 60 daqiqa = 150 000', [c.chargedMinutes, c.roomAmount, c.billedHours], [60, 150000, 1]);
c = calculateRoomCharge(open(), billing(), at(61));
eq('61 daqiqa (qadam 1) = 152 500', [c.chargedMinutes, c.roomAmount], [61, 152500]);
c = calculateRoomCharge(open(), billing({ openStepMinutes: 15 }), at(61));
eq('61 daqiqa, qadam 15 → 75 daqiqa = 187 500', [c.chargedMinutes, c.roomAmount], [75, 187500]);
c = calculateRoomCharge(open(), billing({ openStepMinutes: 30 }), at(61));
eq('61 daqiqa, qadam 30 → 90 daqiqa = 225 000', [c.chargedMinutes, c.roomAmount], [90, 225000]);
c = calculateRoomCharge(open(), billing({ openStepMinutes: 60 }), at(61));
eq('61 daqiqa, qadam 60 → 120 daqiqa = 300 000', [c.chargedMinutes, c.roomAmount], [120, 300000]);
c = calculateRoomCharge(open(), billing({ openStepMinutes: 15 }), at(60));
eq('aynan 60 daqiqa, qadam 15 → 60 daqiqa (ortiqcha qadam yo‘q)', c.chargedMinutes, 60);
c = calculateRoomCharge(open(), billing({ openMinMinutes: 60 }), at(10));
eq('minimal 60 daqiqa: 10 daqiqada ham 150 000', [c.chargedMinutes, c.roomAmount], [60, 150000]);
c = calculateRoomCharge(open(), billing({ openMinMinutes: 60 }), at(0));
eq('minimal 60: ochilgan zahoti ham 150 000', c.roomAmount, 150000);
c = calculateRoomCharge(open(), billing({ openStepMinutes: 7 }), at(10));
eq('noto‘g‘ri qadam (7) → 1 daqiqa qadamga qaytadi', c.chargedMinutes, 10);
c = calculateRoomCharge(open({ hourlyPriceSnapshot: 100000 }), billing(), at(100));
eq('100 daqiqa × 100 000/soat = 166 667 (yaxlitlangan)', c.roomAmount, 166667);
c = calculateRoomCharge(open({ endTime: new Date(at(90)).toISOString() }), billing(), at(500));
eq('yopilgan sessiya: tugash vaqtidan keyin o‘smaydi (90 daqiqa = 225 000)', [c.chargedMinutes, c.roomAmount], [90, 225000]);
eq('ochiq vaqtda qo‘shimcha soat va bepul daqiqa hisoblanmaydi', [c.overtimeHours, c.overtimeSeconds, c.bookedHours], [0, 0, 0]);

console.log('\n[soatlik (belgilangan) sessiya — avvalgidek]');
c = calculateRoomCharge(session(), billing(), at(30));
eq('2 soat × 100 000 = 200 000, tugamagan', [c.billedHours, c.roomAmount, c.isOvertime, c.openEnded], [2, 200000, false, false]);
c = calculateRoomCharge(session(), billing(), at(120 + 5));
eq('vaqt tugadi, bepul 10 daqiqa ichida — qo‘shimcha yo‘q', [c.isOvertime, c.overtimeHours, c.roomAmount], [true, 0, 200000]);
c = calculateRoomCharge(session(), billing(), at(120 + 11));
eq('10 daqiqadan keyin +1 soat = 300 000', [c.overtimeHours, c.roomAmount], [1, 300000]);

console.log('\n[xona aksiyasi (kassir "Aksiya" bossa)]');
c = calculateRoomCharge(open({ promoHourlyPriceSnapshot: 120000 }), billing(), at(90));
eq('aksiya yoqilmagan — chegirma yo‘q', [c.roomAmount, c.roomPromoDiscount, c.promoHourlyPrice], [225000, 0, 120000]);
c = calculateRoomCharge(open({ promoHourlyPriceSnapshot: 120000, roomPromo: true }), billing(), at(90));
eq('aksiya yoqildi: asl 225 000, aksiyada 180 000 → chegirma 45 000', [c.roomAmount, c.roomPromoDiscount], [225000, 45000]);
c = calculateRoomCharge(session({ hourlyPriceSnapshot: 100000, promoHourlyPriceSnapshot: 80000, roomPromo: true }), billing(), at(30));
eq('soatlik sessiya: 2 soat × (100 000 − 80 000) = 40 000', [c.roomAmount, c.roomPromoDiscount], [200000, 40000]);
c = calculateRoomCharge(session({ hourlyPriceSnapshot: 100000, promoHourlyPriceSnapshot: 80000, roomPromo: true }), billing(), at(120 + 11));
eq('qo‘shimcha soat ham aksiya narxida: 3 × 20 000 = 60 000', c.roomPromoDiscount, 60000);
c = calculateRoomCharge(session({ promoHourlyPriceSnapshot: 100000, roomPromo: true }), billing(), at(30));
eq('aksiya narxi asl narxdan past bo‘lmasa — e’tiborsiz', c.roomPromoDiscount, 0);
c = calculateRoomCharge(session({ promoHourlyPriceSnapshot: 0, roomPromo: true }), billing(), at(30));
eq('aksiya narxi yo‘q — e’tiborsiz', c.roomPromoDiscount, 0);

console.log('\n[mahsulot aksiyasi (qator oldidagi "Aksiya")]');
const order = (items: Order['items'], over: Partial<Order> = {}): Order => ({
  id: `o${Math.random()}`, orderNumber: 'ORD-1', source: 'room', sessionId: 'S1', items, totalAmount: items.reduce((s, i) => s + i.totalPrice, 0), status: 'served',
  createdAt: '', updatedAt: '', inventoryDeducted: true, ...over,
});
const item = (id: string, productId: string, qty: number, unit: number, extra: Partial<Order['items'][number]> = {}) => ({ id, productId, productName: productId, productNameRu: productId, quantity: qty, unitPrice: unit, totalPrice: qty * unit, ...extra });
const orders = [
  order([item('1', 'fanta', 2, 25000, { promoUnitPrice: 20000 }), item('2', 'cola', 1, 10000)]),
  order([item('3', 'fanta', 1, 25000, { promoUnitPrice: 20000 })]),
];
// itemsTotal = 3×25 000 + 10 000 = 85 000
let b = calculateCombinedBill(session({ itemsTotal: 85000 }), orders, [], billing(), { at: at(30) });
eq('aksiyasiz: xona 200 000 + taom 85 000 = 285 000, aksiya 0', [b.subtotal, b.promoDiscount, b.total], [285000, 0, 285000]);
eq('chekda asl narx: Fanta 3 × 25 000 = 75 000 (yig‘ildi)', b.lines.filter(l => l.productId === 'fanta').map(l => [l.quantity, l.unitPrice, l.total, l.promoApplied]), [[3, 25000, 75000, false]]);
b = calculateCombinedBill(session({ itemsTotal: 85000, promoProductIds: ['fanta'] }), orders, [], billing(), { at: at(30) });
eq('Fantaga aksiya: 3 × (25 000 − 20 000) = 15 000 chegirma', [b.itemsPromoDiscount, b.promoDiscount, b.total], [15000, 15000, 270000]);
eq('qator: aksiya yoqilgan, asl narx saqlangan, aksiya narxi 20 000', b.lines.filter(l => l.productId === 'fanta').map(l => [l.unitPrice, l.promoUnitPrice, l.promoApplied, l.promoDiscount]), [[25000, 20000, true, 15000]]);
eq('Kola (aksiya narxi yo‘q) tugma bosilsa ham o‘zgarmaydi', calculateCombinedBill(session({ itemsTotal: 85000, promoProductIds: ['cola'] }), orders, [], billing(), { at: at(30) }).promoDiscount, 0);
b = calculateCombinedBill(session({ itemsTotal: 85000, promoProductIds: ['fanta'], promoHourlyPriceSnapshot: 80000, roomPromo: true }), orders, [], billing(), { at: at(30) });
eq('xona + Fanta aksiyasi: 40 000 + 15 000 = 55 000 → jami 230 000', [b.roomPromoDiscount, b.itemsPromoDiscount, b.promoDiscount, b.total], [40000, 15000, 55000, 230000]);
b = calculateCombinedBill(session({ itemsTotal: 85000, promoProductIds: ['fanta'], promoHourlyPriceSnapshot: 80000, roomPromo: true }), orders, [], billing(), { at: at(30), discount: 10000 });
eq('qo‘shimcha chegirma 10 000 → jami 220 000', [b.discount, b.total], [10000, 220000]);
b = calculateCombinedBill(session({ itemsTotal: 85000, promoProductIds: ['fanta'], promoHourlyPriceSnapshot: 80000, roomPromo: true }), orders, [], billing({ serviceRate: 10 }), { at: at(30), discount: 10000 });
eq('xizmat haqi 10% (aksiya va chegirmadan keyin 220 000 dan) = 22 000 → jami 242 000', [b.service, b.serviceRate, b.total], [22000, 10, 242000]);
b = calculateCombinedBill(session({ itemsTotal: 85000, promoProductIds: ['fanta'], promoHourlyPriceSnapshot: 80000, roomPromo: true }), orders, [], billing({ serviceRate: 10, serviceBase: 'items' }), { at: at(30), discount: 10000 });
eq('xizmat haqi faqat taomlardan (mutanosib): 70 000 × (220/230) × 10% = 6 696', b.service, 6696);
eq('aksiya jami summadan oshmaydi', calculateCombinedBill(session({ itemsTotal: 0, promoHourlyPriceSnapshot: 1, roomPromo: true, hourlyPriceSnapshot: 100000 }), [], [], billing(), { at: at(30) }).total >= 0, true);
const lines2 = sessionBillLines('S1', [order([item('1', 'fanta', 1, 25000, { promoUnitPrice: 20000 }), item('2', 'fanta', 1, 25000, { promoUnitPrice: 18000 })])], ['fanta']);
eq('aksiya narxi har xil bo‘lsa — alohida qatorlar', lines2.map(l => [l.promoUnitPrice, l.promoDiscount]), [[20000, 5000], [18000, 7000]]);
eq('bekor qilingan pozitsiya hisobga kirmaydi', sessionBillLines('S1', [order([item('1', 'fanta', 2, 25000, { promoUnitPrice: 20000, voided: true })])]).length, 0);
eq('eski (doimiy aksiya modelidagi) oldUnitPrice e’tiborsiz: 25 000 narxda', sessionBillLines('S1', [order([item('1', 'fanta', 1, 25000, { oldUnitPrice: 30000 })])]).map(l => [l.unitPrice, l.promoApplied]), [[25000, false]]);

console.log('\n[qo‘lda kiritilgan aksiya narxi (aksiya narxi oldindan belgilanmagan bo‘lsa ham)]');
b = calculateCombinedBill(session({ itemsTotal: 85000, promoProductIds: ['cola'], promoPrices: { cola: 8000 } }), orders, [], billing(), { at: at(30) });
eq('Cola (aksiya narxi yo‘q): kassir 8 000 kiritdi → 10 000 edi, 8 000 qilib berildi, chegirma 2 000', [b.itemsPromoDiscount, b.total], [2000, 283000]);
eq('qator: asl 10 000, aksiya 8 000, yoqilgan', b.lines.filter(l => l.productId === 'cola').map(l => [l.unitPrice, l.promoUnitPrice, l.promoApplied, l.promoDiscount]), [[10000, 8000, true, 2000]]);
b = calculateCombinedBill(session({ itemsTotal: 85000, promoPrices: { cola: 8000 } }), orders, [], billing(), { at: at(30) });
eq('narx kiritilgan, lekin aksiya yoqilmagan — chegirma yo‘q (tugma uchun narx saqlanadi)', [b.promoDiscount, b.lines.find(l => l.productId === 'cola')!.promoUnitPrice, b.lines.find(l => l.productId === 'cola')!.promoApplied], [0, 8000, false]);
b = calculateCombinedBill(session({ itemsTotal: 85000, promoProductIds: ['fanta'], promoPrices: { fanta: 18000 } }), orders, [], billing(), { at: at(30) });
eq('qo‘lda narx mahsulotdagi aksiya narxidan (20 000) ustun: 3 × (25 000 − 18 000) = 21 000', [b.itemsPromoDiscount, b.total], [21000, 264000]);
b = calculateCombinedBill(session({ itemsTotal: 85000, promoProductIds: ['cola'], promoPrices: { cola: 10000 } }), orders, [], billing(), { at: at(30) });
eq('qo‘lda narx asl narxga teng yoki katta bo‘lsa — e’tiborsiz', b.promoDiscount, 0);
c = calculateRoomCharge(open({ roomPromo: true, roomPromoHourly: 90000 }), billing(), at(90));
eq('xona: aksiya narxi oldindan yo‘q, kassir 90 000 kiritdi → 225 000 dan 135 000 → chegirma 90 000', [c.roomAmount, c.roomPromoDiscount, c.promoHourlyPrice], [225000, 90000, 90000]);
c = calculateRoomCharge(open({ roomPromo: true, promoHourlyPriceSnapshot: 120000, roomPromoHourly: 100000 }), billing(), at(90));
eq('qo‘lda xona narxi (100 000) xonadagi aksiya narxidan (120 000) ustun → chegirma 75 000', c.roomPromoDiscount, 75000);
c = calculateRoomCharge(open({ roomPromo: true, roomPromoHourly: 150000 }), billing(), at(90));
eq('xona aksiya narxi asl narxga teng — e’tiborsiz', c.roomPromoDiscount, 0);
c = calculateRoomCharge(session({ hourlyPriceSnapshot: 100000, roomPromo: true, roomPromoHourly: 70000 }), billing(), at(30));
eq('soatlik xona: 2 soat × (100 000 − 70 000) = 60 000', c.roomPromoDiscount, 60000);

console.log('\n[xizmat haqi]');
b = calculateCombinedBill(session(), [], [], billing({ serviceRate: 10 }), { at: at(30) });
eq('xona 200 000 + taom 100 000, 10% → 30 000, jami 330 000', [b.subtotal, b.service, b.total], [300000, 30000, 330000]);
eq('chegirmadan keyingi summadan: (300 000 − 30 000) × 10% = 27 000', calculateCombinedBill(session(), [], [], billing({ serviceRate: 10 }), { at: at(30), discount: 30000 }).service, 27000);
eq('0% — xizmat haqi yo‘q', calculateCombinedBill(session(), [], [], billing(), { at: at(30) }).service, 0);
eq('yaxlitlash: 33 333 × 10% → 3 333', calculateService({ roomAmount: 0, barAmount: 33333, discount: 0 }, billing({ serviceRate: 10 })).amount, 3333);
eq('foiz 100 dan oshsa 100 ga qisiladi', calculateService({ roomAmount: 1000, barAmount: 0, discount: 0 }, billing({ serviceRate: 500 })).amount, 1000);
eq('ochiq vaqtda xizmat haqi vaqt o‘tgan sari o‘sadi (90 daqiqa 225 000 × 10%)', calculateCombinedBill(open(), [], [], billing({ serviceRate: 10 }), { at: at(90) }).service, 22500);

console.log('\n[muzlatilgan hisob]');
const full = calculateCombinedBill(session({ itemsTotal: 85000, promoProductIds: ['fanta'], promoHourlyPriceSnapshot: 80000, roomPromo: true }), orders, [], billing({ serviceRate: 10 }), { at: at(30) });
const snap = snapshotBill(full);
eq('snapshot: xona asl, aksiya, xizmat, jami', [snap.roomAmount, snap.barAmount, snap.promo, snap.roomPromo, snap.itemsPromo, snap.service, snap.total], [200000, 85000, 55000, 40000, 15000, 23000, 253000]);
const closed = calculateCombinedBill(session({ status: 'paid', finalBill: snap, paidTotal: 253000, endTime: new Date(at(30)).toISOString() }), [], [], billing({ serviceRate: 25 }), { at: at(5000) });
eq('yopilgandan keyin foiz/aksiya o‘zgarsa ham hisob o‘zgarmaydi', [closed.total, closed.promoDiscount, closed.service, closed.remaining], [253000, 55000, 23000, 0]);
const legacy = calculateCombinedBill(session({ status: 'paid', finalBill: { billedHours: 2, overtimeHours: 0, roomAmount: 200000, barAmount: 100000, discount: 0, total: 300000 }, paidTotal: 300000 }), [], [], billing({ serviceRate: 10 }), { at: at(30) });
eq('eski (aksiya/xizmatsiz) yopilgan hisob buzilmaydi', [legacy.promoDiscount, legacy.service, legacy.total, legacy.remaining], [0, 0, 300000, 0]);
const openSnap = snapshotBill(calculateCombinedBill(open({ itemsTotal: 0 }), [], [], billing(), { at: at(90) }));
eq('ochiq vaqtli hisob muzlatiladi: 90 daqiqa, 225 000', [openSnap.openEnded, openSnap.chargedMinutes, openSnap.roomAmount, openSnap.total], [true, 90, 225000, 225000]);
const openClosed = calculateCombinedBill(open({ itemsTotal: 0, status: 'paid', finalBill: openSnap, endTime: new Date(at(90)).toISOString(), paidTotal: 225000 }), [], [], billing(), { at: at(9000) });
eq('yopilgan ochiq vaqtli hisob keyin o‘smaydi', [openClosed.roomAmount, openClosed.total, openClosed.remaining, openClosed.openEnded], [225000, 225000, 0, true]);
const partial = calculateCombinedBill(session({ paidTotal: 100000 }), [], [], billing({ serviceRate: 10 }), { at: at(30) });
eq('qisman to‘lovda qoldiq xizmat haqini ham o‘z ichiga oladi', [partial.total, partial.remaining], [330000, 230000]);

console.log('\n[menyudan tashqari pozitsiya]');
const customLines = sessionBillLines('S1', [order([
  item('a', 'custom:a', 1, 50000, { custom: true, productName: 'Jarima' }),
  item('b', 'custom:b', 1, 50000, { custom: true, productName: 'Buzilgan stakan' }),
], { inventoryDeducted: false, customOnly: true })]);
eq('narxi bir xil, nomi boshqa custom pozitsiyalar qo‘shilib ketmaydi', customLines.map(l => l.name), ['Jarima', 'Buzilgan stakan']);
check('custom belgisi saqlanadi', customLines.every(l => l.custom === true));
eq('toza nom/narx/soni', cleanCustomItem({ name: '  Jarima   —  stakan ', price: 50000.4, quantity: 2 }), { name: 'Jarima — stakan', price: 50000, quantity: 2 });
eq('soni berilmasa 1', cleanCustomItem({ name: 'Jarima', price: 1000 })?.quantity, 1);
eq('bo‘sh nom, 0 narx, manfiy, NaN, juda katta — rad', [cleanCustomItem({ name: '  ', price: 1000 }), cleanCustomItem({ name: 'x', price: 0 }), cleanCustomItem({ name: 'x', price: -5 }), cleanCustomItem({ name: 'x', price: Number.NaN }), cleanCustomItem({ name: 'x', price: 100_000_001 })], [null, null, null, null, null]);
eq('soni 0 yoki 100 rad etiladi', [cleanCustomItem({ name: 'x', price: 1, quantity: 0 }), cleanCustomItem({ name: 'x', price: 1, quantity: 100 })], [null, null]);

console.log(`\n=== Hisob-kitob natijasi: ${passed} o‘tdi, ${failed} muvaffaqiyatsiz ===`);
process.exit(failed ? 1 : 0);
