'use client';

import { useEffect } from 'react';

/** Kutilmagan xato bo'lsa: oq ekran o'rniga tushunarli xabar va "Qayta urinish" tugmasi. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#101011] p-6 text-center text-white">
      <div className="text-5xl">⚠️</div>
      <h1 className="text-2xl font-bold">Xatolik yuz berdi / Произошла ошибка</h1>
      <p className="max-w-md text-sm text-zinc-400">Ma’lumotlaringiz saqlangan. Qayta urinib ko‘ring. / Ваши данные сохранены. Попробуйте ещё раз.</p>
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" onClick={() => reset()} className="btn-gold min-h-12 px-6">Qayta urinish / Повторить</button>
        <a href="/" className="btn-secondary flex min-h-12 items-center px-6">Bosh sahifa / На главную</a>
      </div>
    </div>
  );
}
