# DeutschCoach — shaxsiy A2–B2 murabbiy

Windows: ZIPni to'liq oching. Ollama'ni Start orqali oching. start-deutschcoach.bat ni ishga tushiring. Brauzerda http://127.0.0.1:3220 ochiladi. Node.js 20+ va mavjud lokal Ollama kerak. Birinchi ishga tushirishda npm ci ovoz kutubxonalarini o‘rnatadi (internet kerak). Keyin tayyor fayllar bilan ishlaydi.

AI uchun oldin yuklangan qwen3-vl:4b-instruct yoki qwen3:4b tanlang. Dastur modelni avtomatik yuklamaydi. AI bo'lmasa, lug'at, kartochkalar, test, grammatik darslar ishlaydi. AI tahlili modelga bog'liq; avtomatik baho rasmiy imtihon bahosi emas. So'z darajalari taxminiy. Mikrofon tugmasini bosish ixtiyoriy: brauzer speech recognition xizmatiga audio uzatishi mumkin. Matnni tekshirib yuboring.

Local rejim: tarix localStorage'da, shu brauzerda. HOSTED=1 qo‘ymasangiz server faqat 127.0.0.1'ga bog‘lanadi. Local AI uchun Gemini token kerak emas. Hosted rejim uchun pastdagi Render/Telegram bo‘limiga qarang.

## V2 — o‘rganilgan so‘zlar

Yodlangan so‘zlar va iboralar pastdagi bo‘limga o‘tadi. Yangi so‘zlar navbatdan avtomatik chiqadi; mavzu tugaganda Ollama ulangan bo‘lsa yangi so‘zlar so‘raladi, ulanmagan bo‘lsa AI tugmasi keyin ishlatiladi. AI orqali qo‘shilgan lug‘atlar ham mahalliy tarix kabi brauzerda saqlanadi. «Qayta mashq» yodlangan so‘zni yana aktiv ro‘yxatga qaytaradi. V1 tarixini saqlash uchun aynan o‘sha brauzerda 127.0.0.1:3220 manzilini oching.

## Render / Telegram Mini App
1. GitHub repositorydagi bu fayllardan Render Web Service yarating. Free plan: 15 daqiqa ishlatilmasa uxlaydi, ochilganda avtomatik uyg'onadi.
2. Build Command: npm ci; Start Command: npm start; Health Check: /health. Node 20+.
3. Environment (GitHub repositoryda EMAS): HOSTED=1, TELEGRAM_BOT_TOKEN (BotFather), GEMINI_API_KEY (Google AI Studio), GEMINI_MODEL (standart gemini-3.1-flash-lite, o'zgartirish mumkin), OWNER_TELEGRAM_ID (o'zingizning tasdiqlangan Telegram raqam ID), DAILY_AI_LIMIT=40. Limit xotirada, restartda tiklanishi mumkin; providerda xarajat/quotani ham cheklang.
4. Render HTTPS linkini BotFather orqali /setmenubutton (yoki Mini App konfiguratsiyasi) bilan botga ulang. Telegram orqali oching. Agar OWNER_TELEGRAM_ID hali yo'q bo'lsa, token to'g'ri bo'lganda ilova tasdiqlangan IDni ko'rsatadi; IDni Render Environment'ga kiriting va redeploy qiling. Token va API keyni GitHub yoki chatga joylamang.
5. Onlayn AIga faqat server tasdiqlagan owner ID kiradi. Oddiy brauzerda lug'at demo ko'rinishi mumkin, AI ishlamaydi. Telegram CloudStorage mavjud bo'lsa tarix va yodlanganlar sinxronlanadi; bo'lmasa shu Telegram brauzerida localStorage. Tarixni JSON yuklab zaxira qiling. Gemini matn yuborilganida bulutli xizmatdan foydalanadi; maxfiy ma'lumot yozmang. Server va AI xizmatining xarajat/limitlari provayderga bog'liq.
6. Local versiyada HOSTED=1 qo'ymang; Ollama localhost, npm start, 127.0.0.1:3220. Local tajribalar Telegramga avtomatik ulanmaydi.

## V3 sinov — Mahiru ovozi, 30 qoida va 10 asosiy tushuncha
A2–B2 kartochkalarida ikkala daraja tarjimasi, o‘zbekcha misollar va farq bor. Tushunmadim tugmasi ona tili asoslarini ko‘rsatadi yoki AI orqali avvalgi izohni soddalashtiradi. Nemischa misollar yonidagi karnay alohida de-DE ovozini tanlaydi. Eski yodlanganlar uchun mavjud kalitlar saqlanadi.
Ovoz ixtiyoriy, tugmani bosgandagina ishlaydi. Gapiring Edge (Gapi, CC BY 4.0) o‘zbekcha ayol ovozi warm rejimida qurilmada ishlaydi. Birinchi yuklash taxminan 117 MB model va ONNX runtime; Telegram ichidagi brauzerda qurilma xotirasi va WASM qo‘llovi kerak. O‘qiladigan matn ovoz modeliga mahalliy uzatiladi, internet faqat model fayllari uchun. Nemischa misollar alohida qurilmadagi de-DE TTS ovozida o‘qiladi. TTS ovozi mavjud bo‘lmasa xabar chiqadi.
Model: https://huggingface.co/islomov/gapi-uz-gapiring-v2 (CC BY 4.0). JavaScript Gapiring 0.2.0.
Node: npm ci (voice bundle build qilinadi), npm start. .env va haqiqiy kalitlar GitHub'ga yuklanmasin.

## V3.2 — brauzerga kod bilan kirish va ovozni saqlash
Tasdiqlangan Telegram egasi “Brauzer uchun kod ol” tugmasini bosadi va 8 xonali kodni kompyuterdagi shu Render sayti sahifasida kiritadi. Kod 5 daqiqalik va bir martalik; 5 noto‘g‘ri urinishdan keyin yangi kod kerak. Brauzer sessiyasi xavfsiz HttpOnly cookie orqali ishlaydi, 12 soat yoki server qayta ishga tushguncha. Chiqish tugmasi sessiyani bekor qiladi. Brauzerdagi mashq tarixi shu brauzerda saqlanadi (Telegram bilan avtomatik sinxronlanishi kafolatlanmaydi). Ovoz modeli Web Worker ichida ishlaydi; Cache Storage qo‘llansa model fayllari qurilmada qayta ishlatiladi. Qurilma/xotira tozalansa yoki Telegram cache’ni o‘chirsa qayta yuklash talab qilinishi mumkin.

## V3.3 — nemischa audio va moslashuvchan interfeys
Render Linux x64 build vaqtida tekshirilgan Piper 2023.11.14-2 binari va Kerstin low nemischa modeli yuklanadi, GitHub’da katta binar/model fayli saqlanmaydi. Piper: https://github.com/rhasspy/piper ; Kerstin: https://huggingface.co/rhasspy/piper-voices/tree/main/de/de_DE/kerstin/low (dataset CC0, repository MIT). Faqat tasdiqlangan egaga xizmat qiladi, qo‘shimcha TTS API kaliti shart emas. Windows local rejimida mavjud nemis ovozi zaxira variant. O‘zbekcha iliq Gapiring Edge bilan birga tezroq Gapiring Nano (alohida ayol ovozi, ≈31 MB) tanlash mumkin; har ikkala model Cache Storage orqali saqlanadi, saqlashni qurilma cheklashi mumkin. Telefon menyusi ikki ustun; pastdagi bo‘lim tanlagich istalgan sahifadan tez o‘tishga yordam beradi.
