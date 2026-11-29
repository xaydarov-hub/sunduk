/* Firestore xavfsizlik qoidalarini (sodiqlik qismi) emulyatorda tekshiradi: kim nimani o'qiy/yoza olishi.
 *   npm run emulators   →   npx tsx scripts/rules-test.ts
 */
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.GCLOUD_PROJECT = 'demo-sunduk';
process.env.FB_PROJECT_ID = 'demo-sunduk';

import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { connectFirestoreEmulator, doc, getDoc, getFirestore, setDoc, updateDoc, writeBatch } from 'firebase/firestore';

let passed = 0; let failed = 0;
const check = (name: string, cond: boolean, extra?: unknown) => { if (cond) { passed += 1; console.log(`  ✓ ${name}`); } else { failed += 1; console.log(`  ✗ ${name}`, extra ?? ''); } };

async function allowed(fn: () => Promise<unknown>): Promise<boolean> { try { await fn(); return true; } catch { return false; } }

async function main() {
  const { db: adminDb, adminAuth } = await import('../netlify/lib/admin');
  const admin = adminDb();
  await fetch('http://127.0.0.1:8080/emulator/v1/projects/demo-sunduk/databases/%28default%29/documents', { method: 'DELETE' });
  await fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-sunduk/accounts', { method: 'DELETE' });

  // tizim "sozlangan" bo'lsin
  await admin.collection('meta').doc('public').set({ initialized: true });
  const make = async (email: string, role: string) => {
    const rec = await adminAuth().createUser({ email, password: 'Secret123' });
    await admin.collection('users').doc(rec.uid).set({ id: rec.uid, name: email, role, isActive: true });
    return rec.uid;
  };
  const uids = { admin: await make('a@x.uz', 'admin'), bar: await make('b@x.uz', 'bar'), waiter: await make('w@x.uz', 'waiter') };
  await admin.collection('loyaltyUsers').doc('1').set({ id: '1', name: 'Mijoz', balance: 100 });
  await admin.collection('loyalty').doc('config').set({ enabled: true, botUsername: 'x_bot' });
  await admin.collection('claims').doc('EXISTING').set({ code: 'EXISTING', status: 'open', amount: 1000, paymentIds: ['p0'] });
  await admin.collection('redemptions').doc('r1').set({ id: 'r1', amount: 1 });
  await admin.collection('loyaltyMedia').doc('m1').set({ id: 'm1', type: 'photo', fileId: 'F' });

  const app = initializeApp({ apiKey: 'demo-key', projectId: 'demo-sunduk', appId: '1:1:web:1' });
  const auth = getAuth(app); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  const db = getFirestore(app); connectFirestoreEmulator(db, '127.0.0.1', 8080);
  const as = async (who: 'admin' | 'bar' | 'waiter') => { await signOut(auth); await signInWithEmailAndPassword(auth, { admin: 'a@x.uz', bar: 'b@x.uz', waiter: 'w@x.uz' }[who], 'Secret123'); };
  const now = new Date().toISOString();

  const payAndClaim = async (code: string, opts: { amount?: number; status?: string; skipPayment?: boolean; extraPaymentId?: string } = {}) => {
    const uid = auth.currentUser!.uid;
    const batch = writeBatch(db);
    const payId = `pay-${code}`;
    if (!opts.skipPayment) batch.set(doc(db, 'payments', payId), { id: payId, amount: 5000, method: 'cash', receiptNumber: `RCP-${code}`, processedBy: uid, status: 'confirmed', createdAt: now });
    batch.set(doc(db, 'claims', code), { code, receiptNumber: `RCP-${code}`, amount: opts.amount ?? 5000, paymentIds: [opts.extraPaymentId ?? payId], createdAt: now, status: opts.status ?? 'open' });
    await batch.commit();
  };

  console.log('\n[kassir — bar]');
  await as('bar');
  check('to‘lov + claim bir tranzaksiyada yaratadi', await allowed(() => payAndClaim('AAAA1111')));
  check('to‘lovsiz claim yarata olmaydi', !(await allowed(() => payAndClaim('BBBB2222', { skipPayment: true, extraPaymentId: 'yoq-pay' }))));
  check('amount = 0 bo‘lsa rad etiladi', !(await allowed(() => payAndClaim('CCCC3333', { amount: 0 }))));
  check('tayyor “claimed” holatda yarata olmaydi', !(await allowed(() => payAndClaim('DDDD4444', { status: 'claimed' }))));
  check('claim o‘qiy olmaydi', !(await allowed(() => getDoc(doc(db, 'claims', 'AAAA1111')))));
  check('claim o‘zgartira olmaydi', !(await allowed(() => updateDoc(doc(db, 'claims', 'AAAA1111'), { status: 'claimed', cashback: 999999 }))));
  check('sodiqlik sozlamasini o‘qiy oladi', await allowed(() => getDoc(doc(db, 'loyalty', 'config'))));
  check('sodiqlik sozlamasini yoza olmaydi', !(await allowed(() => setDoc(doc(db, 'loyalty', 'config'), { enabled: false }, { merge: true }))));
  check('mijozlar ro‘yxatini o‘qiy olmaydi', !(await allowed(() => getDoc(doc(db, 'loyaltyUsers', '1')))));
  check('mijoz balansini yoza olmaydi', !(await allowed(() => updateDoc(doc(db, 'loyaltyUsers', '1'), { balance: 9999999 }))));
  check('redemption o‘qiy olmaydi', !(await allowed(() => getDoc(doc(db, 'redemptions', 'r1')))));
  check('reklama o‘qiy olmaydi', !(await allowed(() => getDoc(doc(db, 'ads', 'x')))));
  check('ommaviy xabar yarata olmaydi', !(await allowed(() => setDoc(doc(db, 'broadcasts', 'b1'), { status: 'draft', text: 'x' }))));

  console.log('\n[ofitsiant — waiter]');
  await as('waiter');
  check('claim yarata olmaydi', !(await allowed(() => setDoc(doc(db, 'claims', 'WWWW0001'), { code: 'WWWW0001', status: 'open', amount: 5000, paymentIds: ['p'] }))));
  check('sodiqlik sozlamasini o‘qiy olmaydi', !(await allowed(() => getDoc(doc(db, 'loyalty', 'config')))));
  check('mijozlar/xabarlarga umuman kira olmaydi', !(await allowed(() => getDoc(doc(db, 'loyaltyUsers', '1')))) && !(await allowed(() => getDoc(doc(db, 'broadcasts', 'b1')))));

  console.log('\n[admin]');
  await as('admin');
  check('sozlamani yoza oladi', await allowed(() => setDoc(doc(db, 'loyalty', 'config'), { enabled: true, boost: { enabled: false } }, { merge: true })));
  check('claim o‘qiy oladi', await allowed(() => getDoc(doc(db, 'claims', 'AAAA1111'))));
  check('claim o‘zgartira olmaydi (faqat server)', !(await allowed(() => updateDoc(doc(db, 'claims', 'AAAA1111'), { cashback: 1 }))));
  check('mijoz va harakatlarni o‘qiy oladi', await allowed(() => getDoc(doc(db, 'loyaltyUsers', '1'))));
  check('mijoz balansini to‘g‘ridan-to‘g‘ri yoza olmaydi', !(await allowed(() => updateDoc(doc(db, 'loyaltyUsers', '1'), { balance: 5 }))));
  check('redemption o‘qiy oladi, yoza olmaydi', (await allowed(() => getDoc(doc(db, 'redemptions', 'r1')))) && !(await allowed(() => updateDoc(doc(db, 'redemptions', 'r1'), { amount: 0 }))));
  check('qoralama xabar yarata oladi', await allowed(() => setDoc(doc(db, 'broadcasts', 'b1'), { id: 'b1', status: 'draft', text: 'salom' })));
  check('“sending” holatda yarata olmaydi', !(await allowed(() => setDoc(doc(db, 'broadcasts', 'b2'), { id: 'b2', status: 'sending', text: 'x' }))));
  check('qoralama matnini tahrirlay oladi', await allowed(() => updateDoc(doc(db, 'broadcasts', 'b1'), { text: 'yangi matn' })));
  check('holatni qo‘lda “done” qila olmaydi', !(await allowed(() => updateDoc(doc(db, 'broadcasts', 'b1'), { status: 'done' }))));
  check('reklamani yoza/o‘qiy oladi', await allowed(() => setDoc(doc(db, 'ads', 'ad1'), { id: 'ad1', title: 'x', active: true })) && await allowed(() => getDoc(doc(db, 'ads', 'ad1'))));
  check('media o‘qiy oladi, qo‘lda yarata olmaydi', (await allowed(() => getDoc(doc(db, 'loyaltyMedia', 'm1')))) && !(await allowed(() => setDoc(doc(db, 'loyaltyMedia', 'm2'), { type: 'photo', fileId: 'x' }))));
  void uids;

  // ---------------------------------------------------------------- xona, buyurtma, aksiya (kassir / ofitsiant / admin)
  await admin.collection('rooms').doc('R1').set({ id: 'R1', number: 'VIP 01', name: 'A', capacity: 6, hourlyPrice: 150000, promoHourlyPrice: 120000, status: 'available', isActive: true });
  await admin.collection('rooms').doc('R2').set({ id: 'R2', number: 'VIP 02', name: 'B', capacity: 6, hourlyPrice: 100000, status: 'available', isActive: true });
  await admin.collection('rooms').doc('R3').set({ id: 'R3', number: 'VIP 03', name: 'C', capacity: 6, hourlyPrice: 100000, status: 'available', isActive: true });
  await admin.collection('rooms').doc('R4').set({ id: 'R4', number: 'VIP 04', name: 'D', capacity: 6, hourlyPrice: 100000, status: 'available', isActive: true });
  await admin.collection('sessions').doc('S-ACT').set({ id: 'S-ACT', status: 'active', bookedHours: 2, itemsTotal: 100000, paidTotal: 0, discount: 0, roomId: 'R2', roomNumber: 'VIP 02', waiterId: uids.waiter, hourlyPriceSnapshot: 100000 });
  await admin.collection('sessions').doc('S-PAID').set({ id: 'S-PAID', status: 'paid', bookedHours: 2, itemsTotal: 50000, paidTotal: 50000, discount: 0, roomId: 'R2', roomNumber: 'VIP 02', waiterId: uids.waiter, hourlyPriceSnapshot: 100000 });
  await admin.collection('sessions').doc('S-PROMO').set({ id: 'S-PROMO', status: 'active', bookedHours: 0, openEnded: true, itemsTotal: 0, paidTotal: 0, discount: 0, roomId: 'R1', roomNumber: 'VIP 01', waiterId: uids.waiter, hourlyPriceSnapshot: 150000 });

  const sessionDoc = (id: string, roomId: string, over: Record<string, unknown> = {}) => ({
    id, roomId, roomNumber: roomId, roomName: roomId, waiterId: auth.currentUser!.uid, waiterName: 'x', billType: 'combined', startTime: now,
    bookedHours: 2, hourlyPriceSnapshot: roomId === 'R1' ? 150000 : 100000, itemsTotal: 0, paidTotal: 0, status: 'active', ...over,
  });
  /** Xonani ochish — tranzaksiya kabi: sessiya + xona holati. */
  const openRoom = async (id: string, roomId: string, over: Record<string, unknown> = {}) => {
    const batch = writeBatch(db);
    batch.set(doc(db, 'sessions', id), sessionDoc(id, roomId, over));
    batch.update(doc(db, 'rooms', roomId), { status: 'occupied', currentSessionId: id });
    await batch.commit();
  };
  const roomOrder = (id: string, over: Record<string, unknown> = {}) => ({
    id, orderNumber: id, source: 'room', sessionId: 'S-ACT', roomId: 'R2', roomNumber: 'VIP 02', barStaffId: auth.currentUser!.uid, barStaffName: 'x',
    items: [{ id: 'i1', productId: 'prod-1', productName: 'Fanta', productNameRu: 'Fanta', quantity: 2, unitPrice: 25000, totalPrice: 50000, promoUnitPrice: 20000 }],
    totalAmount: 50000, status: 'served', inventoryDeducted: true, createdAt: now, updatedAt: now, servedAt: now, ...over,
  });
  const clean = <T extends Record<string, unknown>>(value: T): T => Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T;
  /** Kassir/admin buyurtmasi + sessiya summasini oshirish. */
  const addOrder = async (id: string, itemsTotal: number, over: Record<string, unknown> = {}, sessionId = 'S-ACT') => {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', id), clean(roomOrder(id, { sessionId, ...over })));
    batch.update(doc(db, 'sessions', sessionId), { itemsTotal });
    await batch.commit();
  };

  console.log('\n[kassir: xona ochish]');
  await as('bar');
  check('ochiq vaqtli xonani ochadi (aksiya narxi xonadagiga teng)', await allowed(() => openRoom('K-OPEN1', 'R1', { openEnded: true, bookedHours: 0, promoHourlyPriceSnapshot: 120000 })));
  check('soatbay xonani ochadi', await allowed(() => openRoom('K-FIX1', 'R3', { bookedHours: 3 })));
  check('narxni o‘zgartirib ocholmaydi', !(await allowed(() => openRoom('K-BAD1', 'R4', { hourlyPriceSnapshot: 1 }))));
  check('soxta aksiya narxi bilan ocholmaydi', !(await allowed(() => openRoom('K-BAD2', 'R4', { promoHourlyPriceSnapshot: 1000 }))));
  check('ochiq vaqt bayrog‘i yo‘q, soat 0 — rad', !(await allowed(() => openRoom('K-BAD3', 'R4', { bookedHours: 0 }))));
  check('ochiq vaqt, lekin soat 3 — rad', !(await allowed(() => openRoom('K-BAD4', 'R4', { openEnded: true, bookedHours: 3 }))));
  check('boshqa nomidan (waiterId) ocholmaydi', !(await allowed(() => openRoom('K-BAD5', 'R4', { waiterId: uids.admin }))));
  check('oldindan aksiya yoqilgan holda ocholmaydi', !(await allowed(() => openRoom('K-BAD6', 'R4', { roomPromo: true }))));
  check('soat 25 bilan ocholmaydi', !(await allowed(() => openRoom('K-BAD7', 'R4', { bookedHours: 25 }))));

  console.log('\n[kassir: zakaz berish, soat qo‘shish]');
  check('xona zakazi (darhol yetkazilgan) + summani oshirish', await allowed(() => addOrder('KO1', 150000)));
  check('menyudan tashqari (custom) pozitsiya ham shu yo‘l bilan', await allowed(() => addOrder('KO-CUSTOM', 200000, { customOnly: true, items: [{ id: 'c1', productId: 'custom:c1', productName: 'Jarima', productNameRu: 'Jarima', quantity: 1, unitPrice: 50000, totalPrice: 50000, custom: true }] })));
  check('“new” holatdagi zakazni yarata olmaydi', !(await allowed(() => addOrder('KO2', 250000, { status: 'new' }))));
  check('boshqa kassir nomidan (barStaffId) yarata olmaydi', !(await allowed(() => addOrder('KO3', 250000, { barStaffId: uids.admin }))));
  check('bo‘sh zakaz (pozitsiyasiz) rad', !(await allowed(() => addOrder('KO4', 250000, { items: [] }))));
  check('to‘langan sessiyaga zakaz qo‘sha olmaydi', !(await allowed(() => addOrder('KO5', 90000, {}, 'S-PAID'))));
  check('summani kamaytira olmaydi', !(await allowed(() => updateDoc(doc(db, 'sessions', 'S-ACT'), { itemsTotal: 10 }))));
  check('+1 soat qo‘sha oladi (2 → 3)', await allowed(() => updateDoc(doc(db, 'sessions', 'S-ACT'), { bookedHours: 3 })));
  check('soatni kamaytira olmaydi', !(await allowed(() => updateDoc(doc(db, 'sessions', 'S-ACT'), { bookedHours: 1 }))));
  check('soatni 24 dan oshira olmaydi', !(await allowed(() => updateDoc(doc(db, 'sessions', 'S-ACT'), { bookedHours: 25 }))));
  check('xona narxini (snapshot) o‘zgartira olmaydi', !(await allowed(() => updateDoc(doc(db, 'sessions', 'S-ACT'), { hourlyPriceSnapshot: 1 }))));
  check('oddiy bar savdosi hali ham ishlaydi', await allowed(() => setDoc(doc(db, 'orders', 'BAR1'), { id: 'BAR1', source: 'bar', status: 'served', barStaffId: auth.currentUser!.uid, items: [{ id: 'i', productId: 'prod-1', productName: 'x', productNameRu: 'x', quantity: 1, unitPrice: 1000, totalPrice: 1000 }], totalAmount: 1000, createdAt: now, updatedAt: now })));

  console.log('\n[kassir: chek chiqarishda "Aksiya"]');
  check('mahsulotga aksiya belgilaydi', await allowed(() => updateDoc(doc(db, 'sessions', 'S-ACT'), { promoProductIds: ['prod-1'] })));
  check('aksiyani qaytarib oladi', await allowed(() => updateDoc(doc(db, 'sessions', 'S-ACT'), { promoProductIds: [] })));
  check('xonaga aksiya (aksiya narxi xonada bor): snapshot to‘g‘ri bo‘lsa', await allowed(() => updateDoc(doc(db, 'sessions', 'S-PROMO'), { roomPromo: true, promoHourlyPriceSnapshot: 120000 })));
  check('soxta aksiya snapshot (1 000) — rad', !(await allowed(() => updateDoc(doc(db, 'sessions', 'S-PROMO'), { promoHourlyPriceSnapshot: 1000 }))));
  check('xonada aksiya narxi bo‘lmasa snapshot qo‘ya olmaydi', !(await allowed(() => updateDoc(doc(db, 'sessions', 'S-ACT'), { roomPromo: true, promoHourlyPriceSnapshot: 50000 }))));
  check('aksiyani o‘chiradi', await allowed(() => updateDoc(doc(db, 'sessions', 'S-PROMO'), { roomPromo: false })));
  check('qo‘lda kiritilgan xona aksiya narxi (asl narxdan past) — ruxsat', await allowed(() => updateDoc(doc(db, 'sessions', 'S-ACT'), { roomPromo: true, roomPromoHourly: 80000 })));
  check('qo‘lda xona aksiya narxi asl narxdan yuqori — rad', !(await allowed(() => updateDoc(doc(db, 'sessions', 'S-ACT'), { roomPromoHourly: 120000 }))));
  check('qo‘lda xona aksiya narxi 0 yoki matn — rad', !(await allowed(() => updateDoc(doc(db, 'sessions', 'S-ACT'), { roomPromoHourly: 0 }))) && !(await allowed(() => updateDoc(doc(db, 'sessions', 'S-ACT'), { roomPromoHourly: 'arzon' }))));
  check('mahsulot aksiya narxlari (map) — ruxsat', await allowed(() => updateDoc(doc(db, 'sessions', 'S-ACT'), { promoProductIds: ['prod-3'], promoPrices: { 'prod-3': 8000 } })));
  check('promoPrices map bo‘lmasa — rad', !(await allowed(() => updateDoc(doc(db, 'sessions', 'S-ACT'), { promoPrices: 5 }))));
  check('xonani ochayotganda aksiya narxlarini oldindan qo‘ya olmaydi', !(await allowed(() => openRoom('K-BAD8', 'R4', { promoPrices: { x: 1 } }))) && !(await allowed(() => openRoom('K-BAD9', 'R4', { roomPromoHourly: 1 }))));

  console.log('\n[ofitsiant]');
  await as('waiter');
  check('xonani ochadi (soatbay)', await allowed(() => openRoom('W-FIX1', 'R4', { bookedHours: 2 })));
  check('ochiq vaqtli xonani ham ochadi', await allowed(async () => { await admin.collection('rooms').doc('R4').update({ status: 'available', currentSessionId: null }); await openRoom('W-OPEN1', 'R4', { openEnded: true, bookedHours: 0 }); }));
  check('o‘z buyurtmasini “new” holatda yaratadi', await allowed(() => addOrder('WO1', 210000, { status: 'new', barStaffId: undefined, waiterId: auth.currentUser!.uid, servedAt: undefined })));
  check('darhol “yetkazilgan” zakaz yarata olmaydi', !(await allowed(() => addOrder('WO2', 220000, { status: 'served', waiterId: auth.currentUser!.uid, barStaffId: auth.currentUser!.uid }))));
  check('aksiya belgilay olmaydi (mahsulot)', !(await allowed(() => updateDoc(doc(db, 'sessions', 'S-ACT'), { promoProductIds: ['prod-1'] }))));
  check('aksiya belgilay olmaydi (xona)', !(await allowed(() => updateDoc(doc(db, 'sessions', 'S-PROMO'), { roomPromo: true }))));
  check('qo‘lda aksiya narxi kirita olmaydi (xona va mahsulot)', !(await allowed(() => updateDoc(doc(db, 'sessions', 'S-ACT'), { roomPromoHourly: 50000 }))) && !(await allowed(() => updateDoc(doc(db, 'sessions', 'S-ACT'), { promoPrices: { 'prod-1': 1 } }))));
  check('soat qo‘sha oladi (faqat ko‘paytiradi)', (await allowed(() => updateDoc(doc(db, 'sessions', 'S-ACT'), { bookedHours: 4 }))) && !(await allowed(() => updateDoc(doc(db, 'sessions', 'S-ACT'), { bookedHours: 1 }))));
  check('zakazlarni o‘qiy oladi', await allowed(() => getDoc(doc(db, 'orders', 'KO1'))));

  console.log('\n[admin]');
  await as('admin');
  check('zakaz yarata oladi (yetkazilgan)', await allowed(() => addOrder('AO1', 260000, { barStaffId: auth.currentUser!.uid })));
  check('aksiya belgilay oladi', await allowed(() => updateDoc(doc(db, 'sessions', 'S-ACT'), { promoProductIds: ['prod-1'], roomPromo: false })));
  check('xonani ocha oladi', await allowed(async () => { await admin.collection('rooms').doc('R3').update({ status: 'available', currentSessionId: null }); await openRoom('A-OPEN1', 'R3', { openEnded: true, bookedHours: 0 }); }));

  console.log(`\n=== Qoidalar natijasi: ${passed} o‘tdi, ${failed} muvaffaqiyatsiz ===`);
  process.exit(failed ? 1 : 0);
}

main().catch(error => { console.error('TEST XATOSI:', error); process.exit(2); });
