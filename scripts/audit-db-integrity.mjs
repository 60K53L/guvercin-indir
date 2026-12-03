/**
 * GÜVERCİN SOY TAKİP - KAPSAMLI SİSTEM VE VERİTABANI BÜTÜNLÜK DENETÇİSİ
 *
 * Bu script tüm iş kurallarını (business logic), sayaçları,
 * ilişkileri, olası saçmalıkları ve anomalileri tarar.
 */

import { isGone, isFormer, trUpper, canonicalDualKey, findDuplicateDualCodesInList } from '../src/lib.js'
import { coopStats, coopMatingBreakdown, coopList } from '../src/coops.js'
import { migrate } from '../src/schema.js'

export function auditDatabase(rawDb) {
  const db = migrate(rawDb)
  const issues = []
  const warnings = []
  const info = []

  const birds = db.birds || []
  const pairings = db.pairings || []
  const clutches = db.clutches || []
  const settings = db.settings || {}
  const coops = coopList(db)
  const coopIds = new Set(coops.map(c => c.id))

  const birdMap = new Map(birds.map(b => [b.id, b]))

  // 1. KUŞLARIN DENETİMİ
  const seenRingNumbers = new Map() // foot + code + number -> [birdId]

  for (const b of birds) {
    if (!b.id) {
      issues.push({ type: 'BIRD_NO_ID', detail: 'ID alanı olmayan kuş kaydı tespit edildi!' })
      continue
    }

    // A. Kendisiyle soy bağı
    if (b.sireId && b.sireId === b.id) {
      issues.push({ type: 'CIRCULAR_PARENT', birdId: b.id, name: b.name, detail: 'Kuş kendi kendisinin babası (sireId === id) olarak kaydedilmiş!' })
    }
    if (b.damId && b.damId === b.id) {
      issues.push({ type: 'CIRCULAR_PARENT', birdId: b.id, name: b.name, detail: 'Kuş kendi kendisinin annesi (damId === id) olarak kaydedilmiş!' })
    }
    if (b.sireId && b.damId && b.sireId === b.damId) {
      issues.push({ type: 'SAME_PARENTS', birdId: b.id, name: b.name, detail: 'Kuşun annesi ve babası aynı kuş olarak kaydedilmiş (sireId === damId)!' })
    }

    // B. Anne ve baba cinsiyet tutarlılığı
    if (b.sireId) {
      const sire = birdMap.get(b.sireId)
      if (sire && sire.sex && sire.sex !== 'M') {
        warnings.push({ type: 'SIRE_NOT_MALE', birdId: b.id, sireId: sire.id, detail: `Babanın cinsiyeti Erkek değil (${sire.sex})!` })
      }
    }
    if (b.damId) {
      const dam = birdMap.get(b.damId)
      if (dam && dam.sex && dam.sex !== 'F') {
        warnings.push({ type: 'DAM_NOT_FEMALE', birdId: b.id, damId: dam.id, detail: `Annenin cinsiyeti Dişi değil (${dam.sex})!` })
      }
    }

    // C. Cinsiyet & Durum Uyuşmazlığı
    if (b.status === 'yavru' && (b.sex === 'M' || b.sex === 'F')) {
      warnings.push({ type: 'CHICK_WITH_SEX', birdId: b.id, name: b.name, detail: `Durumu 'yavru' olan kuşa yetişkin cinsiyeti verilmiş (${b.sex}). Yavruluktan çıktıysa durumu 'bosta' veya 'damizlik' olmalı.` })
    }

    // D. Giden kuş kontrolü (satıldı, kaçtı, öldü)
    if (isGone(b)) {
      if (b.nestNo || b.nestNo2 || b.cifthaneNo) {
        warnings.push({ type: 'GONE_BIRD_HAS_NEST', birdId: b.id, name: b.name, status: b.status, detail: `Satılan/Kaçan/Ölen (${b.status}) kuşun üzerinde yuvalık/çifthane numarası kalmış (#${b.nestNo || b.nestNo2 || b.cifthaneNo})!` })
      }
    }

    // E. Kümes geçerliliği
    if (b.coopId && !coopIds.has(b.coopId)) {
      issues.push({ type: 'INVALID_COOP', birdId: b.id, name: b.name, coopId: b.coopId, detail: `Kuşun kümesi (${b.coopId}) tanımlı kümesler arasında bulunamadı!` })
    }

    // F. Ayak numarası mükerrerliği
    for (const foot of ['left', 'right']) {
      const c = foot === 'left' ? b.leftCode : b.rightCode
      const n = foot === 'left' ? b.leftNumber : b.rightNumber
      if (c && n && !isGone(b)) {
        const key = `${foot}:${trUpper(c)}:${n}`
        if (!seenRingNumbers.has(key)) seenRingNumbers.set(key, [])
        seenRingNumbers.get(key).push(b)
      }
    }
  }

  // Mükerrer künye/ayak no kontrolü
  for (const [key, list] of seenRingNumbers.entries()) {
    if (list.length > 1) {
      // Aynı cinsiyette mi?
      const males = list.filter(x => x.sex === 'M')
      const females = list.filter(x => x.sex === 'F')
      if (males.length > 1 || females.length > 1) {
        warnings.push({
          type: 'DUPLICATE_FOOT_NUMBER',
          key,
          birds: list.map(x => `${x.name || x.id} (${x.sex})`),
          detail: `Canlı kuşlarda aynı ayak+renk+numara kombinasyonu birden fazla kuşa verilmiş: ${key} (${list.map(x => x.name || x.id).join(', ')})`
        })
      }
    }
  }

  // 2. ÇİFTLEŞMELERİN (PAIRINGS) DENETİMİ
  const activeMatesByMale = new Map()
  const activeMatesByFemale = new Map()

  for (const p of pairings) {
    if (!p.id) {
      issues.push({ type: 'PAIRING_NO_ID', detail: 'ID alanı olmayan çiftleşme kaydı!' })
      continue
    }

    if (p.maleId && p.femaleId && p.maleId === p.femaleId) {
      issues.push({ type: 'PAIRING_SAME_BIRD', pairingId: p.id, detail: 'Erkek ve dişi aynı kuş ID’sine sahip!' })
    }

    const male = p.maleId ? birdMap.get(p.maleId) : null
    const female = p.femaleId ? birdMap.get(p.femaleId) : null

    // Kopuk çiftleşme (kuş silinmiş)
    if (p.maleId && !male) {
      warnings.push({ type: 'ORPHAN_PAIRING_MALE', pairingId: p.id, detail: `Erkek kuş (${p.maleId}) sistemde bulunamadı (silinmiş olabilir).` })
    }
    if (p.femaleId && !female) {
      warnings.push({ type: 'ORPHAN_PAIRING_FEMALE', pairingId: p.id, detail: `Dişi kuş (${p.femaleId}) sistemde bulunamadı (silinmiş olabilir).` })
    }

    // Aktif eş kontrolü (Poligami tespiti)
    if (!isFormer(p)) {
      if (male && !isGone(male)) {
        if (!activeMatesByMale.has(male.id)) activeMatesByMale.set(male.id, [])
        activeMatesByMale.get(male.id).push(p)
      }
      if (female && !isGone(female)) {
        if (!activeMatesByFemale.has(female.id)) activeMatesByFemale.set(female.id, [])
        activeMatesByFemale.get(female.id).push(p)
      }
    }

    // Yavru (chickIds) tutarlılığı
    for (const chId of (p.chickIds || [])) {
      const chick = birdMap.get(chId)
      if (!chick) {
        warnings.push({ type: 'PAIRING_CHICK_NOT_FOUND', pairingId: p.id, chickId: chId, detail: `Çiftleşmeye bağlı yavru (${chId}) kuş listesinde bulunamadı.` })
      } else {
        if (p.maleId && chick.sireId && chick.sireId !== p.maleId) {
          warnings.push({ type: 'CHICK_SIRE_MISMATCH', chickId: chId, detail: `Yavrunun babası (${chick.sireId}) çiftleşmedeki erkekle (${p.maleId}) uyuşmuyor!` })
        }
        if (p.femaleId && chick.damId && chick.damId !== p.femaleId) {
          warnings.push({ type: 'CHICK_DAM_MISMATCH', chickId: chId, detail: `Yavrunun annesi (${chick.damId}) çiftleşmedeki dişiyle (${p.femaleId}) uyuşmuyor!` })
        }
      }
    }
  }

  // Birden fazla aktif eşi olan canlı kuşlar
  for (const [mId, list] of activeMatesByMale.entries()) {
    if (list.length > 1) {
      const m = birdMap.get(mId)
      warnings.push({ type: 'MULTIPLE_ACTIVE_MATES', birdId: mId, name: m?.name, count: list.length, detail: `Erkek kuşun (${m?.name || mId}) aynı anda birden fazla (${list.length}) aktif eşi tanımlı!` })
    }
  }
  for (const [fId, list] of activeMatesByFemale.entries()) {
    if (list.length > 1) {
      const f = birdMap.get(fId)
      warnings.push({ type: 'MULTIPLE_ACTIVE_MATES', birdId: fId, name: f?.name, count: list.length, detail: `Dişi kuşun (${f?.name || fId}) aynı anda birden fazla (${list.length}) aktif eşi tanımlı!` })
    }
  }

  // 3. SAYIM VE İSTATİSTİK TUTARLILIKLARI
  const statsAll = coopStats(db, '')
  const totalAlive = birds.filter(b => !isGone(b)).length
  const totalGone = birds.filter(b => isGone(b)).length
  const totalMating = birds.filter(b => !isGone(b) && b.status === 'damizlik').length
  const totalChicks = birds.filter(b => !isGone(b) && b.status === 'yavru').length
  const totalFlying = birds.filter(b => !isGone(b) && (b.status === 'ucurmalik' || b.status === 'ucan_kumesi')).length
  const totalUnpaired = birds.filter(b => !isGone(b) && b.status === 'bosta').length

  info.push(`Toplam Kuş: ${birds.length} (Canlı: ${totalAlive}, Satılan/Kaçan/Ölen: ${totalGone})`)
  info.push(`Canlı Dağılımı: Damızlık: ${totalMating}, Yavru: ${totalChicks}, Uçan Kuş: ${totalFlying}, Boşta: ${totalUnpaired}`)
  info.push(`Cinsiyet Dağılımı: Erkek: ${statsAll.male}, Dişi: ${statsAll.female}, Belirsiz/Yavru: ${totalAlive - statsAll.male - statsAll.female}`)
  info.push(`Eşleşmeler: ${statsAll.mated} eşli kuş, ${statsAll.pairs} aktif çift`)

  if (statsAll.total !== totalAlive) {
    issues.push({ type: 'STAT_MISMATCH', detail: `coopStats total (${statsAll.total}) ile canlı kuş sayısı (${totalAlive}) uyuşmuyor!` })
  }

  return { issues, warnings, info }
}
