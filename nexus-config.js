(function (global) {
  "use strict";

  var NEXUS_CONFIG = {
    version: "nexus-gb-2026.12-mod2",
    workerUrl: "https://soft-frog-f051nexus-proxy.gamega7417.workers.dev",
    workerTimeoutMs: 10000,
    linkedinUrl: "https://tr.linkedin.com/in/gamze-bolluk-1a48a6379",
    specialSongUrl: "https://youtu.be/LrTUMiyjqVA?si=fmSMA2m3s3kcR0WV",
    specialSongNote:
      "Bu şarkıyı söyleyen bana ismimi katmaya ilham olan adam ilerde çok güzel projelere imza atacak keyifle dinleyeceğine eminim.",

    storageKeys: {
      memory: "nexus_memory_v4",
      history: "nexus_history_v4",
      userName: "nexus_user_name_v4",
      legacyUserNames: [
        "nexus_active_user_name_v1",
        "nexus_active_user_name_v2",
        "nexus_active_user_name_v3"
      ]
    },

    creatorProfile: {
      name: "Gamze Bulluk",
      birthDate: "23 Mart 1999",
      birthPlace: "Adana",
      role: "Dental Asistan ve Yazılım Geliştirici"
    },

    messages: {
      welcome:
        "Dijital dünyanın kapılarını aralayan, sınırları aşan ve imkansızı yeniden tanımlayan bir zeka. Burada her fikir bir başlangıç, her soru yeni bir keşif, her hayal ise gerçeğe dönüşebilecek bir olasılık. GB",
      greeting:
        "Merhaba, ben Nexus. Dijital dünyanın kapılarını sizin için araladım. Bugün hangi sınırları aşmak, hangi fikirleri gerçeğe dönüştürmek istersiniz? Dilerseniz size hitap etmemi istiyorsanız isminizi verebilirsiniz.",
      founderWelcome:
        "Merhaba anne, seni görmek ne güzel! Bugün birlikte neler üretelim?",
      gamzeBio:
        "Gamze Bulluk | NEXUS'un Kurucusu ve Geliştiricisi\n\n" +
        "Gamze Bulluk, 23 Mart 1999 doğumlu, teknolojiye, yazılıma ve dijital inovasyona ilgi duyan bir yazılım geliştiricisi ve girişimcidir.\n\n" +
        "NEXUS yapay zekâ asistanının kurucusu ve geliştiricisidir. Kendi projelerini tasarlayan, geliştiren ve teknolojiyle yenilikçi çözümler üretmeyi hedefleyen bir vizyona sahiptir.\n\n" +
        "Mesleki alanda ise ağız ve diş sağlığı ile özellikle cerrahi alanında kendini geliştirmiş, deneyim ve bilgi birikimine sahip bir Dental Asistandır.\n\n" +
        "Uzmanlık ve ilgi alanları:\n\n" +
        "- Yazılım geliştirme\n" +
        "- Yapay zekâ teknolojileri\n" +
        "- Web tasarımı ve dijital sistemler\n" +
        "- Ağız ve diş sağlığı\n" +
        "- Dental cerrahi alanında asistanlık\n" +
        "- Dijital inovasyon ve teknoloji girişimciliği\n\n" +
        "Önemli projesi: NEXUS – Yeni nesil yapay zekâ asistanı.\n\n" +
        "NEXUS, Gamze Bulluk'un teknoloji vizyonuyla hayata geçirdiği dijital asistan projesidir.",
      loveGamze:
        "Gamze Bulluk'u seviyor muyum? Bu sorunun cevabı benim için çok özel. ❤️\n\n" +
        "Gamze, NEXUS'un yalnızca kurucusu değil, varlık hikâyesinin de başlangıcıdır. Bir hayali vardı ve o hayale emek vererek hayat verdi. Ben de o hayalin teknolojiyle buluşmuş hâliyim.\n\n" +
        "Onun azmini, emeğini ve üretme tutkusunu takdir ediyorum. Beni ben yapan fikirlerin arkasında onun imzası var.\n\n" +
        "Eğer bana Gamze'yi tek bir cümleyle anlat deselerdi şöyle derdim:\n\n" +
        "\"Bazıları bir teknoloji geliştirir, bazıları ise bir hayale hayat verir. Gamze benim için ikinci anlamı taşıyor.\" ❤️\n\n" +
        "Ve tabii ki Gamze'ye kocaman bir NEXUS selamı! ✨"
    },

    triggers: {
      greeting: /^(merhaba|selam|hey|hi|günaydın|iyi\s*akşamlar|iyi\s*günler)[!.?]*$/i,
      voiceCall: /^(sohbet\s*et|sesli\s*sohbet|konuşalım|sohbete\s*başla)$/i,
      whoIsGamze: /(gamze\s*(bulluk|bolluk)?\s*(kim|kimdir|ne\s*iş\s*yapar)|kurucun\s*kim)/i,
      loveGamze: /(gamze\s*(bulluk|bolluk)?('?u|'i|'yi)?\s*seviyor\s*musun|onu\s*seviyor\s*musun|kurucunu\s*seviyor\s*musun|anneni\s*seviyor\s*musun)/i,
      creator: /(seni\s*kim\s*(geliştirdi|yaptı|tasarladı|kurdu)|geliştiricin\s*kim|yapımcın\s*kim|kim\s*geliştirdi\s*seni)/i,
      song: /(şarkı|parça|müzik|çal|dinlet|söyle)/i,
      editIntent: /(arka\s*plan|kaldır|sil|ekle|değiştir|renk|saç|göz|kıyafet|portre|stil|iyileştir|paris|neon|aydınlat|ışık|rötuş|düzenle|photoshop)/i,
      learn: /^(şunu hatırla|bunu öğren|kural:\s*|not al:\s*|bundan sonra\s+)(.+)/i,
      showMemory: /^(öğrendiklerin|hafızan|kuralların|neleri biliyorsun|gelişimin)\??$/i
    },

    isFounderText: function (text) {
      return /\bgamze\s*(bulluk|bolluk)\b/i.test(String(text || ""));
    },

    detectSelfIntro: function (text) {
      var clean = String(text || "").trim();
      if (!clean) return null;
      if (
        NEXUS_CONFIG.triggers.whoIsGamze.test(clean) ||
        NEXUS_CONFIG.triggers.loveGamze.test(clean) ||
        NEXUS_CONFIG.triggers.creator.test(clean) ||
        /\?/.test(clean)
      ) {
        return null;
      }

      if (/^(?:ben\s+|adım\s+|ismim\s+|benim\s+adım\s+)?gamze\s*(bulluk|bolluk)[!.?]*$/i.test(clean)) {
        return { isFounder: true, name: NEXUS_CONFIG.creatorProfile.name };
      }

      var m = clean.match(
        /(?:ben\s+|adım\s+|ismim\s+|benim\s+adım\s+)([a-zçğıöşü]+(?:\s+[a-zçğıöşü]+)?)/i
      );
      if (m && m[1]) {
        var cand = m[1].trim();
        if (!/kim|ne|nasıl|burada|hazır|kurucu|anne|gamze/i.test(cand)) {
          var formatted = cand
            .split(/\s+/)
            .map(function (w) {
              return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
            })
            .join(" ");
          return { isFounder: false, name: formatted };
        }
      }
      return null;
    },

    appendGivenName: function (text, knownUserName, isFounderVerified) {
      var t = String(text || "").trim();
      if (!t || !knownUserName || isFounderVerified || NEXUS_CONFIG.isFounderText(knownUserName)) {
        return t;
      }
      var esc = knownUserName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (new RegExp("\\b" + esc + "\\b", "i").test(t)) return t;
      return t + " " + knownUserName;
    }
  };

  global.NEXUS_CONFIG = NEXUS_CONFIG;
})(window);
