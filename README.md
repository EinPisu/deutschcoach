# DeutschCoach — shaxsiy A2–B2 murabbiy

Windows: ZIPni to'liq oching. Ollama'ni Start orqali oching. start-deutschcoach.bat ni ishga tushiring. Brauzerda http://127.0.0.1:3220 ochiladi. Node.js 20+ va mavjud lokal Ollama kerak. npm install shart emas.

AI uchun oldin yuklangan qwen3-vl:4b-instruct yoki qwen3:4b tanlang. Dastur modelni avtomatik yuklamaydi. AI bo'lmasa, lug'at, kartochkalar, test, grammatik darslar ishlaydi. AI tahlili modelga bog'liq; avtomatik baho rasmiy imtihon bahosi emas. So'z darajalari taxminiy. Mikrofon tugmasini bosish ixtiyoriy: brauzer speech recognition xizmatiga audio uzatishi mumkin. Matnni tekshirib yuboring.

Shaxsiy demo: tarix localStorage'da, faqat shu brauzerda. Telegram, online server va GitHub joylash hali qilinmagan. Server faqat 127.0.0.1'ga bog'langan. Internetga ochmang. API token kerak emas. Bu keyinchalik serverga ko'chirish uchun boshlang'ich versiya, to'liq hosted akkaunt tizimi emas.

## V2 — o‘rganilgan so‘zlar

Yodlangan so‘zlar va iboralar pastdagi bo‘limga o‘tadi. Yangi so‘zlar navbatdan avtomatik chiqadi; mavzu tugaganda Ollama ulangan bo‘lsa yangi so‘zlar so‘raladi, ulanmagan bo‘lsa AI tugmasi keyin ishlatiladi. AI orqali qo‘shilgan lug‘atlar ham mahalliy tarix kabi brauzerda saqlanadi. «Qayta mashq» yodlangan so‘zni yana aktiv ro‘yxatga qaytaradi. V1 tarixini saqlash uchun aynan o‘sha brauzerda 127.0.0.1:3220 manzilini oching.

## Render / Telegram Mini App
1. GitHub repositorydagi bu fayllardan Render Web Service yarating. Free plan: 15 daqiqa ishlatilmasa uxlaydi, ochilganda avtomatik uyg'onadi.
2. Build Command: npm ci; Start Command: npm start; Health Check: /health. Node 20+.
3. Environment (GitHub repositoryda EMAS): HOSTED=1, TELEGRAM_BOT_TOKEN (BotFather), GEMINI_API_KEY (Google AI Studio), GEMINI_MODEL (standart gemini-3.1-flash-lite, o'zgartirish mumkin), OWNER_TELEGRAM_ID (o'zingizning tasdiqlangan Telegram raqam ID), DAILY_AI_LIMIT=40. Limit xotirada, restartda tiklanishi mumkin; providerda xarajat/quotani ham cheklang.
4. Render HTTPS linkini BotFather orqali /setmenubutton (yoki Mini App konfiguratsiyasi) bilan botga ulang. Telegram orqali oching. Agar OWNER_TELEGRAM_ID hali yo'q bo'lsa, token to'g'ri bo'lganda ilova tasdiqlangan IDni ko'rsatadi; IDni Render Environment'ga kiriting va redeploy qiling. Token va API keyni GitHub yoki chatga joylamang.
5. Onlayn AIga faqat server tasdiqlagan owner ID kiradi. Oddiy brauzerda lug'at demo ko'rinishi mumkin, AI ishlamaydi. Telegram CloudStorage mavjud bo'lsa tarix va yodlanganlar sinxronlanadi; bo'lmasa shu Telegram brauzerida localStorage. Tarixni JSON yuklab zaxira qiling. Gemini matn yuborilganida bulutli xizmatdan foydalanadi; maxfiy ma'lumot yozmang. Server va AI xizmatining xarajat/limitlari provayderga bog'liq.
6. Local versiyada HOSTED=1 qo'ymang; Ollama localhost, npm start, 127.0.0.1:3220. Local tajribalar Telegramga avtomatik ulanmaydi.
