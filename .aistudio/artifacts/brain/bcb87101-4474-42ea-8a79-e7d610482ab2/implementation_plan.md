# Sado — 4 ta Kritik Muammoni Tuzatish Rejasi

Ushbu reja ilovadagi to‘rtta asosiy texnik muammoni — **interfeys qotishi**, **ekran qulflanganda audio o‘chib qolishi**, **bir vaqtda 2 ta qo‘shiq aralashib ketishi** va **YouTube lentasida pull-to-refresh yo‘qligini** tubdan bartaraf etishga qaratilgan.

## Foydalanuvchi Tasdiqlagan Qarorlar

> [!IMPORTANT]
> Quyidagi asosiy qarorlar sizning javoblaringiz asosida tasdiqlandi va amalga oshirishda ustuvor hisoblanadi.

- **Mobil Liquid Glass optimallashtirish**: Mobil ekranlarda (`< 1024px`) yengil shisha effekti (`blur(12px)`) faqat suzuvchi pastki dock va mini-pleyerga qo‘llaniladi; yopishqoq sarlavhalar va kartochkalarda og‘ir GPU blur o‘rniga tezkor shaffof qora fon ishlatiladi.
- **YouTube Pull-to-Refresh qamrovi**: Pastga tortib yangilash faqat asosiy YouTube lentasi va kategoriya chiplarini keshni chetlab o‘tgan holda (`forceRefresh: true`) qayta yuklaydi.
- **Ekran qulflanganda YouTube fon rejimi**: Video ko‘rayotgan paytda telefon ekrani qulflansa, uzluksiz ijroni ta’minlash uchun avtomatik ravishda to‘g‘ridan-to‘g‘ri HTML5 audio oqimga o‘tadi va ekran qayta ochilganda video holatiga ravon qaytadi.

---

## 1. Umumiy Maqsad va Foydalanuvchi Qiymati

- **Nima o‘zgaradi**: Ilova har soniyada barcha ekranlarni qayta chizishni to‘xtatadi, mobil brauzerlarda 60fps silliq skrollga o‘tadi, ekran qulflanganda (iOS va Android) musiqani uzluksiz davom ettiradi, tezkor trek almashtirishda ikki ovozning ustma-ust tushishini 100% yo‘qotadi va YouTube lentasini bir barmoq bilan pastga tortib yangilash imkonini beradi.
- **Kimlar uchun**: Mobil PWA (iPhone Safari, Android Chrome) hamda kompyuterda Sado orqali musiqa va YouTube tinglovchi barcha foydalanuvchilar uchun.
- **Asosiy foyda**: Batareya va protsessor yuklamasi keskin kamayadi, pleyer ishonchliligi nativ mobil ilova darajasiga ko‘tariladi.

---

## 2. Foydalanuvchi Tajribasi va Interfeys Dizayni

- **Asosiy oqimlar**:
  1. **Silliq ro‘yxat va tezkor ijro**: Foydalanuvchi musiqa kutubxonasi yoki YouTube lentasini skroll qilayotganda faqat mini-pleyer va vaqt chizig‘i yangilanadi — ro‘yxatdagi yuzlab treklar qaytadan render bo‘lmaydi.
  2. **Birgina faol ovoz oqimi**: Foydalanuvchi ketma-ket 5 ta trekka tez bosganda ham eski so‘rovlar darhol bekor qilinadi va faqat eng oxirgi tanlangan trek eshitiladi.
  3. **Ekran qulfi va fon ijrosi**: Ekran o‘chirilganda qulf ekranida trek nomi, ijrochi, albom muqovasi hamda Play/Pause/Oldingi/Keyingi/Seek tugmalari to‘liq ishlaydi; Ekvalayzer o‘chiq yoki Flat bo‘lsa ovoz to‘g‘ridan-to‘g‘ri nativ audio kanalidan uzilmay o‘tadi.
  4. **YouTube Pull-to-Refresh**: Asosiy YouTube lentasining eng yuqorisida (`scrollTop <= 0`) barmoq bilan pastga `70px` dan ortiq tortilganda yuqorida ixcham aylanuvchi indikator paydo bo‘ladi; qo‘yib yuborilganda joriy kategoriya keshni chetlab o‘tib jonli serverdan qayta yuklanadi va sahifa butunlay reload bo‘lib ketmaydi.
- **Vizual tizim va tezlik**:
  - Mavjud OLED qora (`#0A0A0C`) va Liquid Glass estetikasi to‘liq saqlanadi.
  - Mobil qurilmalarda og‘ir `backdrop-filter` qatlamlari faqat dock va suzuvchi pleyerda yengil `12px` blur bilan cheklanadi; desktopda (`>= 1024px`) to‘liq shisha effekti qoladi.
  - Trek qatorlari va video kartochkalariga `content-visibility: auto` qo‘shilib, ekrandan tashqaridagi elementlar uchun brauzer layout xarajati kamaytiriladi.
  - Sahifa ildizida `overscroll-behavior-y: contain` yoqilib, brauzerning standart to‘liq sahifa yangilash (native browser reload) harakati bloklanadi.

---

## 3. Asosiy Muhandislik Qarorlari va Tanlovlar

- **Kontekstni ikkiga ajratish (State vs. Time)**
  - *Tanlangan yondashuv*: Pleyer holatini ikkita mustaqil React kontekstiga ajratish — **PlayerStateContext** (joriy trek, ijro holati, navbat, manba, boshqaruv funksiyalari) va **PlayerTimeContext** (faqat `currentTime`, `duration`, `buffered`).
  - *Nima uchun*: Oldin har 250ms da `currentTime` o‘zgarganda butun ilova (barcha view va trek satrlari) qayta chizilib qotishga sabab bo‘layotgan edi. Endi faqat progress bar va vaqt ko‘rsatadigan 4 ta pleyer komponenti `PlayerTimeContext` ga obuna bo‘ladi.
  - *Muqobillar*: Tashqi state kutubxonasi (Zustand/Redux) qo‘shish — keraksiz bog‘liqlik va katta qayta yozish talab qilgani uchun minimal diff beruvchi React Context ajratish tanlandi.

- **YouTube vaqt so‘rovini 500ms ga optimallashtirish**
  - *Tanlangan yondashuv*: YouTube vaqtini o‘qish faqat `isPlaying === true` VA `document.visibilityState === 'visible'` bo‘lgandagina har `500ms` da `setInterval` orqali ishlaydi; pauzada yoki ekran yopilganda taymer to‘liq to‘xtaydi.
  - *Nima uchun*: Fon holatida va pauzada CPU uyg‘onishlarini nolga tushiradi.

- **Sinxron Yagona Audio Qulfi (Single Audio Lock)**
  - *Tanlangan yondashuv*: Monotonik o‘suvchi `playbackRequestIdRef` + sinxron `stopAllPlayers()` (`audio.pause(); audio.currentTime = 0;` hamda `ytPlayer.pauseVideo(); ytPlayer.stopVideo();`) + har bir `await` oldidan va keyin `reqId` tekshiruvi + ikkala dvigatel `onPlay` hodisalarida qarama-qarshi dvigatelni majburiy pauza qilish.
  - *Nima uchun*: Asinxron audio/YouTube yuklash paytida foydalanuvchi boshqa trekka o‘tsa, eski `Promise` kechikib kelib ikkinchi ovozni yoqib yuborishining (race condition) oldini 100% oladi.

- **Nativ HTML5 Audio Ustuvorligi (iOS/Android Background)**
  - *Tanlangan yondashuv*: EQ Off yoki Flat holatda `<audio>` elementi `AudioContext` ga ulanmaydi. Faqat foydalanuvchi EQ preset yoki qo‘lda o‘zgartirish kiritgandagina ulanadi; shuningdek ekvalayzer dvigatelining o‘zida `visibilitychange` orqali `suspended` bo‘lgan `AudioContext` avtomatik `resume()` qilinadi.
  - *Nima uchun*: iOS Safari ekran qulflanganda `AudioContext` ni to‘xtatib qo‘yadi, lekin ulanmagan nativ `<audio>` oqimini uzluksiz davom ettiradi.

---

## 4. Texnik Arxitektura va Ma’lumotlar Oqimi

```
┌──────────────────────────────────────────────────────────────────────┐
│                      UnifiedPlayerProvider                           │
│  • Single Audio Lock (playbackRequestIdRef + stopAllPlayers())       │
│  • Persistent <audio> (Lazy Web Audio EQ) + Persistent YouTube       │
│  • MediaSession API (Metadata + ActionHandlers + PlaybackState)      │
│  • Visibility Guard (Auto Audio Handoff + 500ms Visible-Only Poll)   │
└───────────────┬─────────────────────────────────────┬────────────────┘
                │                                     │
                ▼                                     ▼
┌─────────────────────────────────┐   ┌────────────────────────────────┐
│       PlayerStateContext        │   │       PlayerTimeContext        │
│  (currentTrack, isPlaying,      │   │  (currentTime, duration,       │
│   queue, activeSource, controls)│   │   buffered — 500ms/timeupdate) │
└───────────────┬─────────────────┘   └───────────────┬────────────────┘
                │                                     │
   ┌────────────┴─────────────┐                       ▼
   ▼                          ▼       ┌────────────────────────────────┐
┌──────────────────┐  ┌─────────────┐ │  Vaqt va Progress Bar UI (4)   │
│ Views & Overlays │  │ Memoized    │ │  • Global Mini/Desktop Bar     │
│ • YouTube Feed   │  │ TrackRow    │ │  • Now Playing Waveform        │
│   (Pull-Refresh) │  │ (only re-   │ │  • Full Video Player Scrubber  │
│ • Music Library  │  │  renders on │ │  • Floating Video PiP Bar      │
│ • Playlists / EQ │  │  isActive/  │ └────────────────────────────────┘
└──────────────────┘  │  isPlaying) │
                      └─────────────┘
```

- **State va sinxronizatsiya oqimi**:
  - **Trek tanlanganda**: `playbackRequestIdRef` oshiriladi → `stopAllPlayers()` ikkala dvigatelni sinxron to‘xtatadi → `navigator.mediaSession.metadata` va barcha `setActionHandler` lar majburiy yangilanadi → asinxron manba yuklanishidan oldin va keyin `reqId` mosligi tekshiriladi → faol dvigatel ishga tushganda `playbackState` sinxronlanadi va ikkinchi dvigatel qulflanadi.
  - **Trek qatori optimallashtirilishi**: Har bir qator memoizatsiya qilinib, faqat o‘zining `isActive`, `isPlaying`, `liked` yoki `isDownloading` holati o‘zgargandagina qayta render bo‘ladi.
  - **YouTube Pull-to-Refresh oqimi**: Scroll konteyner `scrollTop <= 0` holatida pastga tortish masofasi o‘lchanadi (`0–110px`, slayd qarshiligi bilan) → `> 70px` da indikator faollashadi → barmoq qo‘yib yuborilganda joriy kategoriya keshini chetlab o‘tuvchi (`forceRefresh: true`) so‘rov yuboriladi va yangi ro‘yxat bilan lenta yangilanadi.
