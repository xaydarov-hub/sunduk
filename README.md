# SUNDuk

Bar va VIP karaoke xonalarini boshqarish tizimi: **7 ta xona**, vaqt bo'yicha hisob, ofitsiant / kassir / admin rollari, shot va 88 mm chek.

**Texnologiyalar:** Next.js 14 (statik sayt) · Netlify (hosting) · Firebase Auth · Firestore (real vaqt) — hammasi bepul tarifda, bank kartasi talab qilinmaydi.

## Qanday ishlaydi

- Telefon, planshet va kompyuterlar bitta bazaga ulangan: ofitsiant buyurtma qo'shsa — bar va admin darhol ko'radi.
- Xavfsizlik **serverda** (`firestore.rules`) majburlanadi. Ofitsiant brauzerni "buzib" ham buyurtmani bekor qila olmaydi, narxni o'zgartira olmaydi, to'lov qabul qila olmaydi. Bu qoidalar avtomatik testdan o'tgan.
- Pul bilan bog'liq amallar (xonani ochish, buyurtma, to'lov, bekor qilish) **tranzaksiya** bilan bajariladi: ikki qurilma bir vaqtda bir xonani ochsa yoki bir hisobni ikki marta to'lasa — faqat bittasi o'tadi.
- Vaqt telefon soatiga emas, **server vaqtiga** moslanadi.

## Rollar

| Rol | Nima qila oladi |
|---|---|
| **Ofitsiant** | Xonani ochadi (soat tanlaydi), +1 soat qo'shadi, buyurtma qo'shadi, "yetkazildi" belgilaydi, shot chiqaradi. **Bekor qila olmaydi.** |
| **Bar / Kassa** | Buyurtma navbati, to'lov qabul qilish (naqd/karta/elektron, qisman, chegirma), chek, bar savdosi. Bekor qila olmaydi. |
| **Admin** | Hammasi: xona narxlari, menyu, xodimlar, hisobotlar, **bekor qilish (sabab bilan)**, sozlamalar. |

## Hisoblash qoidasi

- Xona narxi = `belgilangan soat × soatlik narx` (narx xona ochilganda saqlanadi). Soatlik narxni admin belgilaydi.
- Vaqt tugagach 10 daqiqa bepul muddat (sozlanadi), undan keyin har boshlangan soat uchun qo'shimcha soat hisoblanadi.
- Jami = xona + taomlar − chegirma. To'langan hisob yopilganda muzlatiladi.
- Ombor buyurtma qo'shilganda kamayadi; admin bekor qilsa qaytariladi.

## Xona, zakaz va chek — hamma rol uchun bir xil ekran

- **Xonalar taxtasi** (ofitsiant: *Xonalar*, kassir: *Xonalar*, admin: *Zal: zakaz va chek*): bo'sh xonani bosing — ochiladi; band xonani bosing — zakaz berish, hisob va chek.
- **Xonani ochish:** *Ochiq vaqt* (standart) — xona yoqiladi, vaqt yuradi va narx o'tirgan vaqtga qarab o'sib boradi; yoki *Aniq soatga*. Yaxlitlash qadami va minimal vaqt: Admin → Sozlamalar → "Ochiq vaqtli xona".
- **Zakaz berish:** ofitsiant, kassir va admin hammasi bera oladi. Ofitsiant zakazi barga tushadi; kassir/admin zakazi darhol "yetkazilgan" bo'ladi. Bekor qilish — faqat admin.
- **Chek:** hamma rol "Hisobni chiqarish (chek)" tugmasi bilan hisobni chop eta oladi. To'lovni kassir va admin shu ekranning o'zida qabul qiladi.
- **Aksiya (doimiy emas):** mahsulotda *asl narx* va ixtiyoriy *aksiya narxi*, xonada *asl* va *aksiya* soatlik narx (Admin → Mahsulotlar / Xonalar → Narxlar). Kassir/admin chek chiqarishda qator oldidagi **"Aksiya"** tugmasini bossa (xona ijarasi, har bir ichimlik/taom yoki "Hammasiga aksiya") — shu qator aksiya narxida hisoblanadi. Chekda ASL narx turadi, aksiya esa alohida qator ("Aksiya −X") bo'ladi; pastda "Siz tejadingiz!". Ofitsiant aksiya bosa olmaydi. Bar savdosida ham savat qatori oldida "Aksiya" tugmasi bor.
- **"=" tugmasi** (kassir va admin): menyuda yo'q narsani (jarima, buzilgan buyum va h.k.) nomi va narxi bilan hisobga qo'shadi. Ombor qoldig'iga tegmaydi, faoliyat jurnaliga yoziladi.
- **Xizmat haqi** (Admin → Sozlamalar): foiz (0 — o'chirilgan). Xona hisobiga qo'shiladi, chekda alohida qator; aksiya va chegirmadan keyingi summadan (yoki faqat taom/ichimlikdan) hisoblanadi. Bar savdosiga qo'llanmaydi. Hisob yopilganda aksiya, foiz va summa muzlatiladi; hisobotlarda alohida qatorlar bor.
- Sinov: `npx tsx scripts/bill-test.ts` (hisob-kitob, emulatorsiz); `npx tsx scripts/rules-test.ts` (qoidalar, emulator bilan).

## Chek va shot

- 88 mm (Sozlamalarda 58 / 80 / 88), qora-oq, pastida bezak QR (skanerlanmaydi). Cheklar ichki hisob cheki — fiskal chek emas.
- Printer sozlamasi: chekkalar — yo'q, masshtab — 100%. Chrome'ni `--kiosk-printing` bilan ochsangiz, "Chop etish" dialogsiz darhol chiqadi.

---

## Ishga tushirish (bir marta)

Arxitektura: **Netlify** — sayt (frontend), **Firebase** — ma'lumotlar bazasi (Firestore) va kirish (Auth).

### 1. Firebase (baza)
1. <https://console.firebase.google.com> → **Add project** (Analytics shart emas).
2. **Build → Authentication → Get started → Sign-in method → Email/Password → Enable.**
3. **Build → Firestore Database → Create database** → *Production mode* → joylashuv `eur3`.
4. **Project settings → Your apps → Web** → ilovani ro'yxatdan o'tkazing va `firebaseConfig` qiymatlarini oling.
5. Qoidalar va indekslarni joylang:
   ```bash
   npx firebase login
   npx firebase use --add
   npm run deploy:rules
   ```

### 2. Netlify (sayt)
Sayt GitHub repo'siga ulangan: `main` tarmog'iga har `git push` avtomatik yangi versiyani chiqaradi (`netlify.toml` tayyor).
1. Netlify'da **Add new project → Import from Git** → shu repo. Build sozlamalari `netlify.toml`dan olinadi (`npm run build`, papka `out`).
2. **Project configuration → Environment variables** bo'limiga 1-qadamdagi `firebaseConfig` qiymatlarini kiriting:
   `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
3. Qo'lda joylash (Git'siz): 
   ```bash
   npm run deploy
   ```
Sayt `https://<loyiha>.netlify.app` manzilida chiqadi.

### 3. Birinchi kirish
Saytni ochganingizda **“Birinchi sozlash”** oynasi chiqadi — bosh administrator hisobini yarating. **Buni deploydan keyin darhol o'zingiz qiling**, shundan so'ng bu oyna butunlay yopiladi. Keyin Admin → Xodimlar bo'limida ofitsiant va kassirlarga login/parol bering.

### 4. Telefonga o'rnatish
Ofitsiant telefonida saytni oching → brauzer menyusi → **“Bosh ekranga qo'shish”**. Ilova alohida (brauzer panelisiz) ochiladi.

> Loyiha oddiy statik sayt, shuning uchun istalgan hostingda ishlaydi. Netlify bepul tarifi tijorat foydalanishini taqiqlamaydi. Zaxira: Firebase Hosting uchun `firebase.json` tayyor (`npm run build` → `npx firebase deploy --only hosting`); `vercel.json` Vercel uchun.

## Lokal sinov (internetsiz, Firebase emulyatori)
```bash
# Java kerak (emulyator uchun)
npm run emulators                       # bir oynada
# boshqa oynada (NEXT_PUBLIC_USE_EMULATOR=1 va demo-sunduk loyiha qiymatlari bilan):
NEXT_PUBLIC_USE_EMULATOR=1 NEXT_PUBLIC_FIREBASE_API_KEY=x NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-sunduk NEXT_PUBLIC_FIREBASE_APP_ID=1:1:web:1 npm run dev
```

## Telegram cashback bot (sodiqlik tizimi)

Chek pastidagi **haqiqiy QR** botga olib boradi: mijoz skanerlasa, xaridining foizi cashback sifatida hisobiga tushadi.
Hammasi admin panelda: **Sodiqlik** bo'limi (sozlamalar, mijozlar, ommaviy xabar, reklama).

**Qanday ishlaydi:** to'lov bilan bir tranzaksiyada `claims/{kod}` yoziladi → chekka `t.me/<bot>?start=r_<kod>` QR bo'lib chiqadi → bot (Netlify Function) kodni tekshiradi, to'lov yozuvlari bilan solishtiradi va cashback hisoblaydi. Cashback kassada 6 xonali kod bilan ishlatiladi (to'lov usuli — "Cashback").

**Server sozlamalari** (Netlify → Site configuration → Environment variables; hech qachon repoga yozilmaydi):

| O'zgaruvchi | Nima |
|---|---|
| `TELEGRAM_BOT_TOKEN` | @BotFather bergan token |
| `TG_WEBHOOK_SECRET` | Tasodifiy uzun matn (webhook'ni begonalardan himoyalaydi) |
| `FB_PROJECT_ID`, `FB_CLIENT_EMAIL`, `FB_PRIVATE_KEY_B64` (kalitning base64 ko‘rinishi) | Firebase xizmat hisobi (Project settings → Service accounts) |
| `TG_ADMIN_IDS` | Admin Telegram ID lari (vergul bilan) |

Webhook o'rnatish: admin panel → Sodiqlik → **Botni ulash** (yoki Telegram `setWebhook` ni `https://<sayt>/.netlify/functions/tg-webhook` va `secret_token=TG_WEBHOOK_SECRET` bilan chaqiring).
Funksiyalar: `netlify/functions/` (`tg-webhook`, `loyalty-api`, `tg-broadcast-background`, `loyalty-cron` — har kuni 10:00 Toshkent).

**Sinov:** `npm run emulators` + `npm run test:bot` (111 tekshiruv, soxta Telegram bilan) va `npx tsx scripts/rules-test.ts` (xavfsizlik qoidalari). Qo'lda sinash: `npm run dev:functions` (8888-port) va frontendni `NEXT_PUBLIC_FUNCTIONS_BASE=http://127.0.0.1:8888/.netlify/functions` bilan ishga tushiring.

## Bepul tarif chegaralari (Firebase Spark)

| Resurs | Bepul chegara | 7 xonali bar uchun taxminiy sarf |
|---|---|---|
| Firestore o'qish | 50 000 / kun | ~3 000–10 000 |
| Firestore yozish | 20 000 / kun | ~200–1 000 |

Chegaradan oshsa, ilova o'sha kuni sekinlashadi/to'xtaydi (pullik tarifga o'tmasangiz, hisobingizdan pul yechilmaydi). Hisobotlarni "90 kun" rejimida tez-tez ochmang.

## Muhim eslatmalar

- **Zaxira nusxa:** Hisobotlar → **Excel (CSV)** tugmasi bilan to'lovlarni muntazam yuklab turing. Bazaning to'liq avtomatik zaxirasi pullik tarifni talab qiladi.
- **Parol unutilsa:** xodim parolini o'zi o'zgartiradi (tepadagi kalit belgisi). Unutilsa — xodimni "Faolsizlantirish" qilib, yangi login bilan hisob oching.
- **Internet uzilsa:** ilova qizil ogohlantirish chiqaradi; to'lov va buyurtma amallari aloqa tiklanguncha bajarilmaydi (ma'lumot buzilmasligi uchun).
- Qoidalarni o'zgartirsangiz: `npm run deploy:rules`.
- Narx tekshiruvi: ofitsiantning sessiya narxi xona narxiga teng bo'lishi shart (qoida). Biroq buyurtma pozitsiyalarining narxini serverda mahsulot narxi bilan solishtirib bo'lmaydi (bepul tarifda server funksiyalari yo'q) — shu sabab kunlik hisobotni (Bekor qilishlar, Faoliyat) tekshirib turing.
