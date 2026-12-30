/**
 * Ortak veri şekli. Hem Electron'un JSON dosyasından hem Firestore'dan
 * gelen veri aynı formata döner, böylece React bileşenleri farkı bilmez.
 */
import { normalizeThemeId } from './theme-ids.js'
import { DEFAULT_MED_CATEGORIES, sortTr, normalizeExternalParent, isDualCode, isGone, isChickBird, isFormer, isAutoChickName } from './lib.js'
import { defaultCoop, fallbackCoopId, normalizeCoops, sortCinsi, isCifthaneCoop, resolveBirdCoopId, isConflictingCrossCoopFoster } from './coops.js'

export const SCHEMA_VERSION = 2

/* Türkçe alfabetik sıralama TEK yerde tanımlıdır: src/lib.js.
   Eskiden burada ikinci bir kopya vardı; iki kaynak birbirinden
   bağımsız değişebilirdi. Buradan yeniden dışa verilir, böylece
   "şema katmanı sortTr kullanır" kuralı bozulmaz. */
export { sortTr }

export const EMPTY_DB = {
  version: SCHEMA_VERSION,
  birds: [],
  pairings: [],
  clutches: [],
  medications: [],
  vaccinations: [],
  treatments: [],
  supplements: [],
  settings: {
    codes: [],
    rightCodes: [],
    leftCodes: [],
    cinsi: [],
    coopCinsi: {},
    medicationCategories: [...DEFAULT_MED_CATEGORIES],
    owner: '',
    theme: 'dumanli',
    loftMode: 'saya',
    loftName: '',
    coops: [defaultCoop()]
  }
}

export const emptyDb = () => ({
  version: SCHEMA_VERSION,
  birds: [],
  pairings: [],
  clutches: [],
  medications: [],
  vaccinations: [],
  treatments: [],
  supplements: [],
  settings: {
    codes: [],
    rightCodes: [],
    leftCodes: [],
    cinsi: [],
    coopCinsi: {},
    medicationCategories: [...DEFAULT_MED_CATEGORIES],
    owner: '',
    theme: 'dumanli',
    loftMode: 'saya',
    loftName: '',
    coops: [defaultCoop()]
  }
})

/**
 * Kuş künye kodlarını, ayak ayrımını ve numaraları normalize eder.
 *
 * HER AYAK KENDİ KODUNU VE KENDİ NUMARASINI TAŞIR:
 *   leftCode  + leftNumber   → sol ayak (kuşun geldiği soy / ataları)
 *   rightCode + rightNumber  → sağ ayak (kuşun kendi soyu / verdiği yavrular)
 *
 * `listFoot` kullanıcının "listede hangi ayağın rengiyle görünsün" seçimidir.
 * Boşsa otomatik kural işler: sol ayak doluysa sol, yoksa sağ.
 *
 * `code` ve `number` TÜRETİLMİŞ alanlardır: eşleşme sıralaması, liste
 * gruplaması ve tek satırlık künye metni bunları kullanır. Seçilen ayağın
 * kod/numarası buraya yazılır; böylece ayak ekleme özelliğiyle gelen
 * değişiklik eski sıralama/arama kodunu bozmaz.
 *
 * Eski kayıtlarda tek `number` vardı: hangi ayakta kod varsa numara oraya
 * taşınır (bir kez). Numarası "GC" olanlar sağ ayağa düşer — GC, o rengin
 * anne/babası demektir; sayılı olanlar yavru olduğu için sol ayağa.
 * "BEYAZ KLİPS-03" gibi birleşik yazımlar da ayrıştırılır.
 */
export function normalizeBird(b) {
  if (!b) return b
  let r = (b.rightCode || '').trim()
  let l = (b.leftCode || '').trim()
  let rn = String(b.rightNumber ?? '').trim()
  let ln = String(b.leftNumber ?? '').trim()
  let num = String(b.number ?? '').trim()
  const listFoot = b.listFoot === 'left' || b.listFoot === 'right' ? b.listFoot : ''
  const rawCode = (b.code || '').trim()

  // Eğer sağ veya sol ayak henüz atanmamışsa:
  if (!r && !l) {
    // 1) Tire ile birleşik kod/numara kontrolü (örn. "BEYAZ KLİPS-03" veya "MOR KLİPS-GC")
    if (rawCode.includes('-') || num.includes('-')) {
      const full = rawCode.includes('-') ? rawCode : num
      const idx = full.lastIndexOf('-')
      if (idx > 0) {
        const cPart = full.slice(0, idx).trim()
        const nPart = full.slice(idx + 1).trim()
        const nUpper = nPart.toLocaleUpperCase('tr-TR')
        if (nUpper === 'GC' || nUpper.includes('GC') || nUpper === 'ANNE' || nUpper === 'BABA') {
          r = cPart
          l = ''
          num = nUpper
        } else {
          l = cPart
          r = ''
          num = nPart
        }
      }
    } else if (rawCode) {
      // 2) Normal code + number ayrımı
      const numUpper = num.toLocaleUpperCase('tr-TR')
      if (numUpper === 'GC' || numUpper.includes('GC') || numUpper === 'ANNE' || numUpper === 'BABA') {
        r = rawCode
        l = ''
        num = numUpper || 'ANNE'
      } else {
        l = rawCode
        r = ''
      }
    }
  }

  // Eski tek `number` alanı, kodu olan ayağa taşınır (geriye dönük uyum).
  if (!ln && !rn && num) {
    if (l) ln = num
    else if (r) rn = num
  }

  // Listede gösterilecek ayak: kullanıcı seçtiyse o, yoksa sol doluysa sol.
  const foot = listFoot || (l ? 'left' : r ? 'right' : '')
  const mainCode = foot === 'right' ? r : l
  const otherCode = foot === 'right' ? l : r
  const mainNum = foot === 'right' ? rn : ln
  const otherNum = foot === 'right' ? ln : rn

  const code = (mainCode || otherCode || rawCode).trim()
  // Numara seçilen ayağın olmalı; o ayakta numara yoksa diğer ayağa düşer.
  const number = (mainCode || otherCode) ? (mainNum || otherNum) : num

  // Yetişkin kuşlarda (damızlık, uçurmalık, boşta vb.) yavruluktan kalma otomatik isimler ("04 NOLU YUVALIK YAVRUSU" vb.) temizlenir.
  let name = b.name != null ? String(b.name).trim() : ''
  if (b.status && b.status !== 'yavru' && isAutoChickName(name)) {
    name = ''
  }

  return {
    ...b,
    name,
    rightCode: r,
    leftCode: l,
    rightNumber: rn,
    leftNumber: ln,
    listFoot,
    code,
    number,
    cifthaneNo: b.cifthaneNo != null ? String(b.cifthaneNo).trim() : '',
    nestNo: b.nestNo != null ? String(b.nestNo).trim() : '',
    nestNo2: b.nestNo2 != null ? String(b.nestNo2).trim() : '',
    fosterParentId: b.fosterParentId != null ? String(b.fosterParentId).trim() : '',
    // Aşı takibi (2 Doz)
    asiDose1: b.asiDose1 !== undefined ? Boolean(b.asiDose1) : undefined,
    asiDose2: b.asiDose2 !== undefined ? Boolean(b.asiDose2) : undefined,
    asiDose1Date: b.asiDose1Date ? String(b.asiDose1Date).trim() : '',
    asiDose2Date: b.asiDose2Date ? String(b.asiDose2Date).trim() : '',
    // Kayıt dışı anne/baba yalnızca bilgi alanıdır; gerçek kimlik varsa temizlenir.
    damOutside: normalizeExternalParent(b.damOutside, b.damId),
    sireOutside: normalizeExternalParent(b.sireOutside, b.sireId)
  }
}

/** Eski sürümlerden gelen alanları bugünkü hâle getirir. */
export function migrate(data) {
  const out = { ...emptyDb(), ...(data || {}) }
  out.birds = Array.isArray(out.birds) ? out.birds.filter(b => b && b.id) : []
  out.pairings = Array.isArray(out.pairings) ? out.pairings.filter(p => p && p.id) : []
  out.clutches = Array.isArray(out.clutches) ? out.clutches.filter(c => c && c.id) : []
  out.medications = Array.isArray(out.medications) ? out.medications.filter(m => m && m.id) : []
  out.vaccinations = Array.isArray(out.vaccinations) ? out.vaccinations.filter(v => v && v.id) : []
  out.treatments = Array.isArray(out.treatments) ? out.treatments.filter(t => t && t.id) : []
  out.supplements = Array.isArray(out.supplements) ? out.supplements.filter(s => s && s.id) : []
  out.settings = { ...EMPTY_DB.settings, ...(data?.settings || {}) }
  if (!Array.isArray(out.settings.codes)) out.settings.codes = []
  if (!Array.isArray(out.settings.rightCodes)) {
    out.settings.rightCodes = Array.isArray(out.settings.codes) ? [...out.settings.codes] : []
  }
  if (!Array.isArray(out.settings.leftCodes)) {
    out.settings.leftCodes = Array.isArray(out.settings.codes) ? [...out.settings.codes] : []
  }
  if (!Array.isArray(out.settings.cinsi)) out.settings.cinsi = []
  if (!Array.isArray(out.settings.medicationCategories) || out.settings.medicationCategories.length === 0) {
    out.settings.medicationCategories = [...DEFAULT_MED_CATEGORIES]
  } else {
    out.settings.medicationCategories = sortTr(out.settings.medicationCategories)
  }
  out.settings.theme = normalizeThemeId(out.settings.theme)
  out.settings.loftMode = out.settings.loftMode || 'saya'
  out.settings.loftName = out.settings.loftName || ''
  /* Çoklu kümes: eski kayıtta `coops` yoksa `loftName` (varsa) adıyla tek
     varsayılan kümes üretilir. Kuşların eksik/geçersiz `coopId` değerleri
     bu kümese bağlanır; böylece 200 mevcut kuş için toplu yazma gerekmez. */
  const rawCoops = data?.settings && Object.prototype.hasOwnProperty.call(data.settings, 'coops')
    ? data.settings.coops
    : []
  out.settings.coops = normalizeCoops(rawCoops, out.settings.loftName)
  const coopIds = new Set(out.settings.coops.map(c => c.id))
  const defaultCoopId = fallbackCoopId(out.settings.coops)
  out.settings.rightCodes = sortTr(out.settings.rightCodes)
  out.settings.leftCodes = sortTr(out.settings.leftCodes)
  if (!out.settings.codes.length) {
    out.settings.codes = sortTr([...new Set([...out.settings.rightCodes, ...out.settings.leftCodes])])
  } else {
    out.settings.codes = sortTr(out.settings.codes)
  }
  out.settings.cinsi = sortCinsi(out.settings.cinsi)

  // Aktif eşleşmiş kuşların kimlikleri:
  const activeMatedBirdIds = new Set()
  for (const p of (out.pairings || [])) {
    if (!isFormer(p)) {
      if (p.maleId) activeMatedBirdIds.add(p.maleId)
      if (p.femaleId) activeMatedBirdIds.add(p.femaleId)
    }
  }

  for (let i = 0; i < out.birds.length; i++) {
    const b = out.birds[i]
    if (b.status === 'tirgin' || b.status === 'gubrec') b.status = 'bosta'
    if (!Array.isArray(b.photos)) b.photos = []
    if (!b.coopId || !coopIds.has(b.coopId)) b.coopId = defaultCoopId

    // Giriş tarihini tespit et (YYYY-MM-DD)
    const rawDate = String(b.createdAt || b.birthDate || '').trim()
    let entryDate = ''
    if (/^\d{4}-\d{2}-\d{2}/.test(rawDate)) {
      entryDate = rawDate.slice(0, 10)
    } else {
      const dmy = rawDate.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/)
      if (dmy) entryDate = `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`
    }

    // Aşı takvimindeki tarihler (db.vaccinations)
    const vacDates = Array.isArray(out.vaccinations)
      ? out.vaccinations.map(v => String(v.date || v.createdAt || '').slice(0, 10)).filter(Boolean)
      : []

    const hasActiveMate = activeMatedBirdIds.has(b.id)
    const isDamizlik = b.status === 'damizlik'
    const isChick = isChickBird(b, hasActiveMate)

    // KESİN KURAL: Damızlık ya da mevcutta eşi olan tüm kuşlar 2 doz aşılandı olarak işaretlenir.
    // Yavru durumlu kuşların aşılarını kullanıcı kendisi ayarlar.
    if (isDamizlik || hasActiveMate) {
      b.asiDose1 = true
      b.asiDose2 = true
      b.asiDose1Date = b.asiDose1Date || '2026-11-12'
      b.asiDose2Date = b.asiDose2Date || '2026-11-24'
    } else if (!isChick) {
      // Diğer yetişkin kuşlar (boşta, uçan vb.):
      if (b.asiDose1 === undefined && b.asiDose2 === undefined) {
        b.asiDose1 = true
        b.asiDose2 = true
        b.asiDose1Date = b.asiDose1Date || '2026-11-12'
        b.asiDose2Date = b.asiDose2Date || '2026-11-24'
      }
    } else {
      // Yavru durumlu kuşlar: Kullanıcı kendisi ayarlayacak.
      // Sadece tanımsızsa varsayılan atanır; kullanıcının mevcut kararları korunur.
      if (b.asiDose1 === undefined && b.asiDose2 === undefined) {
        if (entryDate && entryDate <= '2026-11-12') {
          b.asiDose1 = true
          b.asiDose1Date = '2026-11-12'
          b.asiDose2 = false
          b.asiDose2Date = ''
        } else if (entryDate === '2026-11-24' || (vacDates.includes('2026-11-24') && entryDate === '2026-11-24')) {
          b.asiDose1 = true
          b.asiDose1Date = '2026-11-24'
          b.asiDose2 = false
          b.asiDose2Date = ''
        } else if (vacDates.some(vd => entryDate && entryDate <= vd)) {
          const matchedVac = vacDates.find(vd => entryDate <= vd)
          b.asiDose1 = true
          b.asiDose1Date = matchedVac
          b.asiDose2 = false
          b.asiDose2Date = ''
        } else {
          b.asiDose1 = false
          b.asiDose2 = false
          b.asiDose1Date = ''
          b.asiDose2Date = ''
        }
      }
    }
    out.birds[i] = normalizeBird(b)
  }

  // OTOMATİK YUVALIK / ÇİFTHANE KURTARMA & İZOLASYON (Self-Healing):
  // 1) Çifthane vs normal kümes yuva numaralarını birbirinden ayırır ve çakışan yabancı bakıcı bağlarını temizler.
  // 2) Yuvalık/çifthane numarası boşalan kuşların bilgisi aynı kümesdeki eş/ebeveyn/bakıcısından geri yüklenir.
  const birdsMapForNest = new Map(out.birds.map(b => [b.id, b]))
  const activePairsForNest = (out.pairings || []).filter(p => !p.durum || p.durum === 'simdi')
  const coopsForNest = out.settings.coops || []
  const hasCifthaneCoop = coopsForNest.some(c => isCifthaneCoop(c))

  for (let i = 0; i < out.birds.length; i++) {
    const b = out.birds[i]
    const bCoopId = resolveBirdCoopId(b, coopsForNest)
    const bCoop = coopsForNest.find(c => c.id === bCoopId)
    const bIsCift = isCifthaneCoop(bCoop)

    // Çifthane ve yuvalık alanlarını keskin biçimde ayır
    if (hasCifthaneCoop) {
      if (bIsCift) {
        if (!b.cifthaneNo && b.nestNo) b.cifthaneNo = b.nestNo
        b.nestNo = ''
        b.nestNo2 = ''
      } else {
        b.cifthaneNo = ''
      }
    }

    // Çakışan yabancı kümes bakıcı bağını temizle (örn. Çifthane #01 yavrusu -> Uçan Saya'daki kuş)
    if (b.status === 'yavru' && b.fosterParentId) {
      const fp = birdsMapForNest.get(b.fosterParentId)
      if (!fp || isGone(fp) || isConflictingCrossCoopFoster(b, fp, coopsForNest)) {
        b.fosterParentId = ''
        if (/ALTINDA\s*YAVRU/i.test(b.name || '')) b.name = ''
      }
    }

    const hasNest = Boolean((b.cifthaneNo || '').trim() || (b.nestNo || '').trim())
    if (hasNest) {
      out.birds[i] = normalizeBird(b)
      continue
    }

    if (b.status !== 'yavru') {
      // 1. Yetişkin kuş: Aynı kümesteki eşinin yuvasını/çifthanesini kontrol et
      const pair = activePairsForNest.find(p => p.maleId === b.id || p.femaleId === b.id)
      if (pair) {
        const mateId = pair.maleId === b.id ? pair.femaleId : pair.maleId
        const mate = mateId ? birdsMapForNest.get(mateId) : null
        if (mate) {
          const mateCoopId = resolveBirdCoopId(mate, coopsForNest)
          const sameCoop = mateCoopId === bCoopId
          if (sameCoop || !hasCifthaneCoop) {
            if ((bIsCift || !hasCifthaneCoop) && mate.cifthaneNo) b.cifthaneNo = mate.cifthaneNo
            if (!bIsCift && mate.nestNo) b.nestNo = mate.nestNo
            if (!bIsCift && mate.nestNo2) b.nestNo2 = mate.nestNo2
          }
          if (mate.coopId && (!b.coopId || b.coopId === defaultCoopId)) b.coopId = mate.coopId
        }
      }
    } else {
      // 2. Yavru kuş: Bakıcısının veya aynı kümesteki anne/babasının yuvasını/çifthanesini kontrol et
      let parentNest = ''
      let parentCifthane = ''
      let parentCoopId = ''

      if (b.fosterParentId) {
        const fp = birdsMapForNest.get(b.fosterParentId)
        if (fp && !isGone(fp)) {
          parentCifthane = fp.cifthaneNo || ''
          parentNest = fp.nestNo || ''
          parentCoopId = fp.coopId || ''
        } else {
          b.fosterParentId = ''
        }
      }
      if (!parentNest && !parentCifthane) {
        const sire = b.sireId ? birdsMapForNest.get(b.sireId) : null
        const dam = b.damId ? birdsMapForNest.get(b.damId) : null
        const sireSameCoop = sire && (resolveBirdCoopId(sire, coopsForNest) === bCoopId || !hasCifthaneCoop)
        const damSameCoop = dam && (resolveBirdCoopId(dam, coopsForNest) === bCoopId || !hasCifthaneCoop)
        parentCifthane = (sireSameCoop ? sire?.cifthaneNo : '') || (damSameCoop ? dam?.cifthaneNo : '') || ''
        parentNest = (sireSameCoop ? sire?.nestNo : '') || (damSameCoop ? dam?.nestNo : '') || ''
        parentCoopId = (sireSameCoop ? sire?.coopId : '') || (damSameCoop ? dam?.coopId : '') || ''
      }
      if ((bIsCift || !hasCifthaneCoop) && parentCifthane) b.cifthaneNo = parentCifthane
      if (!bIsCift && parentNest) b.nestNo = parentNest
      if (parentCoopId && (!b.coopId || b.coopId === defaultCoopId)) b.coopId = parentCoopId
    }
    out.birds[i] = normalizeBird(b)
  }

  /* KLİPS LİSTESİ: Yalnızca ayarlar ilk kez oluşturulurken veya boşken
     kuşların üzerindeki kodlar listeye aktarılır. Kullanıcı bir klipsi ayarlardan sildiyse
     her açılışta veya senkronizasyonda zorla geri yüklenmez! */
  const birdCodes = out.birds.flatMap(b => [b.code, b.leftCode, b.rightCode]).filter(Boolean)
  if (birdCodes.length) {
    if (!out.settings.codes || !out.settings.codes.length) {
      out.settings.codes = sortTr([...new Set([...(out.settings.codes || []), ...birdCodes])])
    }
    if (!out.settings.rightCodes || !out.settings.rightCodes.length) {
      out.settings.rightCodes = sortTr([...new Set([...(out.settings.rightCodes || []), ...birdCodes])])
    }
    if (!out.settings.leftCodes || !out.settings.leftCodes.length) {
      out.settings.leftCodes = sortTr([...new Set([...(out.settings.leftCodes || []), ...birdCodes])])
    }
    if (!Array.isArray(out.settings.singleCodes) || out.settings.singleCodes.length === 0) {
      out.settings.singleCodes = sortTr([...new Set(birdCodes.filter(c => !isDualCode(c)))])
    }
    if (!Array.isArray(out.settings.dualCodes) || out.settings.dualCodes.length === 0) {
      out.settings.dualCodes = sortTr([...new Set([...birdCodes.filter(c => isDualCode(c)), 'KIRMIZI-SARI-SİYAH KLİPS', 'BOŞ SLOT'])])
    } else {
      if (!out.settings.dualCodes.some(c => trSearch(c) === trSearch('KIRMIZI-SARI-SİYAH KLİPS') || trSearch(c) === trSearch('KIRMIZI-SARI-SIYAH KLİPS'))) {
        out.settings.dualCodes = sortTr([...out.settings.dualCodes, 'KIRMIZI-SARI-SİYAH KLİPS'])
      }
      if (!out.settings.dualCodes.some(c => trSearch(c) === 'bos slot')) {
        out.settings.dualCodes = sortTr([...out.settings.dualCodes, 'BOŞ SLOT'])
      }
    }
  }

  /* CİNS LİSTESİ KÜMES BAZINDA TUTULUR.
     Eski tek ortak liste (`settings.cinsi`) artık kümelere dağıtılmaz;
     her kümesin listesi kendi kuşlarının `cinsi` alanından türetilir,
     kullanıcının elle eklediği cinsler `coopCinsi` altında saklanır.
     Böylece bir kümesin cinsleri başka kümesde görünmez (kuş listesi
     izolasyonuyla aynı kural). Eski `cinsi` alanı uyumluluk için kalır. */
  const rawCinsiMap = (out.settings.coopCinsi && typeof out.settings.coopCinsi === 'object')
    ? out.settings.coopCinsi
    : {}
  const coopCinsi = {}
  for (const coop of out.settings.coops) {
    const stored = Array.isArray(rawCinsiMap[coop.id]) ? rawCinsiMap[coop.id] : []
    const own = out.birds.filter(b => b.coopId === coop.id).map(b => b.cinsi).filter(Boolean)
    coopCinsi[coop.id] = sortCinsi([...new Set([...stored, ...own])])
  }
  out.settings.coopCinsi = coopCinsi
  const birdMap = new Map((out.birds || []).map(b => [b.id, b]))
  const pairMap = new Map()
  const cleanPairings = []

  for (const raw of out.pairings) {
    if (!raw || !raw.id) continue
    const p = { ...raw }
    if (!Array.isArray(p.chickIds)) p.chickIds = []

    // KURAL: Eşlerden biri satılmış, kaçmış veya ölmüşse (isGone) ya da
    // kuş kaydı sistemde hiç yoksa, bu çiftleşme otomatik olarak 'eski' eş konumuna geçer!
    const male = p.maleId ? birdMap.get(p.maleId) : null
    const female = p.femaleId ? birdMap.get(p.femaleId) : null
    const maleGone = !male || isGone(male)
    const femaleGone = !female || isGone(female)

    if (maleGone || femaleGone) {
      p.durum = 'eski'
    } else if (p.durum !== 'eski') {
      p.durum = 'simdi'
    }

    const key = (p.maleId || p.femaleId) ? `${p.maleId || ''}_${p.femaleId || ''}` : p.id

    if (!pairMap.has(key)) {
      pairMap.set(key, p)
      cleanPairings.push(p)
    } else {
      const existing = pairMap.get(key)
      // Yavruları birleştir
      existing.chickIds = [...new Set([...(existing.chickIds || []), ...(p.chickIds || [])])]
      // Eğer kopyalardan biri 'simdi' ise (ve iki taraf da canlıysa) ana kaydı 'simdi' yap
      if (p.durum === 'simdi' && !maleGone && !femaleGone) existing.durum = 'simdi'
      // Notları birleştir
      if (p.notes && !existing.notes?.includes(p.notes)) {
        existing.notes = existing.notes ? `${existing.notes} · ${p.notes}` : p.notes
      }
    }
  }
  out.pairings = cleanPairings
  out.version = SCHEMA_VERSION
  return out
}