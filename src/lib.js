/**
 * Sabit seçenek metinleri DOĞRUDAN büyük harfle yazılıyor.
 * CSS text-transform tek başına yeterli değil: native <select> listeleri,
 * bazı Android klavye/kip görünümleri ve pano ile yapıştırılan değerler
 * dönüşümden kaçabiliyordu (ör. "Erkek" görünüyordu). Değerlerin kendisi
 * büyük harf olunca her yerde tutarlı.
 */
/**
 * Türkçe büyük harfe çevirme.
 *
 * DİKKAT: String.prototype.toUpperCase() DİL BİLMEZ ve "i" harfini
 * noktasız "I" yapar:  "dişi" → "DIŞI"  (yanlış!)
 * Türkçede doğrusu:      "dişi" → "DİŞİ"
 * Bu yüzden toLocaleUpperCase('tr-TR') kullanılmalı. Uygulamada büyük
 * harfe çevrilen her metin buradan geçmelidir; "ayırıcı işaret" alanında
 * bu yüzden kullanıcının yazdığı İ/ı/ş bozuluyordu.
 */
export const trUpper = v => String(v ?? '').toLocaleUpperCase('tr-TR')

/**
 * EKRAN görünümü için büyük harf: Türkçe noktalı "İ" yerine küçük "i"
 * gösterir (TAKİP → TAKiP, DİŞİ → DiŞi).
 *
 * Yalnızca görüntü katmanında kullanılır: veriye, kayıtlı değerlere ve
 * regex'lere DOKUNMAZ. Çağrıldığı kapsamda CSS text-transform kapatılmalıdır
 * (bkz. styles.css → "GİRİŞ EKRANI"), yoksa tarayıcı "i"yi yeniden "İ" yapar.
 */
export const dispTr = v => trUpper(v).replace(/İ/g, 'i')

export const SEX = { M: 'ERKEK', F: 'DİŞİ', '?': 'YAVRU' }

export const STATUS = [
  { value: 'damizlik', label: 'DAMIZLIK' },
  { value: 'yavru', label: 'YAVRU' },
  { value: 'bosta', label: 'BOŞTA' },
  { value: 'ucurmalik', label: 'UÇAN KUŞ' },
  { value: 'satildi', label: 'SATILDI' },
  { value: 'kacti', label: 'KAÇTI' },
  { value: 'oldu', label: 'ÖLÜ' }
]

/** Kuşun kayıttan tamamen çıktığı durumlar. Ana listede en altta durur —
 *  hâlâ damızlıkta/yavru/boşta olanlar üstte kalmalı. */
export const GIDE_DURUMLAR = ['satildi', 'kacti', 'oldu']

/** Kaçan güvercinler için geri dönüş bekleme süresi: 3 Gün (72 Saat) */
export const KACTI_GRACE_MS = 3 * 24 * 60 * 60 * 1000

/**
 * Kuşun kaçtığı ama 3 günlük geri dönüş bekleme süresi içinde olup olmadığını kontrol eder.
 * Bu süre zarfında kuşun eş bağı bozulmaz, kümesinden tamamen silinmez ve tek tıkla geri alınabilir.
 */
export function isKactiPending(b) {
  if (!b || b.status !== 'kacti' || b.kactiDefinitive) return false
  if (!b.kactiAt) return false // kactiAt atanmamışsa veya eski kayıtsa kalıcı kaçtı sayılır
  const diff = Date.now() - new Date(b.kactiAt).getTime()
  return diff >= 0 && diff < KACTI_GRACE_MS
}

/** Kaçtı bekleme süresinden kalan saat sayısı (0..72) */
export function kactiRemainingHours(b) {
  if (!b || b.status !== 'kacti' || b.kactiDefinitive) return 0
  if (!b.kactiAt) return 72
  const diff = Date.now() - new Date(b.kactiAt).getTime()
  const left = KACTI_GRACE_MS - diff
  if (left <= 0) return 0
  return Math.max(1, Math.ceil(left / (1000 * 60 * 60)))
}

/** Kaçtı bekleme süresi etiketi (Örn: "3 Gün", "2 gün 5 sa", "18 saat") */
export function kactiRemainingLabel(b) {
  const hours = kactiRemainingHours(b)
  if (hours <= 0) return ''
  if (hours >= 48) {
    const days = Math.ceil(hours / 24)
    return `${days} Gün`
  }
  if (hours >= 24) {
    const days = Math.floor(hours / 24)
    const remH = hours % 24
    return remH > 0 ? `${days} gün ${remH} sa` : `${days} gün`
  }
  return `${hours} saat`
}

export const statusLabel = v => {
  if (v === 'ucurmalik' || v === 'ucan_kumesi') return 'UÇAN KUŞ'
  return (STATUS.find(s => s.value === v) || {}).label || v
}

/** Durumlar Türkçe ALFABETİK sırada. Ekranda her yerde bu liste kullanılır
 *  (kuş formu ve liste filtresi); mantıksal sıralama yalnızca STATUS'un
 *  kendisinde kalır. `sortTr` tanımından sonra çağrılabilmesi için aşağıda
 *  üretiliyor. */
export const statusOptionsAlpha = () => sortTr(STATUS.map(s => s.label))
  .map(label => STATUS.find(s => s.label === label))

/** Durum filtresi seçenekleri: Aktif durumlar (BOŞTA, DAMIZLIK, UÇAN KUŞ, YAVRU)
 *  alfabetik sırada üstte; kayıttan çıkmış durumlar (KAÇTI, ÖLÜ, SATILDI) en altta listelenir. */
export const statusFilterOptions = () => {
  const alpha = statusOptionsAlpha()
  const active = alpha.filter(s => !GIDE_DURUMLAR.includes(s.value))
  const gone = alpha.filter(s => GIDE_DURUMLAR.includes(s.value))
  return [...active, ...gone]
}

/** Kuş listede "kalmış" mı: satıldı/kesin kaçtı/öldü → listenin sonuna.
 *  3 günlük bekleme süresindeki kaçan kuşlar sistemden düşürülmez, eşleri bozulmaz! */
export const isGone = b => {
  if (!b) return false
  if (b.status === 'satildi' || b.status === 'oldu') return true
  if (b.status === 'kacti') {
    return !isKactiPending(b)
  }
  return false
}

/**
 * Kayıtlarımızda OLMAYAN anne/baba için seçilebilen durumlar.
 * Yalnızca bilgi amaçlıdır: bu seçim `sireId`/`damId` bağı kurmaz,
 * dolayısıyla çiftleşme, soy ağacı veya akrabalık hesabı etkilenmez.
 */
export const EXTERNAL_PARENT_STATUS = [
  { value: 'kacti', label: 'KAÇTI' },
  { value: 'satildi', label: 'SATILDI' },
  { value: 'oldu', label: 'ÖLDÜ' }
]

/** Kayıt dışı ebeveyn bilgisini tek satırda gösterir: "KAÇTI - AÇIK SARI BOZALI". */
export const externalParentText = (bird, which) => {
  const raw = which === 'sire' ? bird?.sireOutside : bird?.damOutside
  if (!raw || typeof raw !== 'object') return ''
  const status = (EXTERNAL_PARENT_STATUS.find(s => s.value === raw.status) || {}).label || ''
  const note = String(raw.note || '').trim()
  return [status, note].filter(Boolean).join(' - ')
}

/**
 * Kayıt dışı ebeveyn alanını temizler. Gerçek bir anne/baba seçiliyse
 * (parentId dolu) bilgi alanı tamamen kaldırılır; böylece iki kaynak
 * çakışmaz. Boş durum + boş not da null döner.
 */
export const normalizeExternalParent = (outside, parentId) => {
  if (parentId) return null
  const status = EXTERNAL_PARENT_STATUS.some(s => s.value === outside?.status)
    ? outside.status
    : ''
  const note = trUpper(outside?.note || '').trim()
  if (!status && !note) return null
  return { status, note }
}

export const uid = () =>
  (globalThis.crypto?.randomUUID
    ? crypto.randomUUID()
    : 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2))

export const ringOf = b => {
  if (!b) return '—'
  const c = (b.code || b.leftCode || b.rightCode || '').trim()
  const n = String(b.number ?? '').trim()
  if (c && n) return `${c}-${n}`
  if (c) return c
  if (n) return n
  if (b.name) return b.name
  return `#${(b.id || '').slice(0, 4).toUpperCase()}`
}

/**
 * Tek ayak künyesi yardımcıları.
 *
 * Her ayak KENDİ rengini ve KENDİ numarasını taşır:
 *   sol  → leftCode  + leftNumber  (kuşun geldiği soy / ataları)
 *   sağ  → rightCode + rightNumber (kuşun kendi soyu / verdiği yavrular)
 * Liste kartı ile profil ekranı bu yardımcılarla iki ayrı satır çizer.
 */
export const footCode = (b, foot) =>
  String((foot === 'right' ? b?.rightCode : b?.leftCode) || '').trim()

export const footNumber = (b, foot) =>
  String((foot === 'right' ? b?.rightNumber : b?.leftNumber) ?? '').trim()

/** "BEYAZ KLİPS 05" — kod/numara yoksa yalnızca var olanı döndürür. */
export const footRing = (b, foot) => [footCode(b, foot), footNumber(b, foot)].filter(Boolean).join(' ')

/**
 * Kuş listede hangi ayağın rengiyle görünecek?
 * Kullanıcı profilde seçtiyse o ayak; seçmediyse eskisi gibi sol öncelikli.
 */
export const listFootOf = b =>
  b?.listFoot === 'left' || b?.listFoot === 'right'
    ? b.listFoot
    : (footCode(b, 'left') ? 'left' : (footCode(b, 'right') ? 'right' : ''))

/**
 * Künye metninin rengi: kuşun renginden türetilir.
 *
 * ÖNEMLİ: Bu renkler eskiden KOYU temalar için seçilmiş, çok soluk
 * tonlardı (SİYAH bile açık griydi) — künye "yeşil" görünmüyordu.
 * Şimdi GERÇEK renkler kullanılıyor. Koyu temada SİYAH/BEYAZ gibi koyu
 * ve açık tonlar kaybolmasın diye metin etrafında kontür çizilir
 * (styles.css `.ring`, --ring-outline).
 */
/*
 * ANAHTAR SÖZCÜKLER ASCII İLE YAZILIR: 'SIYAH', 'MAVI' — 'İ' DEĞİL.
 * Neden: kuş verisi trUpper() ile 'SİYAH' (noktalı İ) olur ve
 * toLocaleUpperCase('tr-TR') arama metnini de 'SİYAH' yapar. ASCII
 * anahtar ('SIYAH') noktalı İ ile ASLA eşleşmezdi; SİYAH ve MAVİ
 * künyeleri hiç renklenmez, hep vurgu renginde kalırdı.
 * Bu yüzden eşleştirme `foldTr()` ile iki taraf da normalize edilir.
 */
let globalCodeColors = {}

export const kb = bytes => `${Math.round(bytes / 1024)} KB`

/**
 * Kullanıcının Ayarlar'da tanımladığı özel künye kodu renkleri.
 */
export function setGlobalCodeColors(colors) {
  globalCodeColors = colors || {}
}

const COLOR_WORDS = [
  // Bileşik ve özel tonlar (önce kontrol edilmeli)
  ['ACIK MAVI', '#7dd3fc'],
  ['MAVI ACIK', '#7dd3fc'],
  ['KOYU MAVI', '#1d4ed8'],
  ['MAVI KOYU', '#1d4ed8'],
  ['NEON MAVI', '#06b6d4'],
  ['MAVI NEON', '#06b6d4'],
  ['KARAMEL', '#b58a63'],
  ['SUTLU KAHVERENGI', '#b58a63'],
  ['SUTLU KAHVE', '#b58a63'],
  ['KOYU KAHVERENGI', '#583115'],
  ['KOYU KAHVE', '#583115'],
  ['KAHVERENGI KOYU', '#583115'],
  ['KAHVE KOYU', '#583115'],
  ['ACIK KAHVERENGI', '#b58a63'],
  ['ACIK KAHVE', '#b58a63'],
  ['KAHVERENGI ACIK', '#b58a63'],
  ['KAHVE ACIK', '#b58a63'],
  ['FISTIK YESILI', '#86efac'],
  ['ACIK YESIL', '#86efac'],
  ['YESIL ACIK', '#86efac'],
  ['KOYU YESIL', '#15803d'],
  ['YESIL KOYU', '#15803d'],
  ['NEON YESIL', '#22c55e'],
  ['YESIL NEON', '#22c55e'],
  ['SU YESILI', '#10b981'],
  ['ZUMRUT YESILI', '#047857'],
  ['NEON SARI', '#eab308'],
  ['SARI NEON', '#eab308'],
  ['KOYU SARI', '#b45309'],
  ['SARI KOYU', '#b45309'],
  ['ACIK SARI', '#fef08a'],
  ['SARI ACIK', '#fef08a'],
  ['LIMON', '#facc15'],
  ['KOYU KIRMIZI', '#881337'],
  ['KIRMIZI KOYU', '#881337'],
  ['ACIK KIRMIZI', '#f87171'],
  ['KIRMIZI ACIK', '#f87171'],
  ['BORDO', '#881337'],
  ['NEON TURUNCU', '#f97316'],
  ['TURUNCU NEON', '#f97316'],
  ['KOYU TURUNCU', '#ea580c'],
  ['TURUNCU KOYU', '#ea580c'],
  ['ACIK TURUNCU', '#fed7aa'],
  ['TURUNCU ACIK', '#fed7aa'],
  ['NEON PEMBE', '#ec4899'],
  ['PEMBE NEON', '#ec4899'],
  ['KOYU PEMBE', '#be185d'],
  ['PEMBE KOYU', '#be185d'],
  ['ACIK PEMBE', '#fbcfe8'],
  ['PEMBE ACIK', '#fbcfe8'],
  ['KOYU MOR', '#6b21a8'],
  ['MOR KOYU', '#6b21a8'],
  ['ACIK MOR', '#d8b4fe'],
  ['MOR ACIK', '#d8b4fe'],
  ['LILA', '#c084fc'],
  ['ALTIN', '#eab308'],
  ['BRONZ', '#b45309'],
  ['BAKIR', '#c2410c'],
  ['KAVUNICI', '#fb923c'],
  ['KREM', '#fef3c7'],
  ['HAKI', '#65a30d'],
  ['PETROL', '#0e7490'],
  ['KOYU GRI', '#374151'],
  ['GRI KOYU', '#374151'],
  ['ACIK GRI', '#9ca3af'],
  ['GRI ACIK', '#9ca3af'],

  // Standart tek kelime renkler
  ['BEYAZ', '#f4f7fb'],
  ['SARI', '#f2c744'],
  ['KIRMIZI', '#e8434f'],
  ['PEMBE', '#ec6fae'],
  ['TURUNCU', '#f08a3c'],
  ['TURKUAZ', '#2ec4c9'],
  ['YESIL', '#3fbf5f'],
  ['MAVI', '#4aa3f0'],
  ['GOKYUZU', '#4aa3f0'],
  ['LACIVERT', '#5b63d8'],
  ['MOR', '#a855f7'],
  ['KAHVERENGI', '#8a5a34'],
  ['KAHVE', '#8a5a34'],
  ['BEJ', '#c9a97a'],
  ['GRI', '#6b7280'],
  ['GUMUS', '#aab4c4'],
  ['SIYAH', '#20242c']
]

/**
 * Türkçe harfleri ASCII karşılıklarına indirger ve büyük harfe çevirir.
 * Renk eşleştirmesinin iki tarafı da aynı forma gelmeli, yoksa
 * 'SİYAH' ↔ 'SIYAH' ve 'YEŞİL' ↔ 'YESIL' eşleşmez.
 *
 *   'SİYAH' → 'SIYAH'   'MAVİ' → 'MAVI'   'YEŞİL' → 'YESIL'
 *   'ŞAHİN' → 'SAHIN'   'ÇAKAL' → 'CAKAL'  'ÖZ' → 'OZ'
 */
export const foldTr = s => String(s ?? '')
  .replace(/[İı]/g, i => (i === 'İ' ? 'I' : 'i'))
  .replace(/[ŞşÇçĞğÖöÜü]/g, c => ({
    'Ş': 'S', 'ş': 's', 'Ç': 'C', 'ç': 'c', 'Ğ': 'G',
    'ğ': 'g', 'Ö': 'O', 'ö': 'o', 'Ü': 'U', 'ü': 'u'
  })[c])
  // Türkçe harfler katlandığı için düz toUpperCase yeterli.
  // toLocaleUpperCase('tr-TR') KULLANILMAZ: 'i' harfini yeniden 'İ'
  // yapardı ve 'YESIL' tekrar 'YESİL' olurdu, eşleşme bozulurdu.
  .toUpperCase()

/**
 * Arama ve karşılaştırma için Türkçe-güvenli normalize.
 *
 * foldTr ile aynı harf katlamasını yapar (İ/ı, Ş/ş, Ç/ç, Ğ/ğ, Ö/ö, Ü/ü) ve
 * boşlukları sadeleştirir. Böylece "kırmızı" ile "KIRMIZI", "I" ile "ı"
 * sorunsuz eşleşir. Arama/filtreleme yapan HER yerde bu kullanılmalıdır:
 * tarayıcı dili ne olursa olsun locale-bağımlı toLowerCase()/toUpperCase()
 * Türkçede yanlış eşleşme üretiyordu.
 */
export const trSearch = s => foldTr(s).replace(/\s+/g, ' ').trim()

export const PRIMARY_RING_COLORS = [
  'BEYAZ', 'SARI', 'KIRMIZI', 'MAVİ', 'SİYAH', 'YEŞİL',
  'TURUNCU', 'PEMBE', 'MOR', 'LACİVERT', 'GÜMÜŞ', 'ALTIN'
]

export function ringColor(text) {
  const c = ringMatch(text)
  return c ? c.color : null
}

/**
 * Metindeki tüm renk eşleşmelerini metindeki konumlarına göre sırayla bulur.
 * Uzun ve bileşik renkler (örn. 'ACIK MAVI', 'KOYU YESIL') önce kontrol edilir,
 * böylece içlerindeki tek kelimeler ('MAVI', 'YESIL') hatalı çift eşleşme yapmaz.
 */
export function findColorsInText(text) {
  if (!text) return []
  const t = foldTr(text)

  // Yerleşik genişletilmiş renk sözlüğü (uzun olanlar önce denenir)
  const sortedWords = [...COLOR_WORDS].sort((a, b) => b[0].length - a[0].length)
  const matches = []

  for (const [word, color] of sortedWords) {
    const folded = foldTr(word)
    let pos = 0
    while (true) {
      const idx = t.indexOf(folded, pos)
      if (idx === -1) break
      const start = idx
      const end = idx + folded.length

      // Daha önce bulunan bir eşleşmeyle çakışıyor mu?
      const overlaps = matches.some(m => !(end <= m.start || start >= m.end))
      if (!overlaps) {
        matches.push({ word, color, start, end })
      }
      pos = idx + 1
    }
  }

  // Metindeki geçiş sırasına göre sırala
  matches.sort((a, b) => a.start - b.start)
  return matches
}

/**
 * Eşleşen rengi veya çift renkleri { kelime, color, isDual, ... } olarak döndürür.
 * `kelime` (örn. 'BEYAZ' veya 'SARI-KIRMIZI') tema CSS'ine öznitelik olarak verilir.
 */
export function ringMatch(text) {
  if (!text) return null
  const t = foldTr(text)

  // 0. EN YÜKSEK ÖNCELİK: Kullanıcının ELLE belirlediği renk (settings.codeColors).
  //    Elle atanmış bir renk tam birebir eşleşmede (örn: "KAHVERENGİ KLİPS" veya "BEYAZ-KIRMIZI KLİPS")
  //    veya numara ile devam eden künyelerde (örn: "KAHVERENGİ-12") geçerlidir.
  //    DİKKAT: Tekil bir renk ("KAHVERENGİ"), çift renkli bir kodu ("KAHVERENGİ-LİLA KLİPS") asla tek renk yapamaz!
  {
    const tt = t.replace(/\s+/g, ' ').trim()
    for (const [code, color] of Object.entries(globalCodeColors || {})) {
      if (!color) continue
      const fc = foldTr(code).replace(/\s+/g, ' ').trim()
      if (!fc) continue
      // 1. Tam birebir eşleşme (örn: "KAHVERENGİ KLİPS" === "KAHVERENGİ KLİPS" veya bizzat o koda özel renk verildiyse)
      if (tt === fc || tt === fc + ' KLIPS' || tt + ' KLIPS' === fc) {
        return { kelime: code, color, isDual: false }
      }
      // 2. Numara ile devam eden künye kodları (örn: "KAHVERENGİ 12" veya "KAHVERENGİ-12")
      if (tt.startsWith(fc + ' ') || tt.startsWith(fc + '-')) {
        const remainder = tt.slice(fc.length + 1).trim()
        if (/^\d+/.test(remainder)) {
          return { kelime: code, color, isDual: false }
        }
      }
    }
  }

  // Özel 4 renkli CMYK geçici taşıma slotu: "BOŞ SLOT"
  if (t.includes('BOS SLOT')) {
    return {
      kelime: 'BOŞ SLOT',
      color: '#06b6d4',
      isDual: true,
      isQuad: true,
      colors: ['#06b6d4', '#ec4899', '#facc15', '#18181b']
    }
  }

  // "BEYAZ KIRMIZILARDAN" ve "BEYAZ SARILARDAN" kostüm türü olarak DÜZ BEYAZDIR.
  if (t.includes('BEYAZ KIRMIZILARDAN') || t.includes('BEYAZ SARILARDAN') || t.includes('BEYAZ KIRMIZILAR') || t.includes('BEYAZ SARILAR')) {
    return { kelime: 'BEYAZ', color: '#f4f7fb', isDual: false }
  }

  // 1. Metindeki renk eşleşmelerini bul
  const matches = findColorsInText(text)

  // Farklı renkleri ayıkla
  const uniqueColors = []
  for (const m of matches) {
    if (!uniqueColors.some(u => u.color === m.color)) {
      uniqueColors.push(m)
    }
  }

  // 2a. Üç ve daha fazla renk eşleşmesi (örn: KIRMIZI-SARI-SİYAH)
  if (uniqueColors.length >= 3) {
    const m1 = uniqueColors[0]
    const m2 = uniqueColors[1]
    const m3 = uniqueColors[2]
    return {
      kelime: `${m1.word}-${m2.word}-${m3.word}`,
      color: m1.color,
      isDual: true,
      isTriple: true,
      color1: m1.color,
      color2: m2.color,
      color3: m3.color,
      kelime1: m1.word,
      kelime2: m2.word,
      kelime3: m3.word
    }
  }

  // 2b. Çift renk eşleşmesi (en az iki farklı renk bulundu) -> DAİMA ÇİFT RENK!
  // globalCodeColors içinde tekil renk bulunsa dahi çift rengin ezilmesi engellenir.
  if (uniqueColors.length >= 2) {
    const m1 = uniqueColors[0]
    const m2 = uniqueColors[1]
    return {
      kelime: `${m1.word}-${m2.word}`,
      color: m1.color,
      isDual: true,
      isTriple: false,
      color1: m1.color,
      color2: m2.color,
      kelime1: m1.word,
      kelime2: m2.word
    }
  }

  // 3. Tek renk eşleşmesi (veya aynı rengin tekrarı)
  if (uniqueColors.length === 1) {
    return {
      kelime: matches[0].word,
      color: matches[0].color,
      isDual: false
    }
  }

  return null
}

/**
 * Bir dolgunun üstünde okunacak yazı rengi.
 *
 * SABİT BİR EŞİK KONULMADI: koyu/açık seçimi, iki seçeneğin de KENDİ
 * kontrastı hesaplanıp hangisi yüksekse o seçilir. Sabit eşik (ör. 0.42)
 * orta tonlu renkleri yanlış sınıfa koyuyordu: KIRMIZI, PEMBE, TURUNCU,
 * YEŞİL, MAVİ ve MOR beyaz yazıyla 2.4–4.0 kontrast veriyordu, oysa
 * koyu yazıyla 5–8 veriyorlar.
 */
function inkFor(hex) {
  const v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(x => (x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)))
  const l = 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]
  const koyu = '#12151b'
  const acik = '#ffffff'
  const koyuKontrast = (l + 0.05) / 0.05
  const acikKontrast = 1.05 / (l + 0.05)
  return koyuKontrast >= acikKontrast ? koyu : acik
}

/**
 * Künye rozeti için renk çifti: { dolgu, yazi }.
 *
 * Neden dolgu? Künye rengi kuşun GERÇEK rengidir. Dolgu yaklaşımında renk ZEMİN olur:
 * hiçbir renk hiçbir temada okunmaz olmaz, gerçek rengi tam gösterir.
 *
 * Çift renk (Senaryo A): İki renk tespit edildiğinde zemin linear-gradient(135deg)
 * ile yarı yarıya bölünür. Yazı rengi kontrast garantisi ile ayarlanır.
 */
export function ringChip(text) {
  const m = ringMatch(text)
  if (!m) return null

  if (!m.isDual) {
    return {
      kelime: m.kelime,
      dolgu: m.color,
      yazi: inkFor(m.color),
      isDual: false,
      isDark: inkFor(m.color) === '#ffffff'
    }
  }

  // 4 Renkli CMYK Rozet (BOŞ SLOT)
  if (m.isQuad && Array.isArray(m.colors) && m.colors.length === 4) {
    const [c1, c2, c3, c4] = m.colors
    return {
      kelime: m.kelime,
      isDual: true,
      isQuad: true,
      dolgu: `linear-gradient(135deg, ${c1} 0%, ${c1} 25%, ${c2} 25%, ${c2} 50%, ${c3} 50%, ${c3} 75%, ${c4} 75%, ${c4} 100%)`,
      yazi: '#ffffff',
      textShadow: '0 0 2px #000000, 0 1px 2px #000000, 1px 0 2px #000000, 0 0 4px #000000',
      isDark: true
    }
  }

  // 3 Renkli (Triple) Rozet: Eşit üç dilimli degrade
  if (m.isTriple) {
    let c1 = m.color1
    let c2 = m.color2
    let c3 = m.color3
    if (globalCodeColors && typeof globalCodeColors === 'object') {
      const f1 = foldTr(m.kelime1)
      const f2 = foldTr(m.kelime2)
      const f3 = foldTr(m.kelime3)
      for (const [k, v] of Object.entries(globalCodeColors)) {
        if (!v) continue
        const fk = foldTr(k).replace(/\bKLIPS\b/g, '').trim()
        if (fk === f1) c1 = v
        if (fk === f2) c2 = v
        if (fk === f3) c3 = v
      }
    }
    const ink1 = inkFor(c1)
    const ink2 = inkFor(c2)
    const ink3 = inkFor(c3)

    let yazi = ink1
    let textShadow = undefined

    if (ink1 === ink2 && ink2 === ink3) {
      yazi = ink1
    } else {
      yazi = '#ffffff'
      textShadow = '0 0 2px #000000, 0 1px 2px #000000, 1px 0 2px #000000, 0 0 4px #000000'
    }

    return {
      kelime: m.kelime,
      isDual: true,
      isTriple: true,
      color1: c1,
      color2: c2,
      color3: c3,
      kelime1: m.kelime1,
      kelime2: m.kelime2,
      kelime3: m.kelime3,
      dolgu: `linear-gradient(135deg, ${c1} 0%, ${c1} 33.33%, ${c2} 33.33%, ${c2} 66.66%, ${c3} 66.66%, ${c3} 100%)`,
      yazi,
      textShadow,
      isDark: ink1 === '#ffffff' || ink2 === '#ffffff' || ink3 === '#ffffff'
    }
  }

  let c1 = m.color1
  let c2 = m.color2
  if (globalCodeColors && typeof globalCodeColors === 'object') {
    const f1 = foldTr(m.kelime1)
    const f2 = foldTr(m.kelime2)
    for (const [k, v] of Object.entries(globalCodeColors)) {
      if (!v) continue
      const fk = foldTr(k).replace(/\bKLIPS\b/g, '').trim()
      if (fk === f1) c1 = v
      if (fk === f2) c2 = v
    }
  }
  const ink1 = inkFor(c1)
  const ink2 = inkFor(c2)

  let yazi = ink1
  let textShadow = undefined

  if (ink1 === ink2) {
    // İki renk de açık (örn. SARI + BEYAZ) ya da iki renk de koyu (örn. SİYAH + BORDO)
    yazi = ink1
  } else {
    // Biri açık biri koyu zemin (örn. SİYAH + BEYAZ, SARI + SİYAH, MAVİ + BEYAZ)
    // Beyaz yazı + keskin koyu kenar gölgesi iki yarıda da net okunur
    yazi = '#ffffff'
    textShadow = '0 0 2px #000000, 0 1px 2px #000000, 1px 0 2px #000000'
  }

  return {
    kelime: m.kelime,
    isDual: true,
    color1: c1,
    color2: c2,
    kelime1: m.kelime1,
    kelime2: m.kelime2,
    dolgu: `linear-gradient(135deg, ${c1} 0%, ${c1} 50%, ${c2} 50%, ${c2} 100%)`,
    yazi,
    textShadow,
    isDark: ink1 === '#ffffff' || ink2 === '#ffffff'
  }
}

/**
 * Bir metnin (klips/kod) çift renk olup olmadığını tespit eder.
 */
export function isDualCode(text) {
  if (!text) return false
  const m = ringMatch(text)
  if (m?.isDual) return true
  const matches = findColorsInText(text)
  const uniqueColors = new Set(matches.map(c => c.color))
  return uniqueColors.size >= 2
}

/**
 * Renk adını sıradan bağımsız kanonik ada indirger.
 * Örn: "KOYU YEŞİL" ve "YEŞİL KOYU" -> "KOYU YESIL"
 * "NEON YEŞİL" ve "YEŞİL NEON" -> "NEON YESIL"
 * "AÇIK YEŞİL" ve "YEŞİL AÇIK" -> "ACIK YESIL"
 * "YEŞİL" -> "YESIL"
 */
export function normalizeSingleColorWord(raw) {
  if (!raw) return ''
  const t = foldTr(raw).trim()
  if (!t) return ''

  // 1. Önce ringMatch ile doğrudan bir renk eşleşmesi var mı?
  const m = ringMatch(t)
  if (m && !m.isDual && m.kelime) {
    const k = foldTr(m.kelime).trim()
    if (k === 'YESIL KOYU') return 'KOYU YESIL'
    if (k === 'YESIL NEON') return 'NEON YESIL'
    if (k === 'YESIL ACIK') return 'ACIK YESIL'
    if (k === 'MAVI KOYU') return 'KOYU MAVI'
    if (k === 'MAVI ACIK') return 'ACIK MAVI'
    if (k === 'SARI KOYU') return 'KOYU SARI'
    if (k === 'SARI ACIK') return 'ACIK SARI'
    if (k === 'KIRMIZI KOYU') return 'KOYU KIRMIZI'
    if (k === 'KIRMIZI ACIK') return 'ACIK KIRMIZI'
    if (k === 'TURUNCU KOYU') return 'KOYU TURUNCU'
    if (k === 'TURUNCU ACIK') return 'ACIK TURUNCU'
    if (k === 'PEMBE KOYU') return 'KOYU PEMBE'
    if (k === 'PEMBE ACIK') return 'ACIK PEMBE'
    if (k === 'MOR KOYU') return 'KOYU MOR'
    if (k === 'MOR ACIK') return 'ACIK MOR'
    if (k === 'KAHVE KOYU' || k === 'KAHVERENGI KOYU') return 'KOYU KAHVERENGI'
    if (k === 'KAHVE ACIK' || k === 'KAHVERENGI ACIK') return 'ACIK KAHVERENGI'
    if (k === 'GRI KOYU') return 'KOYU GRI'
    if (k === 'GRI ACIK') return 'ACIK GRI'
    return k
  }

  // 2. Özel niteleyici kontrolleri (KOYU, ACIK, NEON)
  const words = t.split(/\s+/).filter(Boolean)
  if (words.includes('NEON') && words.includes('YESIL')) return 'NEON YESIL'
  if (words.includes('KOYU') && words.includes('YESIL')) return 'KOYU YESIL'
  if (words.includes('ACIK') && words.includes('YESIL')) return 'ACIK YESIL'
  if (words.includes('FISTIK') && words.includes('YESIL')) return 'FISTIK YESILI'
  if (words.includes('SU') && words.includes('YESIL')) return 'SU YESILI'
  if (words.includes('ZUMRUT') && words.includes('YESIL')) return 'ZUMRUT YESILI'
  if (words.includes('YESIL')) return 'YESIL'

  if (words.includes('NEON') && words.includes('SARI')) return 'NEON SARI'
  if (words.includes('KOYU') && words.includes('SARI')) return 'KOYU SARI'
  if (words.includes('ACIK') && words.includes('SARI')) return 'ACIK SARI'
  if (words.includes('SARI')) return 'SARI'

  if (words.includes('NEON') && words.includes('MAVI')) return 'NEON MAVI'
  if (words.includes('KOYU') && words.includes('MAVI')) return 'KOYU MAVI'
  if (words.includes('ACIK') && words.includes('MAVI')) return 'ACIK MAVI'
  if (words.includes('MAVI')) return 'MAVI'

  return t
}

/**
 * Çift renkler için sıradan bağımsız kanonik anahtar üretir.
 * Örn: BEYAZ-PEMBE ile PEMBE-BEYAZ aynı anahtarı (BEYAZ_PEMBE) üretir.
 * BEYAZ-NEON YEŞİL ile BEYAZ-YEŞİL KOYU ise FARKLI anahtarlar üretir.
 */
export function canonicalDualKey(text) {
  if (!text) return ''

  // 1. Önce tire (-) veya eğik çizgi (/) ile parçalara ayrıştır
  const clean = trUpper(text)
    .replace(/\b(KLİPS|KLIPS|BONCUK|HALKA|YÜZÜK|YUZUK)\b/gi, '')
    .trim()

  const rawParts = clean.split(/[-/]+/).map(p => p.trim()).filter(Boolean)
  if (rawParts.length >= 2) {
    const normParts = rawParts.map(normalizeSingleColorWord).filter(Boolean)
    if (normParts.length === rawParts.length) {
      return sortTr(normParts).join('_')
    }
  }

  // 2. Metin içinde renk eşleşmeleri bulunduysa (ringMatch)
  const m = ringMatch(text)
  if (m?.isTriple && m.kelime1 && m.kelime2 && m.kelime3) {
    const c1 = normalizeSingleColorWord(m.kelime1)
    const c2 = normalizeSingleColorWord(m.kelime2)
    const c3 = normalizeSingleColorWord(m.kelime3)
    return sortTr([c1, c2, c3]).join('_')
  }
  if (m?.isDual && m.kelime1 && m.kelime2) {
    const c1 = normalizeSingleColorWord(m.kelime1)
    const c2 = normalizeSingleColorWord(m.kelime2)
    return sortTr([c1, c2]).join('_')
  }

  const parts = clean.split(/[-/ ]+/).map(p => p.trim()).filter(Boolean)
  if (parts.length >= 2) {
    const normParts = parts.map(normalizeSingleColorWord).filter(Boolean)
    if (normParts.length >= 2) {
      return sortTr(normParts).join('_')
    }
  }
  return clean
}

/**
 * Bir çift renk kodunun mevcut listede (birebir veya ters sıra) olup olmadığını denetler.
 * @returns {{ existing: string, isExact: boolean } | null}
 */
export function findDualColorDuplicate(candidate, existingList) {
  if (!candidate || !existingList || !existingList.length) return null
  const candKey = canonicalDualKey(candidate)
  if (!candKey) return null

  for (const existing of existingList) {
    if (!existing) continue
    const existKey = canonicalDualKey(existing)
    if (candKey === existKey) {
      const isExact = trUpper(candidate.trim()) === trUpper(existing.trim())
      return { existing, isExact }
    }
  }
  return null
}

/**
 * Bir listedeki tüm mükerrer (düz veya ters sıra) çift renkleri tespit eder.
 * @param {Array<string>} list - Kontrol edilecek klips listesi
 * @param {Function} [isDifferentCoopsFn] - İki kodun farklı kümeslerde olup olmadığını belirten fonksiyon.
 * Farklı kümeslerde olan kodlar mükerrer sayılmaz.
 */
export function findDuplicateDualCodesInList(list, isDifferentCoopsFn = null) {
  if (!Array.isArray(list)) return []
  const seen = []
  const duplicates = []
  for (const item of list) {
    const raw = String(item || '').trim()
    if (!raw) continue
    const key = canonicalDualKey(raw)
    if (!key) continue

    const matching = seen.filter(s => s.key === key)
    if (matching.length === 0) {
      seen.push({ raw, key })
      continue
    }

    let isDuplicate = false
    let conflictingExisting = matching[0].raw

    for (const m of matching) {
      if (trUpper(raw) === trUpper(m.raw)) {
        isDuplicate = true
        conflictingExisting = m.raw
        break
      }
      // Farklı kümesler kuralı: Eğer iki kod farklı kümeslerdeyse mükerrer sayılmaz!
      if (typeof isDifferentCoopsFn === 'function' && isDifferentCoopsFn(raw, m.raw)) {
        continue
      }
      isDuplicate = true
      conflictingExisting = m.raw
      break
    }

    if (isDuplicate) {
      duplicates.push({ current: raw, existing: conflictingExisting })
    } else {
      seen.push({ raw, key })
    }
  }
  return duplicates
}

export const DEFAULT_MED_CATEGORIES = [
  'GÖZ SULANMASI',
  'HIRILTI',
  'KANAT TUTULMASI',
  'KURSAK MANTARI',
  'SALMONELLA / SALLABAŞ',
  'ÇİÇEK HASTALIĞI',
  'TRİKOMANAS (PAMUK)',
  'KOKSİDİYOZ',
  'İSHAL / E.COLİ',
  'İÇ & DIŞ PARAZİT',
  'VİTAMİN & ENERJİ'
]

/**
 * İlaç kaydının verilen kategoriyle eşleşip eşleşmediğini denetler.
 * Hem ilaca doğrudan atanmış kategorileri (m.categories) hem de
 * ne işe yaradığı (m.purpose), adı (m.name) ve etken maddesini (m.activeIngredient)
 * akıllı Türkçe aramayla kontrol eder.
 */
export function matchMedicationCategory(med, category) {
  if (!med || !category) return false
  // Katlanmış karşılaştırma (trSearch): "GÖZ" ile "GOZ", "İ" ile "I"
  // aynı harftir; trUpper kullanılsa noktasız yazılmış eski kayıtlar
  // bulunamazdı.
  const targetCat = trSearch(category)
  if (!targetCat) return false

  // 1. Doğrudan atanmış kategori listesi kontrolü
  if (Array.isArray(med.categories)) {
    if (med.categories.some(c => trSearch(c) === targetCat)) {
      return true
    }
  }

  // 2. Metin içinde akıllı eşleşme (göz sulanması, hırıltı, kanat tutulması vb.)
  const combined = [med.name, med.purpose, med.activeIngredient, med.dosage, med.alternative, med.pharmacyAlternative]
    .filter(Boolean)
    .join(' ')
  const combFolded = trSearch(combined)

  if (combFolded.includes(targetCat)) return true

  // Kelime bazlı alt arama (örn: "GÖZ SULANMASI" için hem "GÖZ" hem "SULANMA" geçiyor mu)
  const words = targetCat.split(/[\s/&+-]+/).map(w => w.trim()).filter(w => w.length >= 3)
  if (words.length > 1) {
    const allWordsMatch = words.every(w => combFolded.includes(w))
    if (allWordsMatch) return true
  }

  return false
}

export function fmtDate(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (isNaN(d)) return iso
  return d.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export const byId = (birds, id) => birds.find(b => b.id === id) || null

/**
 * Türkçe alfabetik sıralama.
 * Künye kodları ve cinsler karışık girildiğinde listeyi okunur
 * hale getirmek için kullanılır (a, b, c, ç, d…).
 */
export const sortTr = list =>
  [...list].sort((a, b) => String(a).localeCompare(String(b), 'tr', { sensitivity: 'base' }))

export const parentsOf = (birds, b) => ({
  sire: byId(birds, b?.sireId),
  dam: byId(birds, b?.damId)
})

export function childrenOf(birds, b) {
  if (!b) return []
  return birds.filter(x => x.sireId === b.id || x.damId === b.id)
}

export function siblingsOf(birds, b) {
  if (!b) return []
  // Anne/baba bilinmiyorsa kardeşlik kurulamaz. Aynı anda boş bir alan
  // karşılaştırılırsa (undefined === undefined) ailesi olmayan her kuş
  // kardeş gibi görünür.
  const sire = b.sireId || null
  const dam = b.damId || null
  if (!sire && !dam) return []
  return birds.filter(x => {
    if (x.id === b.id) return false
    const xs = x.sireId || null
    const xd = x.damId || null
    return Boolean((sire && xs === sire) || (dam && xd === dam))
  })
}

/* ------------------------------------------------------------- eş / çiftleşme
 *
 * Kural: bir kuşun EN FAZLA BİR mevcut eşi olur. Daha önce eş olmuş
 * kuşlar "eski eş" olarak ayrı listede tutulur ve aynı kuş ikinci kez
 * eklenemez.
 *
 * `durum` alanı: 'simdi' (varsayılan) | 'eski'
 * Eski kayıtlarda alan yok; okunurken 'simdi' sayılır (aşağıda).
 */

export const DURUM_SIMDI = 'simdi'
export const DURUM_ESKI = 'eski'

/** Alan yoksa eski kayıtlar "simdi" sayılır. */
export const pairingDurum = p => (p && p.durum === DURUM_ESKI ? DURUM_ESKI : DURUM_SIMDI)

export const isFormer = p => pairingDurum(p) === DURUM_ESKI

/** Eşleşme kaydının bu kuşla ilgili tarafındaki eş. */
export function mateIdOf(pairing, bird) {
  if (!pairing || !bird) return null
  return pairing.maleId === bird.id ? pairing.femaleId : pairing.femaleId === bird.id ? pairing.maleId : null
}

/**
 * Kuşun halihazırdaki mevcut (durum: 'simdi') eşinin kimliğini döner.
 * Eşlerden biri satılmış, kaçmış veya ölmüşse (isGone) aktif eş sayılmaz.
 */
export function currentMateIdOf(pairings, bird, birds = null) {
  if (!pairings || !bird) return null
  const birdId = typeof bird === 'string' ? bird : bird.id
  if (!birdId) return null
  const p = (pairings || []).find(x => !isFormer(x) && (x.maleId === birdId || x.femaleId === birdId))
  if (!p) return null
  const otherId = p.maleId === birdId ? p.femaleId : p.maleId
  if (!otherId) return null
  if (birds && Array.isArray(birds)) {
    const other = birds.find(b => b.id === otherId)
    if (!other || isGone(other)) return null
  }
  return otherId
}

/**
 * Bir kuşa yuvalık veya çifthane numarası atandığında varsa hazırda eşi
 * ve durumu 'yavru' olan yavrularını da aynı yuvaya taşımak için güncellenecek
 * kuş listesini üretir.
 *
 * @param {Object} bird - Yuvalık numarası atanan kuş
 * @param {Object} db - { birds, pairings }
 * @returns {Array<Object>} Güncellenecek eş ve yavru kuş nesneleri
 */
export function getAffectedFamilyBirdsForNest(bird, db) {
  if (!bird || !bird.id || !db) return []

  const nestNo = String(bird.nestNo || '').trim()
  const nestNo2 = String(bird.nestNo2 || '').trim()
  const cifthaneNo = String(bird.cifthaneNo || '').trim()

  // Kuşun herhangi bir yuvalık veya çifthane no'su yoksa taşıma yapılmaz
  if (!nestNo && !nestNo2 && !cifthaneNo) return []

  const pairings = db.pairings || []
  const birds = db.birds || []

  // 1. Hazırda mevcut eşi bul
  const mateId = currentMateIdOf(pairings, bird)
  const mate = mateId ? birds.find(b => b.id === mateId) : null

  const affected = []

  // Eşin yuvalık/çifthane numarası farklıysa güncellemeye al (YALNIZCA aynı kümestelerse)
  const sameCoopMate = mate && (!bird.coopId || !mate.coopId || bird.coopId === mate.coopId)
  if (sameCoopMate && !isGone(mate)) {
    const mateNest = String(mate.nestNo || '').trim()
    const mateNest2 = String(mate.nestNo2 || '').trim()
    const mateCifthane = String(mate.cifthaneNo || '').trim()
    const needsNest = nestNo && mateNest !== nestNo
    const needsNest2 = nestNo2 && mateNest2 !== nestNo2
    const needsCifthane = cifthaneNo && mateCifthane !== cifthaneNo
    if (needsNest || needsNest2 || needsCifthane) {
      affected.push({
        ...mate,
        ...(nestNo ? { nestNo } : {}),
        ...(nestNo2 ? { nestNo2 } : {}),
        ...(cifthaneNo ? { cifthaneNo } : {}),
        updatedAt: new Date().toISOString()
      })
    }
  }

  // 2. Durumu 'yavru' olan yavruları bul (SADECE 1. Yuva No / Çifthane No için taşınır;
  // 2. Yuva No yeni kuluçka için olduğundan mevcut büyüyen yavrular 1. yuvada kalır!)
  if (nestNo || cifthaneNo) {
    for (const b of birds) {
      if (b.id === bird.id || (mateId && b.id === mateId)) continue
      if (isGone(b)) continue

      // Yalnızca durumu yavru olanlar!
      if (b.status !== 'yavru') continue

      // KURAL 1: Yavru ebeveynle KESİNLİKLE AYNI KÜMESTE olmalıdır!
      // Başka kümesteki yavrular anne/babanın yuvasından etkilenemez.
      if (b.coopId !== bird.coopId) continue

      // KURAL 2: Eğer kuşun mevcut bir eşi varsa (mateId), yavru bu İKİ KUŞUN ORTAK YAVRUSU olmalıdır!
      // Eski eşlerden olan veya başka babadan/anneden olan yavrular yeni eşin yuvasına BAĞLANMAZ!
      const isCoupleChick = mateId
        ? ((b.sireId === bird.id && b.damId === mateId) || (b.damId === bird.id && b.sireId === mateId))
        : (b.sireId === bird.id || b.damId === bird.id)

      const isFosterChick = (b.fosterParentId === bird.id || (mateId && b.fosterParentId === mateId))

      // Eğer öz yavru başka bir çifte emanet (foster) verilmişse onun yuvası bakıcısına aittir, buraya taşınmaz
      if (isCoupleChick && b.fosterParentId && b.fosterParentId !== bird.id && b.fosterParentId !== mateId) {
        continue
      }

      if (isCoupleChick || isFosterChick) {
        const bNest = String(b.nestNo || '').trim()
        const bCifthane = String(b.cifthaneNo || '').trim()
        const needsNest = nestNo && bNest !== nestNo
        const needsCifthane = cifthaneNo && bCifthane !== cifthaneNo
        if (needsNest || needsCifthane) {
          affected.push({
            ...b,
            ...(nestNo ? { nestNo } : {}),
            ...(cifthaneNo ? { cifthaneNo } : {}),
            updatedAt: new Date().toISOString()
          })
        }
      }
    }
  }

  return affected
}

/** Kuşun çiftleşme kayıtları: { simdi: [...], eski: [...] }
 * Eşi satılmış, kaçmış veya ölmüş olan kayıtlar otomatik olarak 'eski' eş konumuna geçer.
 */
export function matesOf(pairings, bird, birds = null) {
  const simdi = []
  const rawEski = []
  for (const p of pairings || []) {
    if (!bird || (p.maleId !== bird.id && p.femaleId !== bird.id)) continue
    const otherId = mateIdOf(p, bird)
    const other = (birds && Array.isArray(birds) && otherId) ? birds.find(b => b.id === otherId) : null
    const otherGone = other ? isGone(other) : false

    if (isFormer(p) || otherGone) {
      rawEski.push(p)
    } else {
      simdi.push(p)
    }
  }

  // Kuşun mevcut eşleri
  const currentMateIds = new Set(simdi.map(p => mateIdOf(p, bird)).filter(Boolean))

  // Eski eşler tekilleştirilir: aynı eş ikinci kez listelenmez;
  // mevcut eş asla eski eşler listesinde görünmez; mükerrer kopyaların yavruları ve notları birleştirilir.
  const eski = []
  const eskiMap = new Map()

  for (const p of rawEski) {
    const mateId = mateIdOf(p, bird)
    if (!mateId || currentMateIds.has(mateId)) continue

    if (eskiMap.has(mateId)) {
      const existing = eskiMap.get(mateId)
      existing.chickIds = [...new Set([...(existing.chickIds || []), ...(p.chickIds || [])])]
      if (p.notes && !existing.notes?.includes(p.notes)) {
        existing.notes = existing.notes ? `${existing.notes} · ${p.notes}` : p.notes
      }
    } else {
      const copy = { ...p, chickIds: [...(p.chickIds || [])] }
      eskiMap.set(mateId, copy)
      eski.push(copy)
    }
  }

  return { simdi, eski }
}

/** Bu kuşla hiç eşleşmemiş olması gereken karşı cins kuşlar.
 *  Hem mevcut eş hem eski eşler listeden düşer; aynı kuş iki kez
 *  eklenemez.
 *
 *  NOT: Arayüz şu anda aday listesini bileşen içinde kuruyor; bu işlev
 *  kuralların TEK kaynağı olarak testlerde sınanıyor. Bileşenler
 *  kombine edilirse buraya yönlendirilmeli. */
export function mateCandidatesFor(birds, pairings, bird) {
  if (!bird || !bird.sex) return birds.filter(b => b.id !== bird.id && !isGone(b))
  const wantSex = bird.sex === 'M' ? 'F' : 'M'
  const taken = new Set()
  for (const p of pairings || []) {
    if (p.maleId === bird.id || p.femaleId === bird.id) {
      const other = mateIdOf(p, bird)
      if (other) taken.add(other)
    }
  }
  return birds.filter(
    b => b.id !== bird.id && b.sex === wantSex && !isGone(b) && !taken.has(b.id)
  )
}

/** Wright katsayısı ile iki kuşun ortak atadan gelen yakınlık oranı. */
export function relationshipCoefficient(birds, a, b, depth = 4) {
  if (!a || !b || a.id === b.id) return 0
  if (a.sex === b.sex && a.sex) return 0
  // Her atanın EN KISA neslini tut. Eski kod ilk bulunan yolu (en kısa
  // olmayabilir) sabitliyordu; bir ata hem dede hem büyük-dede ise yanlış
  // nesille hesap ediliyordu. Gevşetmeli (relaxation) dolaşma en küçük nesli
  // bulur ve döngülü soyağacında da sonsuz döngüye girmez.
  const ancestors = (bird) => {
    const gen = new Map()
    const queue = [[bird, 0]]
    while (queue.length) {
      const [node, g] = queue.shift()
      if (!node || g > depth) continue
      const prev = gen.get(node.id)
      if (prev !== undefined && prev <= g) continue
      gen.set(node.id, g)
      queue.push([byId(birds, node.sireId), g + 1])
      queue.push([byId(birds, node.damId), g + 1])
    }
    return gen
  }
  const A = ancestors(a)
  const B = ancestors(b)
  let sum = 0
  for (const [id, gen] of A) {
    if (!B.has(id)) continue
    sum += Math.pow(0.5, gen + B.get(id) + 1)
  }
  return Math.min(1, sum)
}

export const kinshipPct = v => `${(v * 100).toFixed(1).replace('.', ',')}%`

/**
 * `to` kuşunun `from` kuşuna göre AKRABA bağını Türkçe ve BÜYÜK HARF
 * etiket olarak döndürür. Akrabalık yoksa boş dize verir.
 *
 * Eş seçimi listelerinde kullanılır: BEYAZ KLİPS-GC'nin BEYAZ KLİPS-01'e
 * annesi olduğu biliniyorsa, seçim kutusunda "ANNESİ" yazmalı — kuşçu
 * soy bağını seçim anında görsün, eşleştirdikten sonra değil.
 *
 * Tanınan bağlar (yakınlığa göre): anne/baba, yavru, kardeş, dede/nine,
 * amca/teyze, torun, torunun çocuğu.
 */
/**
 * Kuş listesindeki sıralama.
 *
 * 1) SATILDI / KAÇTI / ÖLÜ kuşlar EN SONA. Bu kuşlar kayıttan çıkmış
 *    arşiv kayıtlarıdır; GC olsalar bile listenin dibine giderler.
 * 2) Künye KODUNA göre gruplanır; kodlar Türkçe alfabetik.
 * 3) Aynı kodun İÇİNDE "GC" numaralı kuşlar başa gelir — onlar o kodun
 *    anne/babasıdır. Yani BEYAZ KLİPS-GC, BEYAZ KLİPS-01'in üstünde,
 *    PEMBE KLİPS-GC ise kendi grubunun başında durur (tüm GC'ler
 *    birbirine karışmaz).
 * 4) Numara doğal sırayla: 01, 02, 10 (10, 2'den sonra gelir).
 * 5) Son eşitlikte cinsiyet.
 */
export function isEmptySlotKlips(code) {
  return trSearch(code || '').includes('BOS SLOT')
}

export function isTripleKlipsCode(code) {
  const c = String(code || '').trim()
  if (!c) return false
  return Boolean(ringMatch(c)?.isTriple) || trSearch(c).includes('KIRMIZI SARI SIYAH')
}

export function compareBirds(a, b) {
  // 1) giden kuşlar her zaman en sonda
  const ai = isGone(a) ? 1 : 0
  const bi = isGone(b) ? 1 : 0
  if (ai !== bi) return ai - bi

  // 2) BOŞ SLOT klips sıralamasında en altta (3 renklilerden de sonra)
  const ae = isEmptySlotKlips(a.code) ? 1 : 0
  const be = isEmptySlotKlips(b.code) ? 1 : 0
  if (ae !== be) return ae - be

  // 3) 3 renkli klipsler (örn. KIRMIZI-SARI-SİYAH) diğer klipslerden sonra, en altta
  const at = isTripleKlipsCode(a.code) ? 1 : 0
  const bt = isTripleKlipsCode(b.code) ? 1 : 0
  if (at !== bt) return at - bt

  // 3) kod grubu: tüm GC'ler değil, her kod kendi içinde sıralanır
  const ac = String(a.code || '').trim().toLocaleUpperCase('tr-TR')
  const bc = String(b.code || '').trim().toLocaleUpperCase('tr-TR')
  if (ac !== bc) return ac.localeCompare(bc, 'tr', { sensitivity: 'base' })

  // 3) aynı kod içinde ANNE / BABA / GC başa
  const isParentTag = s => {
    const u = String(s ?? '').trim().toLocaleUpperCase('tr-TR')
    return u === 'GC' || u === 'ANNE' || u === 'BABA'
  }
  const ag = isParentTag(a.number) ? 0 : 1
  const bg = isParentTag(b.number) ? 0 : 1
  if (ag !== bg) return ag - bg

  // 4) numara doğal sıra, sonra cinsiyet (önce DİŞİ, sonra ERKEK).
  const sexRank = (x) => (x === 'F' ? 0 : x === 'M' ? 1 : 2)
  return (
    String(a.number ?? '').localeCompare(String(b.number ?? ''), 'tr', { numeric: true, sensitivity: 'base' }) ||
    (sexRank(a.sex ?? '') - sexRank(b.sex ?? ''))
  )
}

/**
 * Baba/anne seçim listesi sıralaması.
 *
 * Varsayılan kural `compareBirds` ile aynı: kod grubu → grup içinde GC →
 * numara → cinsiyet. Ama kuşun KÜNYE KODU seçildiğinde, o kodun GC
 * kuşları listenin EN ÜSTÜNE taşınır.
 *
 * Gerekçe: MOR KLİPS-01..05'in anne/babası MOR KLİPS GC'dir. Yeni bir
 * MOR KLİPS kaydederken anne/baba listesinde aşağı kaydırmak gerekmesin.
 * `tercihEdilenKod` verilirse o kodun GC'leri öne çıkar; verilmezse
 * sıralama compareBirds ile birebir aynıdır.
 */
/**
 * Baba/anne seçim listesi karşılaştırıcısı (Array#sort için).
 *
 * Varsayılan kural `compareBirds` ile aynı: kod grubu → grup içinde GC →
 * numara → cinsiyet. Ama kuşun KÜNYE KODU seçildiğinde, o kodun GC
 * kuşları listenin EN ÜSTÜNE taşınır.
 *
 * Gerekçe: MOR KLİPS-01..05'in anne/babası MOR KLİPS GC'dir. Yeni bir
 * MOR KLİPS kaydederken anne/baba listesinde aşağı kaydırmak gerekmesin.
 * `tercihEdilenKod` boşsa sıralama compareBirds ile birebir aynıdır.
 */
export function parentCompare(tercihEdilenKod) {
  const hedefler = (Array.isArray(tercihEdilenKod) ? tercihEdilenKod : [tercihEdilenKod])
    .filter(Boolean)
    .map(k => String(k).trim().toLocaleUpperCase('tr-TR'))

  // Normalize edilmiş hedef isimleri ve renkleri (örn. "MAVİ-YEŞİL KLİPS" -> "MAVİ YEŞİL")
  const cleanNorm = s => String(s || '')
    .toLocaleUpperCase('tr-TR')
    .replace(/\b(KLİPS|KLIPS|BONCUK|HALKA|MARKA)\b/gi, '')
    .replace(/[\s-]+/g, ' ')
    .trim()

  const hedefNorms = hedefler.map(cleanNorm).filter(Boolean)
  const hedefColors = hedefler.map(h => ringMatch(h)?.kelime).filter(Boolean)

  const oncelik = (x) => {
    if (!x || !hedefler.length) return 9

    // Kuşun tüm olası kodları (sol ayak, sağ ayak, ana kod, tireli parçalar)
    const rawCodes = [
      x.code,
      x.leftCode,
      x.rightCode,
      x.code && x.code.includes('-') ? x.code.slice(0, x.code.lastIndexOf('-')).trim() : null,
      x.leftCode && x.leftCode.includes('-') ? x.leftCode.slice(0, x.leftCode.lastIndexOf('-')).trim() : null,
      x.rightCode && x.rightCode.includes('-') ? x.rightCode.slice(0, x.rightCode.lastIndexOf('-')).trim() : null
    ].filter(Boolean).map(c => String(c).trim().toLocaleUpperCase('tr-TR'))

    const rawNorms = rawCodes.map(cleanNorm).filter(Boolean)

    // 1. TAM EŞLEŞME: Kod veya normalize renk birebir aynı mı? (örn. MAVİ YEŞİL === MAVİ YEŞİL)
    const isExact = rawCodes.some(c => hedefler.includes(c)) ||
      rawNorms.some(cn => hedefNorms.includes(cn))

    // 2. KISMİ EŞLEŞME: Sadece ön renk veya tek parça tutuyor mu? (örn. MAVİ TURUNCU ile MAVİ YEŞİL)
    const isPartial = !isExact && (
      rawNorms.some(cn => hedefNorms.some(hn => cn && hn && (cn.startsWith(hn) || hn.startsWith(cn)))) ||
      rawCodes.some(c => {
        const cColor = ringMatch(c)?.kelime
        return cColor && hedefColors.includes(cColor)
      })
    )

    // Kuşun tüm olası numaraları (sol numara, sağ numara, numara, tireli parçalar)
    const xNums = [
      x.number,
      x.leftNumber,
      x.rightNumber,
      x.code && x.code.includes('-') ? x.code.slice(x.code.lastIndexOf('-') + 1).trim() : null,
      x.leftCode && x.leftCode.includes('-') ? x.leftCode.slice(x.leftCode.lastIndexOf('-') + 1).trim() : null,
      x.rightCode && x.rightCode.includes('-') ? x.rightCode.slice(x.rightCode.lastIndexOf('-') + 1).trim() : null
    ].filter(Boolean).map(n => String(n).trim().toLocaleUpperCase('tr-TR'))

    // GC / ANNE / BABA damızlık kontrolü: numara, kod, ad veya ringOf içinde ebeveyn etiketi geçenler
    const isGC = xNums.some(n => n === 'GC' || n.includes('GC') || n === 'ANNE' || n === 'BABA') ||
      (x.name && /\b(GC|ANNE|BABA)\b/i.test(x.name)) ||
      (x.code && /\b(GC|ANNE|BABA)\b/i.test(x.code)) ||
      (x.leftCode && /\b(GC|ANNE|BABA)\b/i.test(x.leftCode)) ||
      (x.rightCode && /\b(GC|ANNE|BABA)\b/i.test(x.rightCode)) ||
      (typeof ringOf === 'function' && /\b(GC|ANNE|BABA)\b/i.test(ringOf(x)))

    // Kademeli Öncelik (Yalnızca GC damızlıklar en üste taşınır; GC olmayanlar normal sırada kalır):
    // 0: TAM EŞLEŞEN GC DAMIZLIKLAR (örn. MAVİ-YEŞİL GC)
    // 1: Kısmi eşleşen GC damızlıklar (örn. MAVİ-TURUNCU GC)
    // 9: Diğer tüm kuşlar (normal compareBirds sırasına göre dizilir)
    if (isExact && isGC) return 0
    if (isPartial && isGC) return 1
    return 9
  }

  return (a, b) => {
    const f = oncelik(a) - oncelik(b)
    return f !== 0 ? f : compareBirds(a, b)
  }
}

export function relationLabel(birds, from, to, depth = 4) {
  if (!from || !to || from.id === to.id) return ''
  const down = (bird, gen, out = new Set()) => {
    if (!bird || gen > depth) return out
    for (const c of childrenOf(birds, bird)) {
      if (out.has(c.id)) continue
      out.add(c.id)
      down(c, gen + 1, out)
    }
    return out
  }

  const sire = byId(birds, from.sireId)
  const dam = byId(birds, from.damId)
  if (to.id === sire?.id) return 'BABASI'
  if (to.id === dam?.id) return 'ANNESİ'
  if (childrenOf(birds, from).some(c => c.id === to.id)) return 'YAVRUSU'

  // Kardeş: aynı baba veya aynı anne (her iki taraf bilinmeli).
  const fs = from.sireId || null
  const fd = from.damId || null
  const ts = to.sireId || null
  const td = to.damId || null
  if ((fs && fs === ts) || (fd && fd === td)) return 'KARDEŞİ'

  // DEDE VE NİNELER (2. Nesil kan bağı)
  if (sire && byId(birds, sire.sireId)?.id === to.id) return 'BABASININ BABASI'
  if (sire && byId(birds, sire.damId)?.id === to.id) return 'BABASININ ANNESİ'
  if (dam && byId(birds, dam.sireId)?.id === to.id) return 'ANNESİNİN BABASI'
  if (dam && byId(birds, dam.damId)?.id === to.id) return 'ANNESİNİN ANNESİ'

  // TORUNLAR
  const kids = down(from)
  if (kids.has(to.id)) return 'TORUNU'
  for (const k of birds.filter(b => kids.has(b.id))) {
    if (down(k).has(to.id)) return 'TORUNUNUN ÇOCUĞU'
  }
  return ''
}

/** İki kuşun daha önce ortak yavrusu olup olmadığını döner (akrabalık değil, eski/mevcut eşlik göstergesidir). */
export function sharedOffspring(birds, a, b) {
  if (!a || !b) return []
  return (birds || []).filter(c =>
    (c.sireId === a.id && c.damId === b.id) ||
    (c.sireId === b.id && c.damId === a.id)
  )
}

export function collectOffspring(birds, bird, out = [], seen = new Set()) {
  if (!bird || seen.has(bird.id)) return out
  seen.add(bird.id)
  for (const c of childrenOf(birds, bird)) {
    if (seen.has(c.id)) continue
    out.push(c)
    collectOffspring(birds, c, out, seen)
  }
  return out
}

/** Tarihe gün ekler (YYYY-MM-DD döner). */
export function addDays(dateStr, n) {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return ''
  d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}

/** İki tarih arasındaki gün farkı (A - B). */
export function diffDays(dateA, dateB) {
  if (!dateA || !dateB) return 0
  const a = new Date(dateA)
  const b = new Date(dateB)
  const diffTime = a.getTime() - b.getTime()
  return Math.round(diffTime / (1000 * 60 * 60 * 24))
}

/** Bugünün tarihi (YYYY-MM-DD), YEREL saat dilimine göre. */
export function todayIso() {
  // toISOString() UTC döner. Türkiye UTC+3 olduğu için gece 00:00–03:00
  // arasında "bugün" hâlâ DÜN görünüyordu; geri sayımlar, varsayılan
  // tarihler ve bildirimler bir gün kayıyordu. Saat dilimi farkını
  // çıkararak yerel takvim gününü elde ediyoruz.
  const d = new Date()
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
  return local.toISOString().slice(0, 10)
}

/** Kuluçka zaman çizelgesi hesaplamaları. */
export function clutchTimeline(clutch) {
  if (!clutch) return null
  const startEgg = clutch.egg2Date || clutch.egg1Date
  if (!startEgg) return null
  const checkDate = addDays(startEgg, 6)
  const expectedHatch = addDays(startEgg, 18)
  const effectiveHatch = clutch.hatchDate || expectedHatch
  const ringDate = addDays(effectiveHatch, 7)
  const weanDate = addDays(effectiveHatch, 30)

  const today = todayIso()
  const daysPassed = diffDays(today, startEgg)
  const daysToHatch = diffDays(expectedHatch, today)
  const daysToRing = diffDays(ringDate, today)

  // 18 günlük süreçte kuluçka yüzdesi
  let progressPct = Math.max(0, Math.min(100, Math.round((daysPassed / 18) * 100)))
  if (clutch.status === 'hatched' || clutch.status === 'done') progressPct = 100

  return {
    startEgg,
    checkDate,
    expectedHatch,
    effectiveHatch,
    ringDate,
    weanDate,
    daysPassed,
    daysToHatch,
    daysToRing,
    progressPct
  }
}

/** Yavrunun çıktığı günden geriye dönük yumurta tarihlerini hesaplar. */
export function calculateClutchFromHatch(hatchDate, chickCount = 1) {
  const hatch = hatchDate || todayIso()
  const egg2Date = addDays(hatch, -18)
  const egg1Date = addDays(egg2Date, -2)
  return {
    egg1Date,
    egg2Date,
    hatchDate: hatch,
    chickCount: Number(chickCount) || 1,
    status: 'hatched'
  }
}

/** İki kuş arasındaki ortak ataları bulur. */
export function findCommonAncestors(birds, a, b, depth = 4) {
  if (!a || !b) return []
  const ancestors = bird => {
    const map = new Map()
    const seen = new Set()
    const walk = (node, gen, path) => {
      if (!node || gen > depth) return
      // Aynı kuşu aynı nesilde tekrar dolaşma: çift hatlı soyağacında
      // üstel tekrarı ve aynı atayı defalarca saymayı önler.
      const key = node.id + ':' + gen
      if (seen.has(key)) return
      seen.add(key)
      if (!map.has(node.id)) map.set(node.id, { bird: node, gen, paths: [path] })
      else map.get(node.id).paths.push(path)
      const sire = byId(birds, node.sireId)
      const dam = byId(birds, node.damId)
      if (sire) walk(sire, gen + 1, path ? `${path} → Baba` : 'Baba')
      if (dam) walk(dam, gen + 1, path ? `${path} → Anne` : 'Anne')
    }
    walk(bird, 0, '')
    return map
  }
  const A = ancestors(a)
  const B = ancestors(b)
  const common = []
  for (const [id, dataA] of A) {
    if (id === a.id || id === b.id) continue
    if (B.has(id)) {
      const dataB = B.get(id)
      common.push({
        bird: dataA.bird,
        genA: dataA.gen,
        genB: dataB.gen,
        pathA: dataA.paths[0],
        pathB: dataB.paths[0]
      })
    }
  }
  return common.sort((x, y) => (x.genA + x.genB) - (y.genA + y.genB))
}

// -------------------------------------------------- AŞI TAKİP YÖNETİMİ (2 DOZ)
/**
 * Bir kuşun yavru olup olmadığını tespit eder (status: 'yavru', cinsiyet: '?',
 * hat: 'BİZİM YAVRU', ad: '... YAVRUSU', fosterParentId veya GRİ KLİPS gibi yavru klipsleri).
 */
export function isChickBird(bird, mateOrPairings = false) {
  if (!bird) return false
  let hasMate = false
  if (typeof mateOrPairings === 'boolean') {
    hasMate = mateOrPairings
  } else if (mateOrPairings) {
    if (typeof mateOrPairings.has === 'function') {
      const info = mateOrPairings.get(bird.id)
      hasMate = Boolean(info?.mateBird || info?.mateId)
    } else if (Array.isArray(mateOrPairings)) {
      hasMate = mateOrPairings.some(p => !isFormer(p) && (p.maleId === bird.id || p.femaleId === bird.id))
    }
  }
  // KESİN KURAL: Damızlık ya da mevcutta eşi olan kuşlar asla yavru sayılamaz
  if (bird.status === 'damizlik' || hasMate) return false
  if (bird.status === 'yavru') return true
  // Cinsiyeti henüz belli olmayan veya açıkça yavru olanlar (yetişkin durumu yoksa)
  if (bird.sex === '?' && bird.status !== 'bosta' && bird.status !== 'ucan') return true
  // Gri klips yalnızca yavru durumundaki kuşlar için geçerlidir
  if (bird.status !== 'bosta' && bird.status !== 'ucan') {
    const left = trUpper(bird.leftCode || '')
    const right = trUpper(bird.rightCode || '')
    const code = trUpper(bird.code || '')
    if (left.includes('GRİ') || right.includes('GRİ') || code.includes('GRİ') ||
        left.includes('GRI') || right.includes('GRI') || code.includes('GRI')) {
      return true
    }
  }
  return false
}

/**
 * Güvercin aşı durumu bilgisi döner.
 * KURAL:
 * - Damızlık ya da mevcutta eşi olan tüm kuşlar 2 doz aşılandı kabul edilir (asiDose1: true, asiDose2: true).
 * - Yavru durumlu kuşların aşılarını kullanıcı kendisi ayarlar.
 * - 2 doz onaylanırsa "Aşısı Tamam / Aşılandı" sayılır.
 */
export function getVaccineInfo(bird, pairingsOrMap) {
  if (!bird) {
    return {
      isChick: false,
      isComplete: false,
      dose1: false,
      dose2: false,
      label: 'Bilinmiyor',
      statusText: 'Bilinmiyor',
      shortLabel: '—',
      badgeClass: 'tag-asi-bilinmiyor',
      color: '#9ca3af',
      icon: '💉'
    }
  }

  // Aktif eş kontrolü
  let hasActiveMate = false
  if (pairingsOrMap) {
    if (typeof pairingsOrMap.has === 'function') {
      const info = pairingsOrMap.get(bird.id)
      hasActiveMate = Boolean(info?.mateBird || info?.mateId)
    } else if (Array.isArray(pairingsOrMap)) {
      hasActiveMate = pairingsOrMap.some(p => !isFormer(p) && (p.maleId === bird.id || p.femaleId === bird.id))
    }
  }

  const isDamizlik = bird.status === 'damizlik'
  const isMated = hasActiveMate
  const isChick = isChickBird(bird, isMated)

  let d1 = bird.asiDose1
  let d2 = bird.asiDose2

  // Kayıtlı asiDose1/asiDose2 değeri varsa her zaman doğrudan onu kullan;
  // yalnızca alanı hiç tanımlanmamış eski kayıtlarda damızlık/eşli ise aşılandı say.
  if (d1 !== undefined || d2 !== undefined) {
    d1 = Boolean(d1)
    d2 = Boolean(d2)
  } else if (isDamizlik || isMated) {
    d1 = true
    d2 = true
  } else {
    d1 = false
    d2 = false
  }

  if (d1 && d2) {
    return {
      isChick,
      isDamizlik,
      isMated,
      isComplete: true,
      dose1: true,
      dose2: true,
      label: 'AŞISI TAMAM',
      statusText: 'Aşısı Tamam (2 Doz Yapıldı)',
      shortLabel: 'AŞILANDI',
      badgeClass: 'tag-asi-tamam',
      color: '#10b981',
      icon: '💉'
    }
  }

  if (d1 && !d2) {
    return {
      isChick,
      isDamizlik,
      isMated,
      isComplete: false,
      dose1: true,
      dose2: false,
      label: '1. DOZ YAPILDI',
      statusText: '1. Doz Yapıldı (2. Doz Bekliyor)',
      shortLabel: '1. DOZ',
      badgeClass: 'tag-asi-yarim',
      color: '#f59e0b',
      icon: '💉'
    }
  }

  if (!d1 && d2) {
    return {
      isChick,
      isDamizlik,
      isMated,
      isComplete: false,
      dose1: false,
      dose2: true,
      label: '2. DOZ YAPILDI',
      statusText: '2. Doz Yapıldı (1. Doz Eksik)',
      shortLabel: '2. DOZ',
      badgeClass: 'tag-asi-yarim',
      color: '#f59e0b',
      icon: '💉'
    }
  }

  return {
    isChick,
    isDamizlik,
    isMated,
    isComplete: false,
    dose1: false,
    dose2: false,
    label: 'AŞI BEKLİYOR',
    statusText: 'Aşı Yapılmadı (2 Doz Bekliyor)',
    shortLabel: 'AŞISIZ',
    badgeClass: 'tag-asi-yok',
    color: '#ef4444',
    icon: '💉'
  }
}

// -------------------------------------------------- HASTALIK & TEDAVİ YÖNETİMİ
export const TREATMENT_STATUS = [
  { value: 'aktif', label: 'Aktif Tedavi', color: '#ef4444' },
  { value: 'karantina', label: 'Karantinada', color: '#f59e0b' },
  { value: 'iyilesti', label: 'İyileşti', color: '#10b981' },
  { value: 'kronik', label: 'Kronik', color: '#8b5cf6' }
]

export const COMMON_ILLNESSES = [
  'CIRTLAK / İSHAL',
  'ÇİÇEK',
  'İÇ PARAZİT',
  'KOKSİDİYOZ (KANLI İSHAL)',
  'KURUMA / ADENO-COLI',
  'ORNİTOZİS / TEK GÖZ',
  'SALLABAŞ (PMV-1)',
  'SALMONELLA (UR / FELÇ)',
  'TRİKOMONİYAZ (PAMUK)',
  'YARALANMA / EZİLME'
]

export function treatmentStatusLabel(status) {
  if (status === 'aktif') return 'Aktif Tedavi'
  if (status === 'karantina') return 'Karantinada'
  if (status === 'iyilesti') return 'İyileşti'
  if (status === 'kronik') return 'Kronik'
  return status || 'Belirtilmedi'
}

export function activeTreatmentsOf(treatments = [], birdId) {
  if (!Array.isArray(treatments)) return []
  return treatments.filter(t => t.birdId === birdId && (t.status === 'aktif' || t.status === 'karantina'))
}

export function treatmentDurationDays(startDate, endDate) {
  if (!startDate) return 0
  const start = new Date(startDate.slice(0, 10))
  const end = endDate ? new Date(endDate.slice(0, 10)) : new Date()
  const diffDays = Math.round(Math.abs(end - start) / (1000 * 60 * 60 * 24))
  return Math.max(1, diffDays + 1)
}

// -------------------------------------------------- KOSTÜM & RENK GENETİĞİ VE KAPAK ALTI ANALİZİ
export const COSTUME_TYPES = [
  { id: 'CAKAL', label: 'ÇAKAL (DÜZ KAHVERENGİ / KIRMIZI)', breedName: 'ÇAKAL', series: 'kirmizi', pattern: 'duz', color: '#8a5a34', bg: '#8a5a3422' },
  { id: 'KIRMIZI_KOMPLE', label: 'KIRMIZI KOMPLE (BOYUN & GÖĞÜS BEYAZ)', breedName: 'KIRMIZI KOMPLE', series: 'kirmizi', pattern: 'komple', color: '#e8434f', bg: '#e8434f22' },
  { id: 'BEYAZ_KIRMIZILARDAN', label: 'BEYAZ KIRMIZILARDAN', breedName: 'BEYAZ KIRMIZILARDAN', series: 'kirmizi', pattern: 'beyaz', color: '#f8fafc', bg: '#e8434f18' },
  { id: 'LIMONI', label: 'LİMONİ (DÜZ SARI)', breedName: 'LİMONİ', series: 'sari', pattern: 'duz', color: '#eab308', bg: '#eab30822' },
  { id: 'SARI_KOMPLE', label: 'SARI KOMPLE (BOYUN & GÖĞÜS BEYAZ)', breedName: 'SARI KOMPLE', series: 'sari', pattern: 'komple', color: '#facc15', bg: '#facc1522' },
  { id: 'BEYAZ_SARILARDAN', label: 'BEYAZ SARILARDAN', breedName: 'BEYAZ SARILARDAN', series: 'sari', pattern: 'beyaz', color: '#f8fafc', bg: '#eab30818' },
  { id: 'KULLU_LIMONI', label: 'KÜLLÜ LİMONİ', breedName: 'KÜLLÜ LİMONİ', series: 'sari', pattern: 'duz', color: '#a8a29e', bg: '#eab30818' },
  { id: 'KULLU_SARI_KOMPLE', label: 'KÜLLÜ SARI KOMPLE', breedName: 'KÜLLÜ SARI KOMPLE', series: 'sari', pattern: 'komple', color: '#ca8a04', bg: '#ca8a0422' },
  { id: 'BEYAZ', label: 'DÜZ BEYAZ', breedName: 'BEYAZ', series: 'beyaz', pattern: 'beyaz', color: '#f8fafc', bg: '#ffffff18' },
  { id: 'JOKER', label: 'JOKER', breedName: 'JOKER', series: 'kirmizi', pattern: 'komple', color: '#f43f5e', bg: '#f43f5e22' },
  { id: 'CIKOLATA', label: 'ÇİKOLATA', breedName: 'ÇİKOLATA', series: 'diger', pattern: 'duz', color: '#78350f', bg: '#78350f22' },
  { id: 'KIRMIZI_TIP', label: 'KIRMIZI TİP', breedName: 'KIRMIZI TİP', series: 'tip', pattern: 'tip', color: '#dc2626', bg: '#dc262622' },
  { id: 'SARI_TIP', label: 'SARI TİP', breedName: 'SARI TİP', series: 'tip', pattern: 'tip', color: '#eab308', bg: '#eab30822' },
  { id: 'KARA_TIP', label: 'KARA TİP', breedName: 'KARA TİP', series: 'tip', pattern: 'tip', color: '#334155', bg: '#33415522' },
  { id: 'MAVI_TIP', label: 'MAVİ TİP', breedName: 'MAVİ TİP', series: 'tip', pattern: 'tip', color: '#2563eb', bg: '#2563eb22' },
  { id: 'KIRMIZI_BANGO', label: 'KIRMIZI BANGO', breedName: 'KIRMIZI BANGO', series: 'bango', pattern: 'bango', color: '#e11d48', bg: '#e11d4822' },
  { id: 'SARI_BANGO', label: 'SARI BANGO', breedName: 'SARI BANGO', series: 'bango', pattern: 'bango', color: '#f59e0b', bg: '#f59e0b22' },
  { id: 'SARI_KANAT_MISRI', label: 'SARI KANAT MISRİ', breedName: 'SARI KANAT MISRİ', series: 'misri', pattern: 'kanat', color: '#eab308', bg: '#eab30822' },
  { id: 'KIRMIZI_KANAT_MISRI', label: 'KIRMIZI KANAT MISRİ', breedName: 'KIRMIZI KANAT MISRİ', series: 'misri', pattern: 'kanat', color: '#dc2626', bg: '#dc262622' },
  { id: 'KARA_KANAT', label: 'KARA KANAT', breedName: 'KARA KANAT', series: 'misri', pattern: 'kanat', color: '#334155', bg: '#33415522' },
  { id: 'MAVI_KANAT', label: 'MAVİ KANAT', breedName: 'MAVİ KANAT', series: 'misri', pattern: 'kanat', color: '#3b82f6', bg: '#3b82f622' },
  { id: 'DIGER', label: 'DİĞER / FARKLI RENK', breedName: 'DİĞER', series: 'diger', pattern: 'diger', color: '#94a3b8', bg: '#94a3b822' }
]

export function detectCostumeType(bird) {
  if (!bird) return 'CAKAL'
  // Kuşun cinsi (tüy/kıyafet) bilgisi varsa YALNIZCA onu kullan;
  // bird.color ve bird.code klips rengini (örn. "KIRMIZI-SARI KLİPS") taşıdığı için kostüm tespitini bozmamalıdır.
  const cinsiText = trUpper(bird.cinsi || '').trim()
  const fallbackColor = (bird.color && !trUpper(bird.color).includes('KLİPS') && !trUpper(bird.color).includes('KLIPS'))
    ? trUpper(bird.color).trim()
    : ''
  const text = cinsiText || fallbackColor || trUpper(bird.name || '').trim()
  if (!text) return 'CAKAL'

  // "BEYAZ KIRMIZILARDAN" ve "BEYAZ SARILARDAN" ayrı beyaz hatlarıdır
  if (text.includes('BEYAZ KIRMIZILAR')) return 'BEYAZ_KIRMIZILARDAN'
  if (text.includes('BEYAZ SARILAR')) return 'BEYAZ_SARILARDAN'

  // TİP, BANGO, MISRİ, JOKER, ÇİKOLATA
  if (text.includes('TİP') || text.includes('TIP')) {
    if (text.includes('SARI')) return 'SARI_TIP'
    if (text.includes('KARA') || text.includes('SİYAH') || text.includes('SIYAH')) return 'KARA_TIP'
    if (text.includes('MAVİ') || text.includes('MAVI')) return 'MAVI_TIP'
    return 'KIRMIZI_TIP'
  }
  if (text.includes('BANGO')) {
    if (text.includes('SARI')) return 'SARI_BANGO'
    return 'KIRMIZI_BANGO'
  }
  if (text.includes('MISRİ') || text.includes('MISRI') || text.includes('KANAT')) {
    if (text.includes('SARI')) return 'SARI_KANAT_MISRI'
    if (text.includes('KIRMIZI')) return 'KIRMIZI_KANAT_MISRI'
    if (text.includes('KARA') || text.includes('SİYAH')) return 'KARA_KANAT'
    if (text.includes('MAVİ') || text.includes('MAVI')) return 'MAVI_KANAT'
  }
  if (text.includes('JOKER')) return 'JOKER'
  if (text.includes('ÇİKOLATA') || text.includes('CIKOLATA')) return 'CIKOLATA'

  const isKullu = text.includes('KÜLLÜ') || text.includes('KULLU')
  const isKomple = text.includes('KOMPLE')
  const isSari = text.includes('SARI') || text.includes('LİMON') || text.includes('LIMON')
  const isBeyaz = text.includes('BEYAZ') && !isKomple
  const isCakal = text.includes('ÇAKAL') || text.includes('CAKAL') || text.includes('KAHVE') || text.includes('KIRMIZI')

  if (isKullu && isKomple && isSari) return 'KULLU_SARI_KOMPLE'
  if (isKullu && isSari) return 'KULLU_LIMONI'
  if (isKomple) {
    if (isSari) return 'SARI_KOMPLE'
    return 'KIRMIZI_KOMPLE'
  }
  if (isSari) return 'LIMONI'
  if (isBeyaz) return 'BEYAZ'
  if (isCakal) return 'CAKAL'
  return 'CAKAL'
}

export function resolveCostumeEntry(typeOrBreed) {
  if (!typeOrBreed) return COSTUME_TYPES[0]
  const foundById = COSTUME_TYPES.find(c => c.id === typeOrBreed)
  if (foundById) return foundById
  const upper = trUpper(String(typeOrBreed)).trim()
  const foundByBreed = COSTUME_TYPES.find(c => c.breedName === upper || c.label === upper)
  if (foundByBreed) return foundByBreed
  const fallbackId = detectCostumeType({ cinsi: upper })
  const base = COSTUME_TYPES.find(c => c.id === fallbackId) || COSTUME_TYPES[COSTUME_TYPES.length - 1]
  return {
    ...base,
    id: upper,
    label: upper,
    breedName: upper
  }
}

function resolveBreedNameForMating(typeOrBreed, bird = null) {
  if (typeOrBreed) {
    const byIdMatch = COSTUME_TYPES.find(c => c.id === typeOrBreed)
    if (byIdMatch) {
      // Kuş seçiliyse ve manuel override yapılmamışsa kuşun tam cinsini koru
      if (bird?.cinsi && detectCostumeType(bird) === byIdMatch.id) {
        return trUpper(bird.cinsi).trim()
      }
      return byIdMatch.breedName
    }
    return trUpper(String(typeOrBreed)).trim()
  }
  if (bird?.cinsi) return trUpper(bird.cinsi).trim()
  return ''
}

export function listAllEmpiricalPairStats(birds = []) {
  if (!Array.isArray(birds) || birds.length === 0) return []
  const pairMap = new Map()
  for (const b of birds) {
    const dam = b.damId ? byId(birds, b.damId) : null
    const sire = b.sireId ? byId(birds, b.sireId) : null
    const damBreed = trUpper(dam?.cinsi || b.damOutside?.cinsi || '').trim()
    const sireBreed = trUpper(sire?.cinsi || b.sireOutside?.cinsi || '').trim()
    const childBreed = trUpper(b.cinsi || '').trim()
    if (!damBreed || !sireBreed || !childBreed) continue

    const sorted = [damBreed, sireBreed].sort((a, x) => a.localeCompare(x, 'tr'))
    const key = `${sorted[0]}::${sorted[1]}`
    if (!pairMap.has(key)) {
      pairMap.set(key, { pairKey: key, breedA: sorted[0], breedB: sorted[1], total: 0, counts: new Map() })
    }
    const entry = pairMap.get(key)
    entry.total += 1
    entry.counts.set(childBreed, (entry.counts.get(childBreed) || 0) + 1)
  }

  return Array.from(pairMap.values())
    .map(p => ({
      pairKey: p.pairKey,
      breedA: p.breedA,
      breedB: p.breedB,
      total: p.total,
      breakdown: Array.from(p.counts.entries())
        .map(([label, count]) => ({
          label,
          count,
          pct: Math.round((count / p.total) * 100)
        }))
        .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'tr'))
    }))
    .sort((a, b) => b.total - a.total || a.breedA.localeCompare(b.breedA, 'tr'))
}

function getParentBreedPair(birds, bird) {
  if (!bird) return { damBreed: '', sireBreed: '', sig: '' }
  const d = bird.damId ? byId(birds, bird.damId) : null
  const s = bird.sireId ? byId(birds, bird.sireId) : null
  const damBreed = trUpper(d?.cinsi || bird.damOutside?.cinsi || '').trim()
  const sireBreed = trUpper(s?.cinsi || bird.sireOutside?.cinsi || '').trim()
  const parts = [damBreed, sireBreed].filter(Boolean).sort((a, b) => a.localeCompare(b, 'tr'))
  return {
    damBreed,
    sireBreed,
    sig: parts.length === 2 ? `${parts[0]}×${parts[1]}` : (parts[0] || '')
  }
}

function getSiblingsList(birds, bird) {
  if (!bird || !Array.isArray(birds)) return []
  return birds.filter(other => {
    if (!other || other.id === bird.id) return false
    const sameDam = bird.damId && other.damId && bird.damId === other.damId
    const sameSire = bird.sireId && other.sireId && bird.sireId === other.sireId
    return Boolean(sameDam || sameSire)
  })
}

function buildSourceEntry(key, label, weight, countsMap, total) {
  const breakdown = Array.from(countsMap.entries())
    .map(([breed, count]) => ({
      label: breed,
      count,
      pct: Math.round((count / total) * 100)
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'tr'))
  return { key, label, weight, total, breakdown }
}

export function computeEmpiricalMatingStats(birds = [], damTypeOrBreed, sireTypeOrBreed, damBird = null, sireBird = null, options = {}) {
  const opts = {
    useParents: true,
    useAncestry: true,
    useSiblings: true,
    useSharedChicks: true,
    ...options
  }
  if (!Array.isArray(birds) || birds.length === 0) return null
  const damBreed = resolveBreedNameForMating(damTypeOrBreed, damBird)
  const sireBreed = resolveBreedNameForMating(sireTypeOrBreed, sireBird)
  if (!damBreed || !sireBreed) return null

  const sortedTarget = [damBreed, sireBreed].sort((a, b) => a.localeCompare(b, 'tr'))
  const targetKey = `${sortedTarget[0]}::${sortedTarget[1]}`

  const sources = []
  const ancestryNotes = []

  // 1. BU ÇİFTTEN ALINAN ÖNCEKİ YAVRULAR (Ağırlık: 3)
  if (opts.useSharedChicks && damBird?.id && sireBird?.id) {
    const sharedCounts = new Map()
    let sharedTotal = 0
    for (const b of birds) {
      const cb = trUpper(b.cinsi || '').trim()
      if (!cb) continue
      const match = (b.damId === damBird.id && b.sireId === sireBird.id) ||
        (b.damId === sireBird.id && b.sireId === damBird.id)
      if (match) {
        sharedTotal += 1
        sharedCounts.set(cb, (sharedCounts.get(cb) || 0) + 1)
      }
    }
    if (sharedTotal > 0) {
      sources.push(buildSourceEntry('shared', 'Bu Çiftin Önceki Yavruları', 3, sharedCounts, sharedTotal))
    }
  }

  // 2. SOY / BÜYÜKANNE-BÜYÜKBABA (2. KUŞAK) (Ağırlık: 2)
  const damGrand = getParentBreedPair(birds, damBird)
  const sireGrand = getParentBreedPair(birds, sireBird)
  if (opts.useAncestry && (damGrand.sig || sireGrand.sig)) {
    if (damGrand.sig) ancestryNotes.push(`Dişinin ebeveynleri: ${damGrand.sig}`)
    if (sireGrand.sig) ancestryNotes.push(`Erkeğin ebeveynleri: ${sireGrand.sig}`)

    // Taşıyıcılık kontrolü (kendi cinsinden farklı büyükanne/büyükbaba kanı)
    const carriers = new Set()
    for (const cb of [damGrand.damBreed, damGrand.sireBreed]) {
      if (cb && cb !== damBreed) carriers.add(cb)
    }
    for (const cb of [sireGrand.damBreed, sireGrand.sireBreed]) {
      if (cb && cb !== sireBreed) carriers.add(cb)
    }
    if (carriers.size > 0) {
      ancestryNotes.push(`Soydan gelen taşıyıcı kanlar: ${Array.from(carriers).join(', ')}`)
    }

    const targetAncPair = [damGrand.sig, sireGrand.sig].filter(Boolean).sort((a, b) => a.localeCompare(b, 'tr')).join('::')
    const ancCounts = new Map()
    let ancTotal = 0
    for (const b of birds) {
      const d = b.damId ? byId(birds, b.damId) : null
      const s = b.sireId ? byId(birds, b.sireId) : null
      const db = trUpper(d?.cinsi || b.damOutside?.cinsi || '').trim()
      const sb = trUpper(s?.cinsi || b.sireOutside?.cinsi || '').trim()
      const cb = trUpper(b.cinsi || '').trim()
      if (!db || !sb || !cb) continue
      const pairKey = [db, sb].sort((a, x) => a.localeCompare(x, 'tr')).join('::')
      if (pairKey !== targetKey) continue

      const dSig = getParentBreedPair(birds, d).sig
      const sSig = getParentBreedPair(birds, s).sig
      const bAncPair = [dSig, sSig].filter(Boolean).sort((a, x) => a.localeCompare(x, 'tr')).join('::')
      if (bAncPair && bAncPair === targetAncPair) {
        ancTotal += 1
        ancCounts.set(cb, (ancCounts.get(cb) || 0) + 1)
      }
    }
    if (ancTotal > 0) {
      sources.push(buildSourceEntry('ancestry', 'Aynı Soy Kökeni (2. Kuşak)', 2, ancCounts, ancTotal))
    }
  }

  // 3. KARDEŞLERİ DAHİL ET (Ağırlık: 1.5)
  if (opts.useSiblings && (damBird?.id || sireBird?.id)) {
    const damSibs = getSiblingsList(birds, damBird)
    const sireSibs = getSiblingsList(birds, sireBird)
    const sibIdSet = new Set([...damSibs.map(x => x.id), ...sireSibs.map(x => x.id)])

    // Kardeş renk dağılımı özeti
    const summarizeSibs = (sibs, who) => {
      if (sibs.length === 0) return
      const m = new Map()
      for (const x of sibs) {
        const xc = trUpper(x.cinsi || '').trim()
        if (xc) m.set(xc, (m.get(xc) || 0) + 1)
      }
      if (m.size > 0) {
        const txt = Array.from(m.entries()).map(([k, v]) => `${v} ${k}`).join(', ')
        ancestryNotes.push(`${who} kardeşleri (${sibs.length}): ${txt}`)
      }
    }
    summarizeSibs(damSibs, 'Dişinin')
    summarizeSibs(sireSibs, 'Erkeğin')

    if (sibIdSet.size > 0) {
      const sibCounts = new Map()
      let sibTotal = 0
      for (const b of birds) {
        if (!sibIdSet.has(b.damId) && !sibIdSet.has(b.sireId)) continue
        const d = b.damId ? byId(birds, b.damId) : null
        const s = b.sireId ? byId(birds, b.sireId) : null
        const db = trUpper(d?.cinsi || b.damOutside?.cinsi || '').trim()
        const sb = trUpper(s?.cinsi || b.sireOutside?.cinsi || '').trim()
        const cb = trUpper(b.cinsi || '').trim()
        if (!db || !sb || !cb) continue
        const pairKey = [db, sb].sort((a, x) => a.localeCompare(x, 'tr')).join('::')
        if (pairKey === targetKey) {
          sibTotal += 1
          sibCounts.set(cb, (sibCounts.get(cb) || 0) + 1)
        }
      }
      if (sibTotal > 0) {
        sources.push(buildSourceEntry('siblings', 'Kardeş Eşleşmeleri', 1.5, sibCounts, sibTotal))
      }
    }
  }

  // 4. ANNE-BABA CİNSİ GENEL KÜMES İSTATİSTİĞİ (1. KUŞAK) (Ağırlık: 1)
  if (opts.useParents) {
    const allPairs = listAllEmpiricalPairStats(birds)
    const exact = allPairs.find(p => p.pairKey === targetKey)
    if (exact && exact.total > 0) {
      const pCounts = new Map(exact.breakdown.map(x => [x.label, x.count]))
      sources.push(buildSourceEntry('parents', 'Kümes Geneli (Anne-Baba Cinsi)', 1, pCounts, exact.total))
    } else {
      // Eğer tam cins eşleşmesi yoksa ama örn. "BEYAZ" seçilmişse, beyaz alt hatları dahil kostüm grubu eşleşmesine bak
      const damType = COSTUME_TYPES.find(c => c.id === damTypeOrBreed)?.id || detectCostumeType({ cinsi: damBreed })
      const sireType = COSTUME_TYPES.find(c => c.id === sireTypeOrBreed)?.id || detectCostumeType({ cinsi: sireBreed })
      if (damType === 'BEYAZ' || sireType === 'BEYAZ') {
        const normalizeWhite = t => (t === 'BEYAZ_KIRMIZILARDAN' || t === 'BEYAZ_SARILARDAN' ? 'BEYAZ' : t)
        const tPair = [normalizeWhite(damType), normalizeWhite(sireType)].sort().join('::')
        const groupCounts = new Map()
        let groupTotal = 0
        for (const b of birds) {
          const d = b.damId ? byId(birds, b.damId) : null
          const s = b.sireId ? byId(birds, b.sireId) : null
          const db = trUpper(d?.cinsi || b.damOutside?.cinsi || '').trim()
          const sb = trUpper(s?.cinsi || b.sireOutside?.cinsi || '').trim()
          const cb = trUpper(b.cinsi || '').trim()
          if (!db || !sb || !cb) continue
          const bPair = [normalizeWhite(detectCostumeType({ cinsi: db })), normalizeWhite(detectCostumeType({ cinsi: sb }))].sort().join('::')
          if (bPair === tPair) {
            groupTotal += 1
            groupCounts.set(cb, (groupCounts.get(cb) || 0) + 1)
          }
        }
        if (groupTotal > 0) {
          sources.push(buildSourceEntry('parents', 'Kümes Geneli (Beyaz Hatları Dahil)', 1, groupCounts, groupTotal))
        }
      }
    }
  }

  if (sources.length === 0) {
    return ancestryNotes.length > 0 ? { matchLevel: 'none', total: 0, sources: [], ancestryNotes, offspring: [] } : null
  }

  // Ağırlıklı birleşik oran hesabı
  const totalWeight = sources.reduce((acc, s) => acc + s.weight, 0)
  const combinedScore = new Map()
  const rawCounts = new Map()
  let maxSingleTotal = 0
  for (const s of sources) {
    if (s.total > maxSingleTotal) maxSingleTotal = s.total
    for (const item of s.breakdown) {
      const share = (item.count / s.total) * s.weight
      combinedScore.set(item.label, (combinedScore.get(item.label) || 0) + share)
      rawCounts.set(item.label, Math.max(rawCounts.get(item.label) || 0, item.count))
    }
  }

  const offspring = Array.from(combinedScore.entries())
    .map(([label, score]) => {
      const pct = Math.round((score / totalWeight) * 100)
      const bestCount = rawCounts.get(label) || 0
      const totalMatched = sources.reduce((acc, s) => {
        const found = s.breakdown.find(x => x.label === label)
        return acc + (found ? found.count : 0)
      }, 0)
      const totalAll = sources.reduce((acc, s) => acc + s.total, 0)
      const sourceDesc = sources.length === 1
        ? `${sources[0].total} yavrudan ${bestCount} tanesi bu cinste`
        : `${sources.length} kaynakta toplam ${totalAll} yavrunun ${totalMatched} tanesi bu cinste`
      return {
        label,
        pct,
        count: bestCount,
        total: maxSingleTotal,
        badge: sources.length === 1 ? `%${pct} (${bestCount}/${sources[0].total})` : `%${pct}`,
        desc: sourceDesc,
        isEmpirical: true
      }
    })
    .sort((a, b) => b.pct - a.pct || b.count - a.count || a.label.localeCompare(b.label, 'tr'))

  return {
    matchLevel: sources[0].key,
    pairLabel: `${damBreed} × ${sireBreed}`,
    total: sources.reduce((acc, s) => Math.max(acc, s.total), 0),
    sources,
    ancestryNotes,
    offspring
  }
}

export function analyzeCostumeMating(damTypeId, sireTypeId, damBird = null, sireBird = null, birds = [], options = {}) {
  const dam = resolveCostumeEntry(damTypeId)
  const sire = resolveCostumeEntry(sireTypeId)

  // 1. KÜMES ISLAH KURALI (Renk serisi disiplini: Kırmızı x Kırmızı, Sarı x Sarı)
  let lineStatus = 'valid' // valid | warning | neutral
  let lineTitle = '✅ KÜMES ISLAH KURALINA UYGUN'
  let lineDesc = 'Renk serisi saf tutuluyor. Ton derinliği ve saflık korunur.'
  let lineBadgeColor = '#10b981'

  const hasKirmizi = dam.series === 'kirmizi' || sire.series === 'kirmizi'
  const hasSari = dam.series === 'sari' || sire.series === 'sari'
  const isPureKirmizi = dam.series === 'kirmizi' && sire.series === 'kirmizi'
  const isPureSari = dam.series === 'sari' && sire.series === 'sari'
  const isWhiteInvolved = dam.series === 'beyaz' || sire.series === 'beyaz'
  const isSameNonSayaSeries = (dam.series === sire.series) && ['tip', 'bango', 'misri'].includes(dam.series)

  if (hasKirmizi && hasSari) {
    lineStatus = 'warning'
    lineTitle = '⚠️ KÜMES ISLAH UYARISI: KIRMIZI & SARI ÇAPRAZLANMAZ'
    lineDesc = 'Kümesinizin ıslah kuralı gereği Kırmızı varyasyonları ile Sarı varyasyonları kırılmaz. Renk tonunun solmaması için Kırmızı ile Kırmızı, Sarı ile Sarı eşleştirilmelidir.'
    lineBadgeColor = '#ef4444'
  } else if (isPureKirmizi) {
    lineStatus = 'valid'
    lineTitle = '✅ SAF KIRMIZI HATTI EŞLEŞMESİ'
    lineDesc = 'Kırmızı varyasyonları kendi içinde eşleşiyor. Çakal, Kırmızı Komple ve Kırmızı Beyaz kanı tam güç korunur.'
    lineBadgeColor = '#10b981'
  } else if (isPureSari) {
    lineStatus = 'valid'
    lineTitle = '✅ SAF SARI HATTI EŞLEŞMESİ'
    lineDesc = 'Sarı varyasyonları kendi içinde eşleşiyor. Limoni, Sarı Komple ve Sarı Beyaz renk parlaklığı korunur.'
    lineBadgeColor = '#10b981'
  } else if (isSameNonSayaSeries) {
    const groupLabel = dam.series === 'tip' ? 'TİP' : dam.series === 'bango' ? 'BANGO' : 'MISRİ / KANAT'
    lineStatus = 'valid'
    lineTitle = `✅ SAF ${groupLabel} HATTI EŞLEŞMESİ`
    lineDesc = `${groupLabel} ırkı kendi hattı içinde eşleşiyor. Irk formu ve kanat/kafa deseni korunur.`
    lineBadgeColor = '#10b981'
  } else if (isWhiteInvolved) {
    lineStatus = 'neutral'
    lineTitle = 'ℹ️ BEYAZ İLE HAT AÇMA / TAZELEME EŞLEŞMESİ'
    lineDesc = 'Beyaz kanı deseni tazelemek ve parlatmak için kullanılır. Yavruların taşıyıcılık geçmişi kontrol edilmelidir.'
    lineBadgeColor = '#38bdf8'
  } else if (dam.series !== sire.series) {
    lineStatus = 'neutral'
    lineTitle = 'ℹ️ FARKLI IRK / RENK HATTI EŞLEŞMESİ'
    lineDesc = 'Farklı renk veya ırk hatları eşleşiyor. Yavrular ebeveynlerin baskın genlerine göre dağılım gösterir.'
    lineBadgeColor = '#38bdf8'
  }

  // 2. KAPAK ALTI RİSK & GÜVENLİK ANALİZİ (Kuyruk altı beyazlığı kontrolü)
  let tailRisk = 'safe' // safe | caution | danger | neutral
  let tailScore = 95 // 0-100 (100 = kapak altı kesinlikle temiz/renkli)
  let tailTitle = '🟢 KAPAK ALTI GÜVENLİ & TERTEMİZ'
  let tailDesc = 'Kuyruk altına beyazlık kaçma riski yoktur. Kapak altı renkli ve kusursuz kalır.'
  let tailColor = '#10b981'
  let tailBg = '#10b98118'

  const isCakalxKomple = (dam.pattern === 'duz' && sire.pattern === 'komple') || (dam.pattern === 'komple' && sire.pattern === 'duz')
  const isKomplexKomple = dam.pattern === 'komple' && sire.pattern === 'komple'
  const isDuzxDuz = dam.pattern === 'duz' && sire.pattern === 'duz'
  const isDuzxBeyaz = (dam.pattern === 'duz' && sire.pattern === 'beyaz') || (dam.pattern === 'beyaz' && sire.pattern === 'duz')
  const isKomplexBeyaz = (dam.pattern === 'komple' && sire.pattern === 'beyaz') || (dam.pattern === 'beyaz' && sire.pattern === 'komple')
  const isBeyazxBeyaz = dam.pattern === 'beyaz' && sire.pattern === 'beyaz'

  if (isDuzxDuz) {
    tailRisk = 'safe'
    tailScore = 100
    tailTitle = '🟢 KUSURSUZ GÜVENLİ (HİÇ BEYAZLIK YOK)'
    tailDesc = 'Her iki ebeveyn de lekesiz düz renk (Çakal/Limoni) olduğu için kapak altı veya göğüs bozulması biyolojik olarak imkansızdır. %100 düz renk yavrular doğar.'
    tailColor = '#10b981'
    tailBg = '#10b98118'
  } else if (isCakalxKomple) {
    tailRisk = 'safe'
    tailScore = 95
    tailTitle = '🟢 KAPAK ALTI GÜVENLİ & MÜKEMMEL FRENLEME'
    tailDesc = 'Düz Çakal/Limoni ebeveyn genetik bir fren görevi görür. Beyazlığın kuyruk altına (kapak altına) taşmasını engeller. Komple yavruların kapak altı temiz renkli kalır, göğüs kesişimi jilet gibi sınırda biter.'
    tailColor = '#10b981'
    tailBg = '#10b98118'
  } else if (isKomplexKomple) {
    tailRisk = 'caution'
    tailScore = 65
    tailTitle = '🟡 DİKKAT: KAPAK ALTI KAÇMA RİSKİ (%25 - %35)'
    tailDesc = 'İki komple kuşun birleşmesi beyazlık dozunu kümülatif olarak artırır. Beyazlığın göğüsten kuyruk altına (kapak altına) sızma ve ensede çil atma riski bulunur. Ebeveynlerin kapak altının önceden kontrol edilmesi ve temiz olması şarttır.'
    tailColor = '#f59e0b'
    tailBg = '#f59e0b18'
  } else if (isDuzxBeyaz) {
    tailRisk = 'safe'
    tailScore = 85
    tailTitle = '🟢 GÜVENLİ DENGE'
    tailDesc = 'Düz renk ebeveyn (Çakal/Limoni), beyazın getireceği aşırı beyazlık yükünü dizginler. Beyazın soyunda kapak altı bozukluğu yoksa desen temiz oturur.'
    tailColor = '#10b981'
    tailBg = '#10b98118'
  } else if (isKomplexBeyaz) {
    tailRisk = 'danger'
    tailScore = 35
    tailTitle = '🔴 YÜKSEK RİSK: KAPAK ALTI KAÇIRABİLİR (%50 - %60)'
    tailDesc = 'Kompledeki beyazlık ile düz beyazın birleşimi beyazlık eşiğini aşırı yükseltir. Kuyruk altındaki renkli örtü tüylerinin beyazlaması (kapak altı kusuru) ve göğüs beyazlığının sırta taşma riski çok yüksektir. Bu eşleşme yerine Çakal × Beyaz tercih edilmelidir.'
    tailColor = '#ef4444'
    tailBg = '#ef444418'
  } else if (isBeyazxBeyaz) {
    tailRisk = 'neutral'
    tailScore = 100
    tailTitle = '⚪ BEYAZ HATTI EŞLEŞMESİ'
    tailDesc = 'İki düz beyazın birleşimi; yavruların %100 beyaz çıkması beklenir.'
    tailColor = '#38bdf8'
    tailBg = '#38bdf818'
  }

  // 3. YAVRU KIYAFET & RENK DAĞILIMI (Önce gerçek kümes verisi, yoksa teorik oranlar)
  const empirical = computeEmpiricalMatingStats(birds, damTypeId, sireTypeId, damBird, sireBird, options)
  let offspring = []
  let isEmpirical = false
  let empiricalCount = 0
  let empiricalPairLabel = ''
  const empiricalSources = empirical?.sources || []
  const ancestryNotes = empirical?.ancestryNotes || []

  if (empirical && empirical.offspring && empirical.offspring.length > 0) {
    offspring = empirical.offspring
    isEmpirical = true
    empiricalCount = empirical.total
    empiricalPairLabel = empirical.pairLabel
  } else if (isDuzxDuz) {
    const isS = dam.series === 'sari' || sire.series === 'sari'
    offspring = [
      { label: isS ? 'LİMONİ' : 'ÇAKAL', pct: 100, desc: 'Lekesiz düz tüy, tam renk derinliği', badge: '%100' }
    ]
  } else if (isCakalxKomple) {
    const isS = dam.series === 'sari' || sire.series === 'sari'
    const kompleName = isS ? 'SARI KOMPLE' : 'KIRMIZI KOMPLE'
    const duzName = isS ? 'DÜZ LİMONİ' : 'DÜZ ÇAKAL'
    offspring = [
      { label: kompleName, pct: 50, desc: 'Boyun çepeçevre beyaz, göğüs altı kuyruk kesişimine kadar beyaz, kapak altı temiz renkli', badge: '%50' },
      { label: duzName, pct: 50, desc: 'Lekesiz düz renk, gizli komple taşıyıcı damızlık', badge: '%50' }
    ]
  } else if (isKomplexKomple) {
    const isS = dam.series === 'sari' || sire.series === 'sari'
    const kompleName = isS ? 'SARI KOMPLE' : 'KIRMIZI KOMPLE'
    const duzName = isS ? 'LİMONİ' : 'ÇAKAL'
    const whiteName = isS ? 'BEYAZ SARILARDAN' : 'BEYAZ KIRMIZILARDAN'
    offspring = [
      { label: kompleName, pct: 35, desc: 'Boyun ve göğüs altı beyaz komple', badge: '%35' },
      { label: whiteName, pct: 35, desc: 'İki komple birleşiminden açılan beyaz yavru', badge: '%35' },
      { label: duzName, pct: 30, desc: 'Göğsü kapanmış düz lekesiz renk', badge: '%30' }
    ]
  } else if (isDuzxBeyaz) {
    const isS = dam.series === 'sari' || sire.series === 'sari'
    const kompleName = isS ? 'SARI KOMPLE' : 'KIRMIZI KOMPLE'
    const duzName = isS ? 'LİMONİ' : 'ÇAKAL'
    const whiteName = isS ? 'BEYAZ SARILARDAN' : 'BEYAZ KIRMIZILARDAN'
    offspring = [
      { label: kompleName, pct: 50, desc: 'Kırmızı/Sarı kanlı beyaz ile düz eşleşmeden gelen komple', badge: '%50' },
      { label: duzName, pct: 25, desc: 'Düz renk veya kapalı önlüklü yavru', badge: '%25' },
      { label: whiteName, pct: 25, desc: 'Beyaz renkli tüy', badge: '%25' }
    ]
  } else if (isKomplexBeyaz) {
    const isS = dam.series === 'sari' || sire.series === 'sari'
    const kompleName = isS ? 'SARI KOMPLE' : 'KIRMIZI KOMPLE'
    const whiteName = isS ? 'BEYAZ SARILARDAN' : 'BEYAZ KIRMIZILARDAN'
    offspring = [
      { label: kompleName, pct: 50, desc: 'Komple yavru (kapak altı kontrol edilmeli)', badge: '%50' },
      { label: whiteName, pct: 50, desc: 'Beyaz renkli yavru', badge: '%50' }
    ]
  } else if (isBeyazxBeyaz) {
    offspring = [
      { label: 'BEYAZ', pct: 100, desc: 'Lekesiz beyaz tüy', badge: '%100' }
    ]
  } else if (dam.series === 'tip' || sire.series === 'tip' || dam.series === 'bango' || sire.series === 'bango' || dam.series === 'misri' || sire.series === 'misri') {
    if (dam.breedName === sire.breedName) {
      offspring = [
        { label: dam.breedName, pct: 100, desc: 'Safkan eşleşme — ebeveynle aynı ırk ve renk', badge: '%100' }
      ]
    } else {
      offspring = [
        { label: dam.breedName, pct: 50, desc: 'Anne hattı ırk/renk özelliği', badge: '%50' },
        { label: sire.breedName, pct: 50, desc: 'Baba hattı ırk/renk özelliği', badge: '%50' }
      ]
    }
  } else {
    offspring = [
      { label: dam.breedName || 'KIRMIZI KOMPLE', pct: 50, desc: 'Anne hattı varyasyonu', badge: '%50' },
      { label: sire.breedName || 'ÇAKAL', pct: 50, desc: 'Baba hattı varyasyonu', badge: '%50' }
    ]
  }

  // 4. DAMIZLIK ISLAH & KAPAK ALTI KURTARMA TAVSİYESİ
  let remedyTip = null
  if (tailRisk === 'danger' || tailRisk === 'caution') {
    const isS = dam.series === 'sari' || sire.series === 'sari'
    const fixerBreed = isS ? 'Düz Limoni' : 'Düz Çakal'
    remedyTip = {
      title: '💡 Kapak Altını Toplama & Düzeltme Tavsiyesi',
      text: `Bu eşleşmedeki kapak altı riskini sıfırlamak ve kuyruk altını tertemiz renge boyamak için komple kuşu kümesinizdeki safkan bir "${fixerBreed}" damızlık ile eşleştirmeniz önerilir. Düz renk tüy geni, fazla beyazlığı dizginleyerek boyun-göğüs kesişimini jilet gibi oturtur.`,
      recommendedType: isS ? 'LIMONI' : 'CAKAL'
    }
  }

  return {
    dam,
    sire,
    lineStatus,
    lineTitle,
    lineDesc,
    lineBadgeColor,
    tailRisk,
    tailScore,
    tailTitle,
    tailDesc,
    tailColor,
    tailBg,
    offspring,
    isEmpirical,
    empiricalCount,
    empiricalPairLabel,
    empiricalSources,
    ancestryNotes,
    remedyTip
  }
}

export function isAutoChickName(name) {
  if (!name) return true
  const n = String(name).trim()
  return /\d+\s*(NOLU|NUMARALI)\s*(YUVALIK|ÇİFTHANE|CIFTHANE)\s*YAVRUSU/i.test(n) ||
    /^YAVRU(\s*[\d#]+|\s*\(.*?\))?$/i.test(n) ||
    /ALTINDA\s*YAVRU/i.test(n)
}

export function readSessionState(key, fallback = {}) {
  try {
    const raw = sessionStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

export function writeSessionState(key, value) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value))
  } catch {}
}