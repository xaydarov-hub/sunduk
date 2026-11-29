import Link from 'next/link';

/** Mavjud bo'lmagan sahifa: tushunarli xabar va bosh sahifaga qaytish. */
export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#101011] p-6 text-center text-white">
      <div className="text-5xl">🔍</div>
      <h1 className="text-2xl font-bold">Sahifa topilmadi / Страница не найдена</h1>
      <p className="max-w-md text-sm text-zinc-400">Manzil noto‘g‘ri yoki sahifa ko‘chirilgan. / Адрес неверный или страница перемещена.</p>
      <Link href="/" className="btn-gold flex min-h-12 items-center px-6">Bosh sahifaga qaytish / На главную</Link>
    </div>
  );
}
