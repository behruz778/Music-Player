# Sado — iOS Safari PWA & 60 FPS Performance Optimizatsiya Rejasi

Loyihani iOS Safari ("Add to Home Screen" PWA) va Google Chrome’da telefonni qizitmasdan, barqaror 60 FPS tezlikda, skroll qotishisiz va ekran qulflanganda mahalliy qo‘shiqlarni uzmasdan ishlaydigan darajaga keltiramiz. Mavjud OLED qorong‘i Liquid Glass dizayni va barcha funksiyalar to‘liq saqlanib qoladi.

## Foydalanuvchi Tasdiqlagan Qarorlar

> [!IMPORTANT]
> Quyidagi barcha asosiy qarorlar tasdiqlangan va amalga oshirishda ustuvor hisoblanadi:

- **To‘liq ekran pleyer orqa foni**: Og‘ir `70px` muqova xiraligi o‘rniga yengil `12px` blur va qorong‘i gradient qo‘llanadi — iOS WebKit GPU yuklamasi keskin kamayadi.
- **Skroll va Pull-to-Refresh uyg‘unligi**: Asosiy sahifada rezinka skroll (`overscroll-behavior-y: none`) va teginish chaqnashi (`-webkit-tap-highlight-color: transparent`) o‘chiriladi, ammo YouTube asosiy lentasidagi maxsus barmoq bilan pastga tortib yangilash (Pull-to-Refresh) funksiyasi to‘liq ishlashda davom etadi.
- **Lokal musiqa xotirasini tozalash (LRU-3)**: Qurilmadan yuklangan mahalliy qo‘shiqlar uchun eng oxirgi 3 ta trekning Blob havolasi tezkor qaytish uchun keshda saqlanadi, undan eski barcha havolalar esa `URL.revokeObjectURL()` orqali darhol RAM’dan tozalanadi.

---

## 1. Umumiy Maqsad va Qiymat

- **Nima o‘zgaradi**: Safari WebKit’da qizish, qotish va ilovaning kutilmaganda yopilib ketishiga (iOS Jetsam RAM cheklovi) sabab bo‘ladigan GPU blur qatlamlari, ortiqcha React qayta chizilishlari va tozalanmay qoladigan audio Blob xotirasi bartaraf etiladi.
- **Kimlar uchun**: Sado ilovasini iPhone (Safari PWA) va Android/Desktop Chrome’da uzoq vaqt tinglaydigan, katta mahalliy kutubxona va YouTube videosini almashtirib ishlatadigan foydalanuvchilar.
- **Asosiy natija**: 60 FPS ravon skroll, minimal batareya sarfi, qulf ekranida uzilmaydigan mahalliy audio va 100% bitta manbali (aralashmaydigan) ijro.

---

## 2. Foydalanuvchi Tajribasi va Vizual Barqarorlik

- **Dizayn saqlanadi**: OLED `#0A0A0C` / `#121215` yuzalar, `#FF9F0A` musiqa urg‘usi va `#FF2D55` video aksenti o‘zgarmaydi.
- **Safari GPU qoidasi**:
  - Pastki boshqaruv paneli (`GlobalPlayerBar`) va to‘liq ekran pleyer (`NowPlayingOverlay`) oynalarida shisha effekti maksimal `blur(12px)` va `-webkit-backdrop-filter: blur(12px)` bilan cheklanadi.
  - Barcha trek qatorlari (`TrackRow`) va ularning tugmalaridan `backdrop-filter` hamda og‘ir `box-shadow` qatlamlari olib tashlanadi; har bir qatorga `content-visibility: auto`, `contain-intrinsic-size: 64px` va `contain: layout style paint` qo‘llanadi.
  - Ilovadagi barcha muqova va avatar rasmlari `loading="lazy"` va `decoding="async"` bilan yuklanadi.
- **Interaktiv oqimlar**:
  - **Skroll paytida**: Musiqa ijro etilayotganda kutubxona, pleylist va YouTube sahifalari har soniyada qayta render bo‘lmaydi — faqat kichik progress chizig‘i va vaqt raqami yangilanadi.
  - **Ekran qulflanganda**: Ekvalayzer o‘chiq yoki tekis (Flat) bo‘lsa, audio to‘g‘ridan-to‘g‘ri nativ HTML5 `<audio playsInline preload="metadata">` orqali o‘ynaydi va Lock Screen boshqaruvlari (`MediaSession`) darhol yangilanadi.
  - **Tez-tez trek almashtirilganda**: Oldingi trek va YouTube IFrame sinxron to‘xtatiladi, eski asinxron yuklashlar bekor qilinadi, 3 tadan ortiq eski lokal Blob URL’lar xotiradan o‘chiriladi.

---

## 3. Asosiy Muhandislik Qarorlari va Sabablari

- **Vaqt oqimini mikro-komponentlarga ajratish**:
  - *Tanlangan yondashuv*: Progress chizig‘i va vaqt ko‘rsatkichlarini pleyer qobig‘idan (mini-pleyer, to‘liq oyna va PiP) alohida kichik obunachi komponentlarga ajratish hamda HTML5 `<audio>` `timeupdate` hodisasini `250ms` bilan cheklash (throttle).
  - *Sababi*: Oldin `GlobalPlayerBar`, `NowPlayingOverlay` va `PersistentYouTubeViewport` har bir vaqt yangilanishida butun tugmalar va muqova daraxtini qayta chizardi. Endi faqat progress bar yangilanadi.
  - *Muqobil variant*: Butun pleyer panelini `usePlayerTime()` ga bog‘lab qoldirish — iOS’da ortiqcha JS/DOM yuklamasini keltirib chiqargani uchun rad etildi.
- **3-treklik LRU Lokal Blob URL keshi**:
  - *Tanlangan yondashuv*: `Map` tartibidan foydalanib, har safar mahalliy trek o‘ynalganda uni eng oxiriga ko‘tarish; kesh hajmi 3 tadan oshsa, eng eski yozuvni `URL.revokeObjectURL()` bilan darhol tozalash.
  - *Sababi*: Oldingi va keyingi qo‘shiqqa o‘tishda lahzalik javob saqlanadi, shu bilan birga Safari PWA RAM hajmi hech qachon chegaradan oshmaydi.
- **Nativ HTML5 Audio ustuvorligi + Web Audio faqat kerak bo‘lganda**:
  - *Tanlangan yondashuv*: `<audio preload="metadata" playsInline>` elementi EQ o‘chiq/Flat paytida `AudioContext` ga ulanmaydi.
  - *Sababi*: iOS WebKit ekran o‘chganda `AudioContext` ni to‘xtatib qo‘yadi, nativ `<audio>` ni esa fon rejimida muammosiz davom ettiradi.

---

## 4. Texnik Arxitektura va Ma’lumotlar Oqimi

```
┌──────────────────────────────────────────────────────────────────────┐
│                       UnifiedPlayerProvider                          │
│  ┌──────────────────────────────┐  ┌──────────────────────────────┐  │
│  │     PlayerStateContext       │  │      PlayerTimeContext       │  │
│  │ (track, isPlaying, queue,    │  │ (currentTime, duration,      │  │
│  │  controls, activeSource)     │  │  buffered)                   │  │
│  └──────────────┬───────────────┘  └──────────────┬───────────────┘  │
│                 │                                 │                  │
│   ┌─────────────┴───────────────┐      250ms HTML5 timeupdate        │
│   │  Single Audio Lock Engine   │      500ms YT poll (visible only)  │
│   │  - playbackRequestIdRef     │                 │                  │
│   │  - stopAllPlayers()         │                 ▼                  │
│   │  - LRU-3 Blob URL Manager   │   ┌────────────────────────────┐   │
│   │  - MediaSession Force Sync  │   │ Isolated Progress Widgets  │   │
│   └──────┬─────────────┬────────┘   │ - MiniPlayerProgress       │   │
│          │             │            │ - DesktopScrubber          │   │
│          ▼             ▼            │ - NowPlayingWaveformSeek   │   │
│  ┌──────────────┐ ┌──────────────┐  │ - PiPProgressBar           │   │
│  │ Native HTML5 │ │ Persistent   │  └────────────────────────────┘   │
│  │ <audio>      │ │ YouTube      │                                   │
│  │ preload=meta │ │ IFrame       │   Views (Library / YT / Playlists)│
│  │ EQ lazy-hook │ │ (0-reload)   │   -> ONLY read PlayerStateContext │
│  └──────────────┘ └──────────────┘   -> Memoized TrackRow (64px GPU) │
└──────────────────────────────────────────────────────────────────────┘
```

### Holat va Komponent Bog‘lanishlari

- **Vaqt va Progress Boshqaruvi**: `<audio>` elementining `timeupdate` hodisasi `250ms` throttle orqali `PlayerTimeContext` ni yangilaydi (trek o‘zgarganda yoki seek qilinganda esa darhol 0ms yangilanadi). YouTube IFrame esa faqat `isPlaying && !document.hidden` holatida `500ms` `setInterval` bilan ishlaydi; hech qanday vaqt polling `requestAnimationFrame` ishlatmaydi.
- **Pleyer Qobig‘i Izolyatsiyasi**: `GlobalPlayerBar`, `NowPlayingOverlay` va `PersistentYouTubeViewport` asosiy tanalari faqat `PlayerStateContext` ga obuna bo‘ladi; ichki progress bar va vaqt raqami komponentlarigina `PlayerTimeContext` ni o‘qiydi.
- **Yagona Audio Qulfi**: Har qanday `playTrack`, `openVideoPlayer`, `setShowYouTubeVideo` yoki navbat sakrashi `playbackRequestIdRef` ni oshiradi, sinxron tarzda `audio.pause()` va `ytPlayer?.pauseVideo()` ni chaqiradi hamda `<audio>` `onPlay` ↔ YouTube `PLAYING` o‘rtasida qat’iy o‘zaro bloklashni bajaradi.
- **Xotira Boshqaruvi**: Mahalliy audio Blob havolalari 3 ta trek bilan cheklangan LRU keshda yuritiladi; 4-trek ochilganda eng eskisi `URL.revokeObjectURL()` orqali bo‘shatiladi va foydalanuvchi faylni o‘chirganda yoki ilova yopilganda qolganlari ham tozalanadi.
- **Tekshiruv**: Barcha o‘zgarishlardan so‘ng TypeScript (`tsc --noEmit`) va production build (`vite build`) xatosiz tekshirilib, server qayta ishga tushiriladi.
