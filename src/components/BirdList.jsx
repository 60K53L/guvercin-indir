import { useMemo, useState, useCallback, useEffect, useRef } from 'react'
import { SEX, ringOf, compareBirds, statusLabel, isFormer, sortTr, statusFilterOptions, treatmentStatusLabel, foldTr, isDualCode, isTripleKlipsCode, isEmptySlotKlips, footCode, footNumber, dispTr, ringChip, ringMatch, trSearch, isGone, fmtDate, isAutoChickName, isKactiPending, kactiRemainingLabel, kactiRemainingHours, getVaccineInfo, readSessionState, writeSessionState } from '../lib.js'
import { coopMatingBreakdown, resolveBirdCoopId, coopList, sortCinsi, isCifthaneCoop as isCifthaneHelper, normNestNo, isConflictingCrossCoopFoster } from '../coops.js'
import { PhotoImg, openPhoto } from './PhotoViewer.jsx'
import Ring from './Ring.jsx'
import CodePicker from './CodePicker.jsx'
import CoopTag from './CoopTag.jsx'
import { ENABLE_LOFT_CHECK } from './LoftCheck.jsx'
import { fitFontSize } from '../fitText.js'

// Kuş listesinin dikey kaydırma pozisyonunu saklar.
// Kullanıcı profil kartına gidip "KUŞ LİSTESİNE DÖN" dediğinde kalınan yere döner.
let savedBirdListScroll = 0
try {
  const s = sessionStorage.getItem('guvercin:bird_list_scroll')
  if (s) savedBirdListScroll = Number(s) || 0
} catch {}

const FILTERS_STORAGE_KEY = 'guvercin:bird_list_filters'

export default function BirdList({ db, allDb, stats, onOpen, onNew, activeCoop, onBirdReturned, onBirdDefinitiveKacti }) {
  const coops = useMemo(() => coopList(db), [db.settings])
  const [initFilters] = useState(() => readSessionState(FILTERS_STORAGE_KEY))
  const [q, setQ] = useState(() => initFilters.q || '')
  const [sex, setSex] = useState(() => initFilters.sex || '')
  const [status, setStatus] = useState(() => initFilters.status || '')
  const [code, setCode] = useState(() => initFilters.code || '')
  const [cinsi, setCinsi] = useState(() => initFilters.cinsi || '')
  const [photoOnly, setPhotoOnly] = useState(() => Boolean(initFilters.photoOnly))
  // Cinsiyeti girilmemiş kuşları topluca bulmak için. Yeni kuş kaydında
  // cinsiyet boş kalabiliyor; o kuşlar eş listesinde de görünmediği için
  // eksikleri görmek zorlaşıyordu.
  const [sexMissing, setSexMissing] = useState(() => Boolean(initFilters.sexMissing))
  const [uncheckedOnly, setUncheckedOnly] = useState(() => Boolean(initFilters.uncheckedOnly))
  const [showMated, setShowMated] = useState(() => Boolean(initFilters.showMated))
  const [isNarrowScreen, setIsNarrowScreen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 720 : false
  )

  useEffect(() => {
    const onResize = () => setIsNarrowScreen(window.innerWidth <= 720)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // Sayfa kaydırıldıkça pozisyonu güncelle
  useEffect(() => {
    const el = document.querySelector('.body')
    if (!el) return
    const onScroll = () => {
      savedBirdListScroll = el.scrollTop
      try {
        sessionStorage.setItem('guvercin:bird_list_scroll', String(el.scrollTop))
      } catch {}
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [])

  // Listeye geri dönüldüğünde kalınan scroll pozisyonunu geri yükle
  useEffect(() => {
    const el = document.querySelector('.body')
    if (!el || savedBirdListScroll <= 0) return

    const restore = () => {
      if (el && savedBirdListScroll > 0) {
        el.scrollTop = savedBirdListScroll
      }
    }

    restore()
    const raf = requestAnimationFrame(restore)
    const t1 = setTimeout(restore, 40)
    const t2 = setTimeout(restore, 120)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(t1)
      clearTimeout(t2)
    }
  }, [])

  // Kuş satırına tıklandığında anlık scroll pozisyonunu kesin olarak kaydet
  const handleOpenBird = useCallback((id) => {
    const el = document.querySelector('.body')
    if (el) {
      savedBirdListScroll = el.scrollTop
      try {
        sessionStorage.setItem('guvercin:bird_list_scroll', String(el.scrollTop))
      } catch {}
    }
    onOpen(id)
  }, [onOpen])

  // "Klips Rengiyle Bul": sağ/sol ayak klips rengi seçimi ve bulucu penceresi.
  const [rightSel, setRightSel] = useState(() => initFilters.rightSel || '')
  const [leftSel, setLeftSel] = useState(() => initFilters.leftSel || '')
  const [findOpen, setFindOpen] = useState(false)
  const [nestFilter, setNestFilter] = useState(() => initFilters.nestFilter || '')
  const prevCoopIdRef = useRef(activeCoop?.id)

  useEffect(() => {
    if (prevCoopIdRef.current !== activeCoop?.id) {
      prevCoopIdRef.current = activeCoop?.id
      setNestFilter('')
    }
  }, [activeCoop?.id])

  useEffect(() => {
    writeSessionState(FILTERS_STORAGE_KEY, {
      q, sex, status, code, cinsi, photoOnly, sexMissing, uncheckedOnly, showMated, nestFilter, rightSel, leftSel
    })
  }, [q, sex, status, code, cinsi, photoOnly, sexMissing, uncheckedOnly, showMated, nestFilter, rightSel, leftSel])

  const isCifthaneCoop = useMemo(() => isCifthaneHelper(activeCoop), [activeCoop])

  const birdScopedNest = useCallback((b) => {
    const bCoopId = resolveBirdCoopId(b, coops)
    const bCoop = coops.find(c => c.id === bCoopId)
    const bIsCift = isCifthaneHelper(bCoop)
    const num = normNestNo(bIsCift ? b.cifthaneNo : b.nestNo)
    if (!num) return null
    return {
      coopId: bCoopId,
      coopName: bCoop?.name || 'KÜMES',
      coopOrder: bCoop?.order ?? 999,
      isCift: bIsCift,
      num,
      key: `${bCoopId}::${bIsCift ? 'cift' : 'yuva'}::${num}`
    }
  }, [coops])

  const rows = useMemo(() => {
    // Türkçe arama: foldTr, ı/İ/i/I harflerinin hepsini aynı forma indirger.
    const tokens = foldTr(q.trim()).split(/\s+/).filter(Boolean)

    return db.birds
      .filter(b => {
        if (sex === '?' ? (b.sex !== '?' && Boolean(b.sex)) : (sex && b.sex !== sex)) return false
        if (status && (b.status || '') !== status) return false
        if (code === '__gone__') {
          if (!isGone(b)) return false
        } else if (code === '__none__') {
          if (isGone(b) || (b.code || b.leftCode || b.rightCode || '').trim()) return false
        } else if (code) {
          if (isGone(b)) return false
          const bCodes = [b.code, b.leftCode, b.rightCode].filter(Boolean)
          if (!bCodes.some(c => matchesExactKlipsCode(c, code))) return false
        }
        if (cinsi && (b.cinsi || '') !== cinsi) return false
        if (nestFilter) {
          const nInfo = birdScopedNest(b)
          const n2Key = (!nInfo?.isCift && b.nestNo2) ? `${resolveBirdCoopId(b, coops)}::yuva::${normNestNo(b.nestNo2)}` : ''
          if ((!nInfo || nInfo.key !== nestFilter) && n2Key !== nestFilter) return false
        }
        if (photoOnly && !(b.photos || []).length) return false
        if (sexMissing && b.sex) return false
        if (uncheckedOnly && b.checkedAt) return false
        if (rightSel && !birdHasClipColor(b, rightSel, 'right')) return false
        if (leftSel && !birdHasClipColor(b, leftSel, 'left')) return false
        if (!tokens.length) return true
        const nInfo = birdScopedNest(b)
        const nestHay = nInfo
          ? (nInfo.isCift ? `#${nInfo.num} ÇİFTHANE ${nInfo.num}` : `#${nInfo.num} YUVALIK ${nInfo.num} YUVA ${nInfo.num}`)
          : ''
        const hay = foldTr([
          b.name, b.code, b.leftCode, b.rightCode, b.number,
          b.leftNumber, b.rightNumber,
          nestHay,
          b.cinsi, b.line, b.color, b.notes,
          b.federationRing, b.chipNo, b.strain, ringOf(b)
        ].filter(Boolean).join(' '))
        return tokens.every(tok => hay.includes(tok))
      })
      .sort(compareBirds)
  }, [db.birds, q, sex, status, code, cinsi, nestFilter, photoOnly, sexMissing, uncheckedOnly, rightSel, leftSel, birdScopedNest, coops])

  // Sonuç sayısında ölen/kaçan/satılan kuşlar sayılmaz; bunlar ayrı
  // kategoride listelenir ve toplam hesaba dahil değildir.
  const resultCount = code === '__gone__'
    ? rows.length
    : rows.filter(b => !isGone(b)).length

  // Künye kodları TÜRKÇE alfabetik.
  // Kuşların hem code, hem leftCode, hem rightCode alanları taranır.
  const codes = useMemo(() => {
    const set = new Set()
    for (const b of db.birds) {
      if (isGone(b)) continue
      if (b.code) set.add(b.code)
      if (b.leftCode) set.add(b.leftCode)
      if (b.rightCode) set.add(b.rightCode)
    }
    set.add('BOŞ SLOT')
    return sortTr([...set].filter(Boolean))
  }, [db.birds])

  const cinsiler = useMemo(
    () => sortCinsi([...new Set(db.birds.map(b => b.cinsi).filter(Boolean))]),
    [db.birds]
  )

  const nestOptions = useMemo(() => {
    const byKey = new Map()
    for (const b of db.birds) {
      const info = birdScopedNest(b)
      if (!info) continue
      // Aktif kümes seçiliyken yalnızca o kümesin kendi yuvalık/çifthane sayıları gösterilir;
      // başka kümeslerin yuvalıkları veya çifthane sayıları kesinlikle karışmaz.
      if (activeCoop && info.coopId !== activeCoop.id) continue
      if (!byKey.has(info.key)) {
        const typeLabel = info.isCift ? 'Çifthane' : 'Yuvalık'
        byKey.set(info.key, {
          value: info.key,
          label: activeCoop ? `${typeLabel} #${info.num}` : `${info.coopName} · ${typeLabel} #${info.num}`,
          coopOrder: info.coopOrder,
          coopName: info.coopName,
          num: info.num
        })
      }
    }
    return [...byKey.values()].sort((a, b) => {
      if (!activeCoop && a.coopOrder !== b.coopOrder) return a.coopOrder - b.coopOrder
      if (!activeCoop && a.coopName !== b.coopName) return a.coopName.localeCompare(b.coopName, 'tr')
      const na = parseInt(a.num, 10)
      const nb = parseInt(b.num, 10)
      if (!isNaN(na) && !isNaN(nb)) return na - nb
      return a.num.localeCompare(b.num, 'tr')
    })
  }, [db.birds, activeCoop, birdScopedNest])

  const hasFilter = Boolean(q || sex || status || code || cinsi || nestFilter || photoOnly || sexMissing || uncheckedOnly || rightSel || leftSel)
  function resetFilters() {
    setQ(''); setSex(''); setStatus(''); setCode(''); setCinsi(''); setNestFilter('')
    setPhotoOnly(false); setSexMissing(false); setUncheckedOnly(false)
    setRightSel(''); setLeftSel('')
    try { sessionStorage.removeItem(FILTERS_STORAGE_KEY) } catch {}
  }

  // Cinsiyeti eksik kuş sayısı — filtre başlığında gösterilir.
  const sexMissingCount = useMemo(
    () => db.birds.filter(b => !b.sex).length,
    [db.birds]
  )

  // Kümeste henüz kontrol edilmemiş kuş sayısı
  const uncheckedCount = useMemo(
    () => db.birds.filter(b => !b.checkedAt).length,
    [db.birds]
  )

  // Kuşların aktif hastalık kayıtları
  const activeTreatmentsMap = useMemo(() => {
    const map = new Map()
    for (const t of (db.treatments || [])) {
      if ((t.status === 'aktif' || t.status === 'karantina') && t.birdId) {
        if (!map.has(t.birdId)) map.set(t.birdId, t)
      }
    }
    return map
  }, [db.treatments])

  const birdsById = useMemo(() => {
    const list = allDb?.birds || db.birds || []
    return new Map(list.map(b => [b.id, b]))
  }, [allDb, db.birds])

  // Kuşların aktif eş bağları haritası: birdId -> { pairing, mateId, mateBird }
  const activePairingsMap = useMemo(() => {
    const sourceDb = allDb || db
    const map = new Map()
    for (const p of (sourceDb.pairings || [])) {
      if (isFormer(p)) continue
      const m = birdsById.get(p.maleId)
      const f = birdsById.get(p.femaleId)
      if (p.maleId) map.set(p.maleId, { pairing: p, mateId: p.femaleId, mateBird: f })
      if (p.femaleId) map.set(p.femaleId, { pairing: p, mateId: p.maleId, mateBird: m })
    }
    return map
  }, [allDb, db.pairings, birdsById])

  const fosterChicksMap = useMemo(() => {
    const map = new Map()
    const allBirds = allDb?.birds || db.birds || []

    const normNest = (v) => {
      const s = String(v ?? '').trim()
      return /^\d+$/.test(s) ? String(parseInt(s, 10)).padStart(2, '0') : s
    }

    const addFoster = (parentId, chick) => {
      if (!parentId || !chick) return
      if (isGone(chick)) return
      // Kuş kendi öz yavrusuna evlatlık bakamaz (öz anne/baba evlatlık sayılamaz)
      if (chick.sireId === parentId || chick.damId === parentId) return

      const parent = birdsById.get(parentId)
      if (!parent || isGone(parent)) return

      if (!map.has(parentId)) map.set(parentId, [])
      const list = map.get(parentId)
      if (!list.some(x => x.id === chick.id)) {
        list.push(chick)
      }
    }

    // 1. Yavruları dolaş ve bakıcıları / çifthaneleri eşleştir
    for (const b of allBirds) {
      if (b.status !== 'yavru' || isGone(b)) continue

      const chickCoopId = resolveBirdCoopId(b, coops)
      const chickCoop = coops.find(c => c.id === chickCoopId)
      const isChickInCifthane = isCifthaneHelper(chickCoop)

      // A. Doğrudan fosterParentId atanmışsa:
      if (b.fosterParentId) {
        const fp = birdsById.get(b.fosterParentId)
        if (!fp || isConflictingCrossCoopFoster(b, fp, coops)) {
          // Çakışan yabancı kümes bakıcı bağı yok sayılır
        } else {
          addFoster(b.fosterParentId, b)
          // Eğer bakıcı kuşun eşi varsa, eşinin altına da ekle (böylece hem dişi hem erkek altında evlatlık görünür)!
          const mateInfo = activePairingsMap.get(b.fosterParentId)
          if (mateInfo?.mateId) {
            addFoster(mateInfo.mateId, b)
          } else {
            // Resmi eşleşme tablosunda olmasa bile YALNIZCA ÇİFTHANE KÜMESİNDE karşı cins bir damızlık varsa ona da ekle:
            const fpCoopId = resolveBirdCoopId(fp, coops)
            const fpCoop = coops.find(c => c.id === fpCoopId)
            const isFpInCifthane = isCifthaneHelper(fpCoop)
            if (isFpInCifthane) {
              const fpNest = normNest(fp.cifthaneNo)
              if (fpNest) {
                const partner = allBirds.find(x =>
                  x.id !== fp.id &&
                  x.status !== 'yavru' &&
                  !isGone(x) &&
                  resolveBirdCoopId(x, coops) === fpCoopId &&
                  normNest(x.cifthaneNo) === fpNest &&
                  x.sex && fp.sex && x.sex !== fp.sex
                )
                if (partner) addFoster(partner.id, b)
              }
            }
          }
        }
      }

      // B. Çifthanedeki emanet / evlatlık yavrular:
      // KURAL: Otomatik çifthane eşleşmesi YALNIZCA ÇİFTHANE KÜMESİNDE ve AYNI KÜMESTEYSE geçerlidir!
      // Tahta kümes veya diğer normal kümeslerdeki yuva numaraları (nestNo) çifthane ile KESİNLİKLE karışmaz!
      const chickNest = isChickInCifthane ? normNest(b.cifthaneNo) : ''
      if (isChickInCifthane && chickNest) {
        for (const adult of allBirds) {
          if (adult.status === 'yavru' || isGone(adult)) continue
          // Yetişkin kuş da AYNI ÇİFTHANE KÜMESİNDE olmalıdır!
          const adultCoopId = resolveBirdCoopId(adult, coops)
          if (adultCoopId !== chickCoopId) continue
          const adultNest = normNest(adult.cifthaneNo)
          if (adultNest && adultNest === chickNest) {
            const isOwnKid = (adult.sex === 'M' && b.sireId === adult.id) || (adult.sex === 'F' && b.damId === adult.id)
            if (!isOwnKid) {
              addFoster(adult.id, b)
            }
          }
        }
      }
    }

    // 2. ÇİFTHANE ÇİFTLERİ ARASINDA EŞİTLEME:
    // YALNIZCA ÇİFTHANE KÜMESİNDEKİ damızlık çiftler için:
    // Aynı çifthanede bulunan damızlık çiftler (Erkek ve Dişi) ortak yuva paylaştıklarından,
    // altlarındaki evlatlık yavrular her ikisinde de BİREBİR AYNI görünmelidir!
    const cifthaneAdults = new Map() // coopId_cifthaneNo -> [adults]
    for (const b of allBirds) {
      if (b.status === 'yavru' || isGone(b)) continue
      const bCoopId = resolveBirdCoopId(b, coops)
      const bCoop = coops.find(c => c.id === bCoopId)
      if (!isCifthaneHelper(bCoop)) continue // Tahta kümes veya diğer kümesler dahil edilmez!
      const n = normNest(b.cifthaneNo)
      if (n) {
        const key = `${bCoopId}_${n}`
        if (!cifthaneAdults.has(key)) cifthaneAdults.set(key, [])
        cifthaneAdults.get(key).push(b)
      }
    }

    for (const [, adults] of cifthaneAdults.entries()) {
      if (adults.length > 1) {
        // Bu çifthanedeki tüm yetişkinlerin baktığı yavruları tek havuzda topla
        const pool = []
        for (const ad of adults) {
          const list = map.get(ad.id) || []
          for (const ch of list) {
            if (!pool.some(x => x.id === ch.id)) pool.push(ch)
          }
        }
        // Havuzdaki tüm evlatlık yavruları çifthanedeki tüm yetişkin damızlıklara (hem Erkek hem Dişi) kopyala
        if (pool.length > 0) {
          for (const ad of adults) {
            map.set(ad.id, [...pool])
          }
        }
      }
    }

    return map
  }, [allDb, db.birds, activePairingsMap, birdsById, coops])

  // Gruplama ve Çifthane Numarası Sıralaması
  const groups = useMemo(() => {
    const map = new Map()

    for (const b of rows) {
      const gone = isGone(b)
      const c = (b.code || '').trim()

      // Çifthane numarasını yalnızca ÇİFTHANE kümesindeyken tespit et (normal kümeslerin yuvalık no'suyla karışmaz)
      let normNest = ''
      if (isCifthaneCoop) {
        let rawNest = b.cifthaneNo || ''
        if (!rawNest && b.fosterParentId) {
          const fp = birdsById.get(b.fosterParentId)
          if (fp) {
            const fpCoopId = resolveBirdCoopId(fp, coops)
            if (isCifthaneHelper(coops.find(c => c.id === fpCoopId))) {
              rawNest = fp.cifthaneNo || ''
            }
          }
        }
        normNest = normNestNo(rawNest)
      }

      const isTripleCode = isDualCode(c) && (Boolean(ringMatch(c)?.isTriple) || trSearch(c).includes('KIRMIZI SARI SIYAH'))

      let key = ''
      if (gone) {
        key = '__gone__'
      } else if (isCifthaneCoop && normNest) {
        // ÇİFTHANE KÜMESİNDE: Çifthane numarasına göre gruplanır (01 Numaralı Çifthane, 02 Numaralı Çifthane...)!
        key = `nest_${normNest}`
      } else if (isTripleCode) {
        // Çifthane DIŞINDAKİ kümeslerde soysuz klipsi kendi klips rengi altında bağımsız bir renk grubu olarak listelenir!
        key = c
      } else {
        // DİĞER KÜMESLERDE: Klips rengine göre gruplanır (Kırmızı Klips, Sarı Klips...)!
        key = c || '__none__'
      }

      if (!map.has(key)) {
        map.set(key, {
          key,
          code: gone ? '' : c,
          title: gone ? 'ÖLEN / KAÇTI / SATILDI' : (isCifthaneCoop && normNest ? `${normNest} NUMARALI ÇİFTHANE` : (c || 'KLİPSSİZ / TANIMSIZ')),
          isNone: !c && !gone && !(isCifthaneCoop && normNest),
          isGone: gone,
          nestNo: (isCifthaneCoop && normNest) ? normNest : '',
          birds: []
        })
      }
      map.get(key).birds.push(b)
    }

    // Diğer kümeslerde: Evlatlık yavruları bakıcılarının grubuna da ekle (böylece bakıcısının altında da görünür)
    if (!isCifthaneCoop) {
      for (const b of rows) {
        if (b.status === 'yavru' && b.fosterParentId) {
          const bCode = (b.code || '').trim()
          const bIsTriple = isDualCode(bCode) && (Boolean(ringMatch(bCode)?.isTriple) || trSearch(bCode).includes('KIRMIZI SARI SIYAH'))
          if (bIsTriple) continue // Soysuz klipsli yavru başka renk grubuna kopyalanmaz, kendi renginde listelenir

          const fp = birdsById.get(b.fosterParentId)
          if (fp && !isConflictingCrossCoopFoster(b, fp, coops)) {
            const fosterCode = (fp.code || '').trim()
            const fosterKey = fosterCode || '__none__'
            const targetGroup = map.get(fosterKey)
            if (targetGroup && !targetGroup.birds.some(x => x.id === b.id)) {
              targetGroup.birds.push(b)
            }
          }
        }
      }
    }

    // Her grubun nestNo'sunu tespit et ve kuşları grup içinde sırala (Erkek -> Dişi -> Yavru)
    for (const g of Array.from(map.values())) {
      if (g.isNone || g.isGone) continue

      if (isCifthaneCoop) {
        // Çifthane kümesinde grubun başlık klips rengi: gruptaki anaç (damızlık) kuşların rengidir
        const adultBird = g.birds.find(b => b.status !== 'yavru' && b.code)
        if (adultBird) g.code = adultBird.code
      } else {
        const isSameCoopNonCift = (b) => {
          const bCoopId = resolveBirdCoopId(b, coops)
          if (activeCoop && bCoopId !== activeCoop.id) return false
          return !isCifthaneHelper(coops.find(c => c.id === bCoopId))
        }
        const adultWithNest = g.birds.find(b => b.status !== 'yavru' && isSameCoopNonCift(b) && b.nestNo)
        const chickWithNest = !adultWithNest ? g.birds.find(b => b.status === 'yavru' && !b.fosterParentId && isSameCoopNonCift(b) && b.nestNo) : null
        g.nestNo = normNestNo(adultWithNest?.nestNo || chickWithNest?.nestNo || '')
      }

      g.birds.sort((a, b) => {
        const isChickA = a.status === 'yavru' || a.sex === '?'
        const isChickB = b.status === 'yavru' || b.sex === '?'
        if (isChickA !== isChickB) return isChickA ? 1 : -1
        if (a.sex === 'M' && b.sex !== 'M') return -1
        if (b.sex === 'M' && a.sex !== 'M') return 1
        if (a.sex === 'F' && b.sex !== 'F') return -1
        if (b.sex === 'F' && a.sex !== 'F') return 1
        return compareBirds(a, b)
      })
    }

    const namedGroups = Array.from(map.values()).filter(g => !g.isNone && !g.isGone)

    let orderedGroups = []
    if (isCifthaneCoop) {
      // YALNIZCA ÇİFTHANE KÜMESİNDE: Çifthane numarası olan gruplar sayısal sırada (01, 02.. 10) en başa!
      const nestedGroups = namedGroups.filter(g => Boolean(g.nestNo))
      nestedGroups.sort((a, b) => {
        const na = parseInt(a.nestNo, 10)
        const nb = parseInt(b.nestNo, 10)
        if (!isNaN(na) && !isNaN(nb)) return na - nb
        return a.nestNo.localeCompare(b.nestNo, 'tr-TR', { numeric: true, sensitivity: 'base' })
      })

      // Numarası olmayanlar alfabetik tek/çift, 3 renkliler ve BOŞ SLOT en altta
      const nonNested = namedGroups.filter(g => !g.nestNo)
      nonNested.sort((a, b) => a.code.localeCompare(b.code, 'tr-TR', { sensitivity: 'base' }))
      const singles = nonNested.filter(g => !isDualCode(g.code) && !isTripleKlipsCode(g.code) && !isEmptySlotKlips(g.code))
      const duals = nonNested.filter(g => isDualCode(g.code) && !isTripleKlipsCode(g.code) && !isEmptySlotKlips(g.code))
      const triples = nonNested.filter(g => isTripleKlipsCode(g.code) && !isEmptySlotKlips(g.code))
      const emptySlots = nonNested.filter(g => isEmptySlotKlips(g.code))

      orderedGroups = [...nestedGroups, ...singles, ...duals, ...triples, ...emptySlots]
    } else {
      // DİĞER TÜM KÜMESLERDE (DAMIZLIK, UÇAN KUŞLAR, TAHTA KÜMES VB.):
      // Standart klips rengi alfabetik sırası (tek renkler → çift renkler → 3 renkli → BOŞ SLOT en altta)!
      // Çifthane davranışı uygulanmaz; yuva numarası olan gruplar başa fırlatılmaz.
      namedGroups.sort((a, b) => a.code.localeCompare(b.code, 'tr-TR', { sensitivity: 'base' }))
      const singles = namedGroups.filter(g => !isDualCode(g.code) && !isTripleKlipsCode(g.code) && !isEmptySlotKlips(g.code))
      const duals = namedGroups.filter(g => isDualCode(g.code) && !isTripleKlipsCode(g.code) && !isEmptySlotKlips(g.code))
      const triples = namedGroups.filter(g => isTripleKlipsCode(g.code) && !isEmptySlotKlips(g.code))
      const emptySlots = namedGroups.filter(g => isEmptySlotKlips(g.code))

      orderedGroups = [...singles, ...duals, ...triples, ...emptySlots]
    }

    const noneGroup = map.get('__none__')
    if (noneGroup) orderedGroups.push(noneGroup)
    const goneGroup = map.get('__gone__')
    if (goneGroup) orderedGroups.push(goneGroup)

    return orderedGroups
      .map(g => {
        // YALNIZCA Çifthane kümesinde evlatlık yavru o çifthanede büyüdüğü için grupta sayılır!
        // Diğer kümeslerde ise evlatlık yavru öz ailesinde mevcudiyete sayılmaz, 'fosterOutCount' olarak gösterilir.
        const isNestGroup = isCifthaneCoop && Boolean(g.nestNo)
        const localBirds = isNestGroup
          ? g.birds
          : g.birds.filter(b => !(b.status === 'yavru' && b.fosterParentId))
        const fosterOutBirds = !isNestGroup
          ? g.birds.filter(b => b.status === 'yavru' && b.fosterParentId)
          : []
        return {
          ...g,
          totalCount: localBirds.length,
          femaleCount: localBirds.filter(b => b.sex === 'F').length,
          maleCount: localBirds.filter(b => b.sex === 'M').length,
          chickCount: localBirds.filter(b => b.status === 'yavru' || b.sex === '?').length,
          unknownSexCount: localBirds.filter(b => !b.sex).length,
          fosterOutCount: fosterOutBirds.length
        }
      })
      .filter(g => {
        // Grupta mevcudiyet varsa veya ölen/tanımsız ise daima göster
        if (g.isGone || g.isNone || g.totalCount > 0) return true
        // Mevcudiyet 0 ise: Yalnızca grubun kendi öz kuşu/damızlığı varsa göster.
        // Gruptaki tüm kuşlar başka yere emanet verilmiş yavrulardan ibaretse
        // (ör. Çifthane kümesinde anne-babası olmayan evlatlık yavrunun öz klips grubu),
        // yavru zaten yukarıda bakıcısının çifthanesinde listelendiği için bu mükerrer boş grup gizlenir.
        return g.birds.some(b => !b.fosterParentId)
      })
  }, [rows, birdsById, isCifthaneCoop])

  const [openGroups, setOpenGroups] = useState(() => {
    try {
      const saved = sessionStorage.getItem('guvercin:open_bird_groups')
      return saved ? JSON.parse(saved) : {}
    } catch {
      return {}
    }
  })

  const updateOpenGroups = useCallback((nextOrUpdater) => {
    setOpenGroups(cur => {
      const next = typeof nextOrUpdater === 'function' ? nextOrUpdater(cur) : nextOrUpdater
      try {
        sessionStorage.setItem('guvercin:open_bird_groups', JSON.stringify(next))
      } catch {}
      return next
    })
  }, [])

  // Klips rengi bulucu için renk listesi: YALNIZCA kullanıcının kendi eklediği
  // klips kodları (Ayarlar → Klips Kodları). Hazır (varsayılan) renk paleti
  // BİLEREK listeye eklenmez; kullanıcı "elle girmediğim renkler görünmesin"
  // dedi. Çift renk kombinasyonları da dahildir (seçici, "Çift Renkleri
  // Göster" tikine göre listeyi kendisi süzer), Türkçe alfabetik.
  const finderColors = useMemo(() => {
    const s = db.settings || {}
    const raw = [
      ...(s.codes || []), ...(s.singleCodes || []), ...(s.dualCodes || []),
      ...(s.rightCodes || []), ...(s.leftCodes || [])
    ].filter(Boolean)
    return sortTr([...new Set(raw)])
  }, [db.settings])

  const isSearching = Boolean(q.trim()) || Boolean(rightSel) || Boolean(leftSel)

  // Arama veya klips rengi filtresi varken eşleşen tüm grupları otomatik aç
  useEffect(() => {
    if (isSearching) {
      const all = {}
      groups.forEach(g => { all[g.key] = true })
      updateOpenGroups(all)
    }
  }, [isSearching, groups, updateOpenGroups])

  const isGroupOpen = useCallback((key) => {
    if (isSearching) return true
    return Boolean(openGroups[key])
  }, [isSearching, openGroups])

  const toggleGroup = useCallback((key) => {
    updateOpenGroups(cur => {
      const currentlyOpen = isSearching
        ? (cur[key] !== false)
        : Boolean(cur[key])
      return {
        ...cur,
        [key]: !currentlyOpen
      }
    })
  }, [isSearching, groups.length, updateOpenGroups])

  const allOpen = useMemo(() => {
    if (groups.length === 0) return false
    return groups.every(g => isGroupOpen(g.key))
  }, [groups, isGroupOpen])

  const toggleAll = useCallback(() => {
    if (allOpen) {
      const closed = {}
      groups.forEach(g => { closed[g.key] = false })
      updateOpenGroups(closed)
    } else {
      const all = {}
      groups.forEach(g => { all[g.key] = true })
      updateOpenGroups(all)
    }
  }, [allOpen, groups, updateOpenGroups])

  const renderBirdRow = (b, extraClass = '') => {
    const birdCoopId = resolveBirdCoopId(b, coops)
    const birdCoop = coops.find(c => c.id === birdCoopId)
    const birdIsCifthane = isCifthaneHelper(birdCoop) || (isCifthaneCoop && (!activeCoop || activeCoop.id === birdCoopId))

    return (
      <div key={b.id} className={`bird-row ${extraClass}`} onClick={() => handleOpenBird(b.id)}>
        <div className="bird-main">
          <ClipLines bird={b} fp={b.fosterParentId ? birdsById.get(b.fosterParentId) : null} isCifthaneCoop={birdIsCifthane} />
          <div className="bird-sub">
            {b.name && (!isAutoChickName(b.name) || !b.fosterParentId) && (
              <span className="bird-name" style={{ color: 'var(--text)' }}>{dispTr(b.name)}</span>
            )}
            {!activeCoop && (
              <CoopTag bird={b} coops={coops} compact />
            )}
            {Boolean(b.status === 'yavru' && (b.fosterParentId || (birdIsCifthane && b.cifthaneNo))) && (() => {
              const rawFp = b.fosterParentId ? birdsById.get(b.fosterParentId) : null
              const fp = (rawFp && !isConflictingCrossCoopFoster(b, rawFp, coops)) ? rawFp : null
              const mateOfFp = fp ? activePairingsMap.get(fp.id)?.mateBird : null
              const fpName = fp ? ringOf(fp) : ''

              // Emanet durumu:
              // 1) Geçerli fosterParentId atanmışsa (kullanıcı profilden emanet vermişse),
              // 2) VEYA ÇİFTHANE KÜMESİNDE olup çifthanedeki damızlığa evlatlık düşmüşse!
              // Normal kümeslerdeki (Damızlık, Uçum vb.) yavrular fosterParentId olmadan ASLA emanet olamaz!
              const isFosterChick = Boolean(fp) || (() => {
                if (!birdIsCifthane) return false
                const chNest = normNestNo(b.cifthaneNo)
                if (!chNest) return false
                const allSrc = allDb?.birds || db.birds || []
                const hasUnrelatedCifthaneAdult = allSrc.some(ad => {
                  if (ad.status === 'yavru' || isGone(ad)) return false
                  if (resolveBirdCoopId(ad, coops) !== birdCoopId) return false
                  if (normNestNo(ad.cifthaneNo) !== chNest) return false
                  const isOwn = (ad.sex === 'M' && b.sireId === ad.id) || (ad.sex === 'F' && b.damId === ad.id)
                  return !isOwn
                })
                if (hasUnrelatedCifthaneAdult) return true

                const sire = b.sireId ? birdsById.get(b.sireId) : null
                const dam = b.damId ? birdsById.get(b.damId) : null
                const sireSameCoop = sire && resolveBirdCoopId(sire, coops) === birdCoopId
                const damSameCoop = dam && resolveBirdCoopId(dam, coops) === birdCoopId
                const sireNest = sireSameCoop ? normNestNo(sire?.cifthaneNo) : ''
                const damNest = damSameCoop ? normNestNo(dam?.cifthaneNo) : ''
                if (!sireNest && !damNest) return false
                return (Boolean(sireNest && sireNest !== chNest) || Boolean(damNest && damNest !== chNest))
              })()

              if (!isFosterChick) return null

              // Yuvalık ve Çifthane kesin ayrımı:
              // Sadece çifthane kümesindeyse ÇİFTHANE'dir, normal kümeslerdeki yuva her zaman YUVALIK'tır!
              const fpCoopId = fp ? resolveBirdCoopId(fp, coops) : ''
              const fpIsCift = fp ? isCifthaneHelper(coops.find(c => c.id === fpCoopId)) : false
              const isCift = Boolean(birdIsCifthane || fpIsCift)
              const rawNest = isCift
                ? (birdIsCifthane ? (b.cifthaneNo || fp?.cifthaneNo || mateOfFp?.cifthaneNo || '') : (fp?.cifthaneNo || mateOfFp?.cifthaneNo || ''))
                : (b.nestNo || fp?.nestNo || mateOfFp?.nestNo || '')
              const nest = normNestNo(rawNest)

              const nestStr = nest
                ? (isCift ? `${nest} NOLU ÇİFTHANEDE EMANET` : `${nest} NOLU YUVADA EMANET`)
                : 'EVLATLIK EMANET'
              return (
                <span
                  className="tag"
                  style={{
                    background: 'rgba(168, 85, 247, 0.22)',
                    color: '#c084fc',
                    fontWeight: 700,
                    border: '1px solid rgba(168, 85, 247, 0.5)'
                  }}
                  title={fpName ? dispTr(`Bakıcı Kuş: ${fpName}`) : dispTr('Evlatlık / Başka Kuşun Altında')}
                >
                  🍼 {dispTr(nestStr)}
                </span>
              )
            })()}
          {isKactiPending(b) && (
            <div
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}
              onClick={e => e.stopPropagation()}
            >
              <span
                className="tag"
                style={{
                  background: 'rgba(245, 158, 11, 0.25)',
                  color: '#fbbf24',
                  fontWeight: 800,
                  border: '1px solid rgba(245, 158, 11, 0.6)'
                }}
                title={dispTr(`Kuş kaçtı işaretlendi ancak 3 günlük süre dolana kadar eş bağı ve yuvası korunur. Kalan Süre: ${kactiRemainingLabel(b)}`)}
              >
                🕊️ KAÇTI ({dispTr('Geri Dönüş Bekleniyor · Kalan:')} {kactiRemainingLabel(b)})
              </span>
              {onBirdReturned && (
                <button
                  type="button"
                  className="btn small"
                  style={{
                    fontSize: 11,
                    padding: '2px 8px',
                    background: '#10b981',
                    color: '#fff',
                    fontWeight: 800,
                    borderRadius: 6,
                    border: 'none',
                    cursor: 'pointer'
                  }}
                  title={dispTr('Kuş yuvaya geri geldiyse tıklayın; eşi ve eski durumu anında geri yüklenir')}
                  onClick={(e) => {
                    e.stopPropagation()
                    if (confirm(`${ringOf(b)} için "Geri Geldi" onaylansın mı? Eski durumu ve eş bağı aynen geri yüklenecektir.`)) {
                      onBirdReturned(b.id)
                    }
                  }}
                >
                  ↺ {dispTr('Geri Geldi')}
                </button>
              )}
            </div>
          )}
          {fosterChicksMap.has(b.id) && (() => {
            const babies = fosterChicksMap.get(b.id)
            const desc = babies.map(ch => ch.code || ch.name || ringOf(ch)).join(', ')
            return (
              <span
                className="tag"
                style={{
                  background: 'rgba(234, 179, 8, 0.2)',
                  color: '#facc15',
                  fontWeight: 800,
                  border: '1px solid rgba(234, 179, 8, 0.5)'
                }}
                title={dispTr(`Bu kuşun altında evlatlık yavru büyüyor: ${desc}`)}
              >
                🍼 ALTINDA EVLATLIK: {dispTr(desc)}
              </span>
            )
          })()}
          {!activeCoop && activePairingsMap.has(b.id) && (() => {
            const m = activePairingsMap.get(b.id)
            if (!m?.mateBird) return null
            return (
              <span
                className="tag"
                style={{
                  background: 'rgba(236, 72, 153, 0.15)',
                  color: '#f472b6',
                  fontWeight: 700,
                  border: '1px solid rgba(236, 72, 153, 0.35)'
                }}
                title={dispTr(`Mevcut Eşi: ${ringOf(m.mateBird)} ${m.mateBird.name || ''}`)}
              >
                💑 {dispTr(`EŞİ: ${ringOf(m.mateBird)}`)}
              </span>
            )
          })()}
          {activeTreatmentsMap.has(b.id) && (
            <span
              className="tag"
              style={{
                background: activeTreatmentsMap.get(b.id).status === 'aktif' ? '#ef444425' : '#f59e0b25',
                color: activeTreatmentsMap.get(b.id).status === 'aktif' ? '#ef4444' : '#f59e0b',
                fontWeight: 800,
                border: `1px solid ${activeTreatmentsMap.get(b.id).status === 'aktif' ? 'rgba(239, 68, 68, 0.4)' : 'rgba(245, 158, 11, 0.4)'}`
              }}
              title={`${activeTreatmentsMap.get(b.id).illness} (${treatmentStatusLabel(activeTreatmentsMap.get(b.id).status)})`}
            >
              🩺 {dispTr(activeTreatmentsMap.get(b.id).illness)}
            </span>
          )}
          {b.status === 'yavru' && (() => {
            const vInfo = getVaccineInfo(b, activePairingsMap)
            return (
              <span
                className="tag"
                style={{
                  background: vInfo.isComplete ? 'rgba(16, 185, 129, 0.15)' : vInfo.dose1 ? 'rgba(245, 158, 11, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                  color: vInfo.color,
                  fontWeight: 800,
                  fontSize: 11,
                  border: `1px solid ${vInfo.isComplete ? 'rgba(16, 185, 129, 0.4)' : vInfo.dose1 ? 'rgba(245, 158, 11, 0.4)' : 'rgba(239, 68, 68, 0.4)'}`
                }}
                title={dispTr(`Aşı Durumu: ${vInfo.statusText}`)}
              >
                {vInfo.isComplete ? '✅ 💉' : '💉'} {dispTr(vInfo.shortLabel)}
              </span>
            )
          })()}
          {b.federationRing && (
            <span className="tag" style={{ background: '#38bdf825', color: '#38bdf8', fontWeight: 700 }}>
              🚀 {dispTr(b.federationRing)}
            </span>
          )}
          {b.color && <span className="bird-mark" style={{ color: 'var(--accent)' }}>{dispTr(b.color)}</span>}
          {b.line && <span style={{ color: 'var(--accent-2)' }}>· {dispTr(b.line)}</span>}
          {b.notes && <span style={{ color: 'var(--accent-2)', opacity: .85 }} title={dispTr(b.notes)}>· {dispTr(b.notes)}</span>}
        </div>
      </div>

      <div className="bird-thumb" onClick={e => e.stopPropagation()}>
        {(b.photos || []).length
          ? <PhotoImg name={b.photos[0]} small onClick={() => openPhoto(b.photos, 0)} />
          : <span className="bird-thumb-empty" />}
      </div>

      <span className="bird-go">›</span>
    </div>
  )
}

  return (
    <>
      <div className="coop-view-banner">
        <span
          className="coop-dot"
          style={{ background: activeCoop?.color || 'var(--muted)' }}
        />
        <span className="coop-view-name">
          {dispTr(activeCoop ? activeCoop.name : 'TÜM KÜMESLER')}
        </span>
        <span className="muted" style={{ fontSize: 12 }}>
          {dispTr(activeCoop ? 'AKTİF KÜMES' : 'BÜTÜN KÜMESLER')}
        </span>
        <div className="spacer" />
        <span className="muted" style={{ fontSize: 12 }}>{resultCount} {dispTr('sonuç')}</span>
      </div>

      <div className="cards">
        <div className="stat"><div className="n">{stats.female}</div><div className="t">{dispTr('DİŞİ')}</div></div>
        <div className="stat"><div className="n">{stats.male}</div><div className="t">{dispTr('ERKEK')}</div></div>
        <div className="stat"><div className="n">{stats.total}</div><div className="t">{dispTr('TOPLAM KUŞ')}</div></div>
        <button
          className="stat stat-btn"
          onClick={() => setShowMated(true)}
          title="Eşli kuşları listele"
        >
          <div className="n">{stats.mated}</div>
          <div className="t">{dispTr('EŞLİ KUŞ')}</div>
          {/* Alt satır: karışıklığı önlemek için çift adetleri ayrı yazılır. */}
          <div className="t stat-sub">{dispTr(`(${stats.pairs} ÇİFT)`)}</div>
        </button>
      </div>

      <div className="toolbar">
        <input
          /* type="search" yerine text: bazı Android klavyeleri arama
             türünde de klavye açmıyordu. */
          type="text" placeholder={dispTr('Ara: künye, ad, hat, renk, nota…')}
          value={q} onChange={e => setQ(e.target.value)}
        />
        {/* Sıralama: üst satır künye + cinsiyet, alt satır cins + durum. */}
        <div className="filter-picker bird-code-filter" style={{ minWidth: 160, flex: '0 0 auto', alignSelf: 'center' }}>
          <CodePicker
            codes={[...codes, 'KLİPSSİZ / TANIMSIZ', 'ÖLEN / KAÇTI / SATILDI']}
            value={code === '__none__' ? 'KLİPSSİZ / TANIMSIZ' : code === '__gone__' ? 'ÖLEN / KAÇTI / SATILDI' : code}
            onChange={val => {
              if (val === 'KLİPSSİZ / TANIMSIZ' || val === 'KÜNYESİZLER') {
                setCode('__none__')
              } else if (val === 'ÖLEN / KAÇTI / SATILDI') {
                setCode('__gone__')
              } else {
                setCode(val || '')
              }
            }}
            isColor={true}
            selectOnly
            placeholder={dispTr('TÜM KÜNYELER')}
            emptyLabel={dispTr('KÜNYELER')}
            clearLabel={dispTr('— Tüm Künyeler —')}
            title="Künye Filtresi"
            emptyText={dispTr('Kayıtlı künye yok.')}
            buttonStyle={{ height: 36, padding: '8px 10px' }}
          />
        </div>
        <div className="filter-picker" style={{ minWidth: 140, flex: '0 0 auto', alignSelf: 'center' }}>
          <CodePicker
            items={[
              { value: 'F', label: dispTr(SEX.F), badgeClass: 'F' },
              { value: 'M', label: dispTr(SEX.M), badgeClass: 'M' },
              { value: '?', label: dispTr(SEX['?'] || 'CİNSİYETİ BELLİ DEĞİL'), badgeClass: 'yavru' }
            ]}
            value={sex}
            onChange={setSex}
            selectOnly
            placeholder={dispTr('CİNSİYET')}
            emptyLabel={dispTr('CİNSİYET')}
            clearLabel={dispTr('— Tümü (Tüm Cinsiyetler) —')}
            title="Cinsiyet Filtresi"
            buttonStyle={{ height: 36, padding: '8px 10px' }}
          />
        </div>
        <div className="filter-picker" style={{ minWidth: 140, flex: '0 0 auto', alignSelf: 'center' }}>
          <CodePicker
            codes={cinsiler}
            value={cinsi}
            onChange={setCinsi}
            selectOnly
            placeholder={dispTr('TÜM CİNSLER')}
            emptyLabel={dispTr('TÜM CİNSLER')}
            clearLabel={dispTr('— Tüm Cinsler —')}
            title="Cins (Irk) Filtresi"
            emptyText={dispTr('Kayıtlı cins bulunamadı.')}
            buttonStyle={{ height: 36, padding: '8px 10px' }}
          />
        </div>
        <div className="filter-picker" style={{ minWidth: 140, flex: '0 0 auto', alignSelf: 'center' }}>
          <CodePicker
            items={statusFilterOptions().map(s => ({
              value: s.value,
              label: s.label,
              badgeClass: `durum-${s.value}`
            }))}
            value={status}
            onChange={setStatus}
            selectOnly
            placeholder={dispTr('TÜM DURUMLAR')}
            emptyLabel={dispTr('TÜM DURUMLAR')}
            clearLabel={dispTr('— Tüm Durumlar —')}
            title="Durum Filtresi"
            buttonStyle={{ height: 36, padding: '8px 10px' }}
          />
        </div>
        {nestOptions.length > 0 && (
          <div className="filter-picker" style={{ minWidth: 160, flex: '0 0 auto', alignSelf: 'center' }}>
            <CodePicker
              items={nestOptions}
              value={nestFilter}
              onChange={setNestFilter}
              selectOnly
              placeholder={dispTr(isCifthaneCoop ? 'TÜM ÇİFTHANELER' : (!activeCoop ? 'TÜM YUVALIK / ÇİFTHANE' : 'TÜM YUVALIKLAR'))}
              emptyLabel={dispTr(isCifthaneCoop ? 'TÜM ÇİFTHANELER' : (!activeCoop ? 'TÜM YUVALIK / ÇİFTHANE' : 'TÜM YUVALIKLAR'))}
              clearLabel={dispTr(isCifthaneCoop ? '— Tüm Çifthaneler —' : '— Tüm Yuvalıklar —')}
              title={isCifthaneCoop ? 'Çifthane Filtresi' : 'Yuvalık Filtresi'}
              buttonStyle={{ height: 36, padding: '8px 10px' }}
            />
          </div>
        )}
        {leftSel && (
          <span className="tag" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {dispTr('SOL:')} <Ring text={leftSel} />
            <span role="button" tabIndex={0} onClick={() => setLeftSel('')} style={{ cursor: 'pointer', fontWeight: 800 }} title="Kaldır">×</span>
          </span>
        )}
        {rightSel && (
          <span className="tag" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {dispTr('SAĞ:')} <Ring text={rightSel} />
            <span role="button" tabIndex={0} onClick={() => setRightSel('')} style={{ cursor: 'pointer', fontWeight: 800 }} title="Kaldır">×</span>
          </span>
        )}
        <label className={`filter-check${photoOnly ? ' on' : ''}`}>
          <input type="checkbox" checked={photoOnly} onChange={e => setPhotoOnly(e.target.checked)} />
          {dispTr('Fotoğraflılar')}
        </label>
        <label
          className={`filter-check${sexMissing ? ' on' : ''}`}
          title="Cinsiyeti girilmemiş kuşları göster"
        >
          <input
            type="checkbox"
            checked={sexMissing}
            onChange={e => setSexMissing(e.target.checked)}
          />
          {dispTr('Cinsiyeti eksik')}{sexMissingCount > 0 && ` (${sexMissingCount})`}
        </label>
        {ENABLE_LOFT_CHECK && (
          <label
            className={`filter-check${uncheckedOnly ? ' on' : ''}`}
            title="Kümeste henüz kontrolü yapılmamış kuşları filtrele"
          >
            <input
              type="checkbox"
              checked={uncheckedOnly}
              onChange={e => setUncheckedOnly(e.target.checked)}
            />
            {dispTr('Kontrolü Eksik')}{uncheckedCount > 0 && ` (${uncheckedCount})`}
          </label>
        )}
        <button
          type="button"
          className={`btn btn-find${(rightSel || leftSel) ? ' primary' : ''}`}
          onClick={() => setFindOpen(true)}
          title="Sağ/sol ayak klips rengine göre kuş bul"
        >
          {dispTr('Klips Rengiyle Bul')}
        </button>
        <div className="spacer" />
        {hasFilter && (
          <button className="btn btn-reset" onClick={resetFilters} title="Tüm filtreleri ve aramayı temizle">
            {dispTr('Filtreleri sıfırla')}
          </button>
        )}
        <span className="muted count">{resultCount} {dispTr('sonuç')}</span>
        <button className="btn primary" onClick={() => onNew?.()}>{dispTr('+ Yeni Kuş')}</button>
      </div>

      {/* Klips grubu kartı: başlık tek satır ortada; grup sayısı + buton alt
          satırı paylaşır; grupların tamamı çizgili kartın içine alınır. */}
      {rows.length === 0 ? (
        <div className="panel bird-list">
          <p className="muted" style={{ padding: 24, textAlign: 'center' }}>
            {dispTr('Kayıt bulunamadı. "Yeni Kuş" ile başlayın.')}
          </p>
        </div>
      ) : (
        <div className="bird-groups-container">
          <div className="bird-groups-head">
            <span className="bird-list-summary-title">
              {dispTr(isCifthaneCoop ? 'ÇİFTHANE KAFESLERİ / KUTULARI' : (db.settings?.loftMode === 'posta' ? 'KÜNYE / BİLEZİK GRUPLARI' : 'KLİPS RENK GRUPLARI'))}
            </span>
          </div>
          <div className="bird-groups-subrow">
            <span className="bird-list-summary-badge">{groups.length} {dispTr(isCifthaneCoop ? 'ÇİFTHANE' : 'GRUP')}</span>
            <button
              type="button"
              className="btn"
              onClick={toggleAll}
              title={allOpen ? 'Tüm klips gruplarını daralt' : 'Tüm klips gruplarını genişlet'}
            >
              {dispTr(allOpen ? 'Tümünü Daralt ∧' : 'Tümünü Genişlet ∨')}
            </button>
          </div>
          {groups.map(group => {
            const open = isGroupOpen(group.key)
            return (
              <div key={group.key} className={`bird-group-card${open ? ' open' : ''}`}>
                <button
                  type="button"
                  className="bird-group-head"
                  onClick={() => toggleGroup(group.key)}
                  aria-expanded={open}
                >
                  {/* Öncelik kart rengi ve yazısındadır: rozet solda. Sayı ve
                      cinsiyet rozetleri de rozetin hemen sağına, küçük bir
                      boşlukla dizilir (en fazla 4 öğe: toplam + D + E + ?).
                      Kartı açan ok sağda, tek başına kalır. */}
                  <div className="bird-group-left">
                    {isCifthaneCoop && group.nestNo && !group.isGone ? (
                      <span
                        className="ring ring-chip ring-chip-cifthane"
                        style={{
                          background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.25), rgba(5, 150, 105, 0.35))',
                          color: '#34d399',
                          border: '1px solid rgba(52, 211, 153, 0.5)',
                          fontWeight: 800,
                          fontSize: 11.5,
                          letterSpacing: 0.3,
                          padding: '2px 10px',
                          borderRadius: 6,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          width: 'auto',
                          minWidth: 'max-content',
                          maxWidth: 'none',
                          flex: '0 0 auto',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        🏠 {dispTr(`${String(group.nestNo).padStart(2, '0')} NUMARALI ÇİFTHANE`)}
                      </span>
                    ) : null}
                    {group.isGone ? (
                      <span
                        className="ring ring-chip"
                        style={{
                          ...groupChipStyle('ÖLEN / KAÇTI / SATILDI', isNarrowScreen),
                          background: 'rgba(239, 68, 68, 0.22)',
                          color: '#f87171',
                          border: '1px solid rgba(239, 68, 68, 0.45)',
                          fontWeight: 800
                        }}
                      >
                        {dispTr('ÖLEN / KAÇTI / SATILDI')}
                      </span>
                    ) : group.isNone ? (
                      <span className="ring ring-chip ring-chip-none" style={groupChipStyle('KLİPSSİZ / TANIMSIZ', isNarrowScreen)}>
                        {dispTr('KLİPSSİZ / TANIMSIZ')}
                      </span>
                    ) : (
                      <Ring text={group.code} style={groupChipStyle(group.code, isNarrowScreen)} />
                    )}
                    <span className="bird-group-count">{group.totalCount} {dispTr('Kuş')}</span>
                    <div className="bird-group-tags">
                      {group.maleCount > 0 && (
                        <span className="tag M" title="Erkek Kuş Sayısı">{group.maleCount} {dispTr('E')}</span>
                      )}
                      {group.femaleCount > 0 && (
                        <span className="tag F" title="Dişi Kuş Sayısı">{group.femaleCount} {dispTr('D')}</span>
                      )}
                      {group.chickCount > 0 && (
                        <span className="tag yavru" title="Yavru Kuş Sayısı">{group.chickCount} {dispTr('Y')}</span>
                      )}
                      {group.unknownSexCount > 0 && !group.chickCount && (
                        <span className="tag" title="Cinsiyeti Eksik / Belirsiz">{group.unknownSexCount} {dispTr('?')}</span>
                      )}
                      {group.fosterOutCount > 0 && (
                        <span
                          className="tag"
                          style={{
                            background: 'rgba(168, 85, 247, 0.18)',
                            color: '#c084fc',
                            border: '1px solid rgba(168, 85, 247, 0.45)',
                            fontWeight: 700
                          }}
                          title={dispTr('Başka kuşa evlatlık verilmiş yavrular (kümes mevcudiyet sayımına dahil edilmez)')}
                        >
                          🍼 {group.fosterOutCount} {dispTr('E')}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="bird-group-right">
                    <span className="bird-group-arrow">▼</span>
                  </div>
                </button>

                {group.isGone && (
                  <div className="muted" style={{ fontSize: 11.5, padding: '0 12px 8px', lineHeight: 1.3 }}>
                    {dispTr('Buradaki kuşlar toplam hesaba dahil değildir.')}
                  </div>
                )}

                {open && (
                  <div className="bird-group-body">
                    {!activeCoop && !group.isGone ? (
                      (() => {
                        const sections = organizeBirdsByCoopAndPairs(group.birds, coops, activePairingsMap)
                        return sections.map(sec => (
                          <div key={sec.coop.id || sec.coop.name} className="coop-subgroup-container" style={{ marginBottom: 12 }}>
                            {/* Kümes Başlığı */}
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 8,
                                padding: '6px 10px',
                                background: 'rgba(255, 255, 255, 0.04)',
                                borderLeft: `4px solid ${sec.coop.color || 'var(--accent)'}`,
                                borderRadius: '6px',
                                margin: '8px 0 6px 0'
                              }}
                            >
                              <span style={{ width: 8, height: 8, borderRadius: '50%', background: sec.coop.color || 'var(--accent)' }} />
                              <span style={{ fontWeight: 800, fontSize: 13, color: 'var(--text)' }}>
                                🏠 {dispTr(sec.coop.name)}
                              </span>
                              <span className="muted" style={{ fontSize: 11, fontWeight: 600 }}>
                                ({sec.birdsCount} {dispTr('Kuş')})
                              </span>
                            </div>

                            {/* Kümes İçi Aile / Çift / Yavru Blokları */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                              {sec.familyBlocks.map((block, bIdx) => {
                                if (block.type === 'pair') {
                                  return (
                                    <div
                                      key={`pair_${block.male.id}_${block.female.id}`}
                                      style={{
                                        margin: '3px 0 6px 0',
                                        padding: '4px 6px 6px 8px',
                                        background: 'rgba(255, 255, 255, 0.02)',
                                        border: '1px solid rgba(255, 255, 255, 0.06)',
                                        borderLeft: '3px solid var(--accent, #38bdf8)',
                                        borderRadius: '6px'
                                      }}
                                    >
                                      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', marginBottom: 3, display: 'flex', alignItems: 'center', gap: 6 }}>
                                        <span>💑 {dispTr('Eş Çift')}</span>
                                        {block.chicks.length > 0 && (
                                          <span className="muted" style={{ fontWeight: 600 }}>· 🐣 {block.chicks.length} {dispTr('Yavru')}</span>
                                        )}
                                      </div>
                                      {renderBirdRow(block.male)}
                                      {renderBirdRow(block.female)}
                                      {block.chicks.length > 0 && (
                                        <div style={{ marginLeft: 16, marginTop: 4, display: 'flex', flexDirection: 'column', gap: 4, borderLeft: '2px dashed rgba(255,255,255,0.12)', paddingLeft: 8 }}>
                                          {block.chicks.map(ch => renderBirdRow(ch))}
                                        </div>
                                      )}
                                    </div>
                                  )
                                }

                                if (block.type === 'single_mated') {
                                  return (
                                    <div
                                      key={`single_mated_${block.bird.id}`}
                                      style={{
                                        margin: '3px 0 6px 0',
                                        padding: '4px 6px 6px 8px',
                                        background: 'rgba(255, 255, 255, 0.015)',
                                        border: '1px solid rgba(255, 255, 255, 0.05)',
                                        borderLeft: '3px solid rgba(244, 114, 182, 0.5)',
                                        borderRadius: '6px'
                                      }}
                                    >
                                      {renderBirdRow(block.bird)}
                                      {block.chicks.length > 0 && (
                                        <div style={{ marginLeft: 16, marginTop: 4, display: 'flex', flexDirection: 'column', gap: 4, borderLeft: '2px dashed rgba(255,255,255,0.12)', paddingLeft: 8 }}>
                                          <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--accent-2)' }}>
                                            🐣 {dispTr('Yavruları')} ({block.chicks.length})
                                          </div>
                                          {block.chicks.map(ch => renderBirdRow(ch))}
                                        </div>
                                      )}
                                    </div>
                                  )
                                }

                                return renderBirdRow(block.bird)
                              })}
                            </div>
                          </div>
                        ))
                      })()
                    ) : (
                      group.birds.map(b => renderBirdRow(b))
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {findOpen && (
        <ClipColorFinder
          colors={finderColors}
          rightSel={rightSel}
          leftSel={leftSel}
          onChange={(r, l) => { setRightSel(r); setLeftSel(l) }}
          onClose={() => setFindOpen(false)}
        />
      )}

      {showMated && (
        <MatedList
          db={db}
          allDb={allDb}
          coops={coops}
          activeCoopId={activeCoop?.id || ''}
          onClose={() => setShowMated(false)}
          onOpen={handleOpenBird}
        />
      )}
    </>
  )
}

/**
 * Tüm kümesler modunda, bir klips grubu içindeki kuşları
 * kümeslerine göre alt bölümlere ve kümes içinde eşler/yavrular bloklarına ayırır.
 */
function organizeBirdsByCoopAndPairs(birds, coops, activePairingsMap) {
  const byCoop = new Map()
  for (const b of birds) {
    const cid = resolveBirdCoopId(b, coops) || '__default__'
    if (!byCoop.has(cid)) byCoop.set(cid, [])
    byCoop.get(cid).push(b)
  }

  const coopSections = []
  for (const [cid, coopBirds] of byCoop.entries()) {
    const coop = coops.find(c => c.id === cid) || { id: cid, name: 'KÜMES BELİRTİLMEMİŞ', color: 'var(--muted)' }
    const processedBirdIds = new Set()
    const familyBlocks = []

    // 1. Önce aktif eşi olan damızlık çiftleri tespit et
    for (const b of coopBirds) {
      if (processedBirdIds.has(b.id)) continue
      if (b.status === 'yavru') continue

      const mateInfo = activePairingsMap.get(b.id)
      if (mateInfo && mateInfo.mateId) {
        const mateBird = coopBirds.find(x => x.id === mateInfo.mateId)
        if (mateBird && !processedBirdIds.has(mateBird.id)) {
          // İki eş de bu grupta ve bu kümeste
          const male = b.sex === 'M' ? b : mateBird
          const female = b.sex === 'F' ? b : mateBird
          processedBirdIds.add(male.id)
          processedBirdIds.add(female.id)

          const chicks = coopBirds.filter(ch =>
            !processedBirdIds.has(ch.id) &&
            ch.status === 'yavru' &&
            ch.sireId === male.id && ch.damId === female.id
          )
          chicks.forEach(ch => processedBirdIds.add(ch.id))

          familyBlocks.push({
            type: 'pair',
            male,
            female,
            mateOutside: null,
            chicks
          })
          continue
        } else {
          // Eşi başka renkte/klipste veya başka kümeste
          processedBirdIds.add(b.id)
          const mateOutside = mateInfo.mateBird || null
          const chicks = coopBirds.filter(ch =>
            !processedBirdIds.has(ch.id) &&
            ch.status === 'yavru' &&
            ((b.sex === 'M' && ch.sireId === b.id) || (b.sex === 'F' && ch.damId === b.id))
          )
          chicks.forEach(ch => processedBirdIds.add(ch.id))

          familyBlocks.push({
            type: 'single_mated',
            bird: b,
            mateOutside,
            chicks
          })
          continue
        }
      }
    }

    // 2. Eşleşmemiş kalan diğer kuşlar (bekar damızlıklar, uçanlar vb.)
    for (const b of coopBirds) {
      if (processedBirdIds.has(b.id)) continue
      if (b.status === 'yavru') continue
      processedBirdIds.add(b.id)
      familyBlocks.push({
        type: 'unpaired',
        bird: b,
        chicks: []
      })
    }

    // 3. Ebeveynleri bu grupta olmayan bağımsız yavrular
    for (const b of coopBirds) {
      if (processedBirdIds.has(b.id)) continue
      processedBirdIds.add(b.id)
      familyBlocks.push({
        type: 'orphan_chick',
        bird: b,
        chicks: []
      })
    }

    coopSections.push({
      coop,
      birdsCount: coopBirds.length,
      familyBlocks
    })
  }

  coopSections.sort((a, b) => a.coop.name.localeCompare(b.coop.name, 'tr'))
  return coopSections
}

/**
 * Sol ayak kuşun GELDİĞİ soy, sağ ayak KENDİ soyudur; ikisi ayrı satırdır.
 */
function footLines(b) {
  const out = []
  for (const foot of ['left', 'right']) {
    const code = footCode(b, foot)
    const num = footNumber(b, foot)
    if (code || num) out.push({ foot, code, num })
  }
  return out
}

/**
 * Liste kartındaki künye satırları.
 *
 * Her ayak AYRI satırda gösterilir; numara renk rozetinin YANINDA küçük
 * kutuda durur (2 hane yeter). Kuşun listede gruplandığı ayak ✓ ile
 * işaretlenir. Hiç ayak künyesi olmayan kuşlarda eski tek satır korunur.
 */
/**
 * Uzun grup adlarının (ör. KAHVERENGİ BEYAZ KLİPS veya KLİPSSİZ / TANIMSIZ)
 * kart başlığında kırpılmadan ve satırı taşırmadan tek satıra sığması için dinamik boyutlandırma.
 */
function groupChipStyle(code, isNarrow = false) {
  if (!code) return undefined
  const maxInnerW = isNarrow ? 98 : 142
  const maxFont = isNarrow ? 10.5 : 12
  const px = fitFontSize(dispTr(code), maxInnerW, {
    font: '700 12px "Segoe UI", system-ui, -apple-system, sans-serif',
    max: maxFont,
    min: 6
  })
  return {
    fontSize: `${px}px`,
    letterSpacing: px <= 8.5 ? '-0.3px' : '-0.15px',
    padding: '0 2px'
  }
}

/**
 * Uzun cins adlarının (ör. BEYAZ SARILARDAN, BEYAZ KIRMIZILARDAN) satırda kırpılmadan
 * ve ilk harfi kesilmeden tam sığması için dinamik stil
 */
function cinsiBadgeStyle(cinsi) {
  if (!cinsi) return undefined
  const len = cinsi.length
  if (len > 18) {
    return { fontSize: '8px', letterSpacing: '-0.35px', padding: '0 3px' }
  }
  if (len > 14) {
    return { fontSize: '8.5px', letterSpacing: '-0.25px', padding: '0 4px' }
  }
  if (len > 10) {
    return { fontSize: '9.5px', letterSpacing: '-0.15px', padding: '0 4px' }
  }
  return undefined
}

function ClipLines({ bird: b, fp, isCifthaneCoop }) {
  const lines = footLines(b)
  const isFosterKid = Boolean(b.fosterParentId && b.status === 'yavru')
  const rawNest = isCifthaneCoop
    ? (b.cifthaneNo || fp?.cifthaneNo || '')
    : (b.nestNo || fp?.nestNo || '')
  const nestVal = normNestNo(rawNest)

  const rawNest2 = !isCifthaneCoop ? (b.nestNo2 || '') : ''
  const nestVal2 = normNestNo(rawNest2)

  const nestIcon = isFosterKid ? '🍼' : (isCifthaneCoop ? '🏠' : '📦')
  const nestTitle = isFosterKid
    ? (isCifthaneCoop ? dispTr(`Emanet Çifthane #${nestVal}`) : dispTr(`Emanet Yuvalık #${nestVal}`))
    : (isCifthaneCoop ? dispTr(`Çifthane #${nestVal}`) : dispTr(`Yuva #${nestVal}`))

  if (!lines.length) {
    return (
      <div className="bird-ring">
        {(b.sex || b.status === 'yavru') && <span className={`tag ${b.sex === '?' || (!b.sex && b.status === 'yavru') ? 'yavru' : (b.sex || '')}`}>{dispTr(SEX[b.sex] || (b.status === 'yavru' ? 'YAVRU' : '—'))}</span>}
        {nestVal ? (
          <span
            className="tag tag-nest"
            style={{
              background: isFosterKid ? 'rgba(168, 85, 247, 0.22)' : 'var(--panel-2)',
              border: isFosterKid ? '1px solid rgba(250, 204, 21, 0.65)' : (isCifthaneCoop ? '1px solid var(--accent)' : '1px solid rgba(56, 189, 248, 0.45)'),
              color: isFosterKid ? '#facc15' : (isCifthaneCoop ? 'var(--accent)' : '#38bdf8'),
              fontWeight: 800,
              fontSize: 11
            }}
            title={nestTitle}
          >
            {`${nestIcon} #${nestVal}`}
          </span>
        ) : null}
        {nestVal2 ? (
          <span
            className="tag tag-nest"
            style={{
              background: 'var(--panel-2)',
              border: '1px solid rgba(250, 204, 21, 0.55)',
              color: '#facc15',
              fontWeight: 800,
              fontSize: 11
            }}
            title={dispTr(`2. Yuva #${nestVal2}`)}
          >
            {`📦 #${nestVal2}`}
          </span>
        ) : null}
        {b.cinsi && (
          <span className="bird-cinsi" style={cinsiBadgeStyle(b.cinsi)} title={dispTr(b.cinsi)}>
            <span>{dispTr(b.cinsi)}</span>
          </span>
        )}
        <span
          className={`tag durum-${b.status || 'damizlik'}`}
          style={isKactiPending(b) ? { background: '#f59e0b', color: '#000', fontWeight: 800 } : undefined}
        >
          {dispTr(isKactiPending(b) ? '🕊️ KAÇTI' : statusLabel(b.status))}
        </span>
      </div>
    )
  }

  // Profilde ayak seçildiyse listede yalnızca seçilen ayak gösterilir.
  const shown = b.listFoot ? lines.filter(ln => ln.foot === b.listFoot) : lines

  return (
    <>
      {shown.map((ln, i) => (
        <div className="bird-ring" key={ln.foot}>
          {ln.num ? (() => {
            const chip = ringChip(ln.code)
            const bg = chip ? chip.dolgu : null
            const fg = chip ? chip.yazi : null
            const dark = chip?.isDark === true
            return (
              <span
                className="bird-num"
                style={{
                  background: bg || undefined,
                  color: fg || undefined,
                  borderColor: bg || undefined,
                  boxShadow: dark ? '0 0 0 1px rgba(255,255,255,0.45)' : undefined,
                }}
              >
                {ln.num}
              </span>
            )
          })() : null}
          {i === 0 && (b.sex || b.status === 'yavru') ? <span className={`tag ${b.sex === '?' || (!b.sex && b.status === 'yavru') ? 'yavru' : (b.sex || '')}`}>{dispTr(SEX[b.sex] || (b.status === 'yavru' ? 'YAVRU' : '—'))}</span> : null}
          {i === 0 && nestVal ? (
            <span
              className="tag tag-nest"
              style={{
                background: isFosterKid ? 'rgba(168, 85, 247, 0.22)' : 'var(--panel-2)',
                border: isFosterKid ? '1px solid rgba(250, 204, 21, 0.65)' : (isCifthaneCoop ? '1px solid var(--accent)' : '1px solid rgba(56, 189, 248, 0.45)'),
                color: isFosterKid ? '#facc15' : (isCifthaneCoop ? 'var(--accent)' : '#38bdf8'),
                fontWeight: 800,
                fontSize: 11
              }}
              title={nestTitle}
            >
              {`${nestIcon} #${nestVal}`}
            </span>
          ) : null}
          {i === 0 && nestVal2 ? (
            <span
              className="tag tag-nest"
              style={{
                background: 'var(--panel-2)',
                border: '1px solid rgba(250, 204, 21, 0.55)',
                color: '#facc15',
                fontWeight: 800,
                fontSize: 11
              }}
              title={dispTr(`2. Yuva #${nestVal2}`)}
            >
              {`📦 #${nestVal2}`}
            </span>
          ) : null}
          {i === 0 && b.cinsi ? (
            <span className="bird-cinsi" style={cinsiBadgeStyle(b.cinsi)} title={dispTr(b.cinsi)}>
              <span>{dispTr(b.cinsi)}</span>
            </span>
          ) : null}
          {i === 0 ? (
            <span
              className={`tag durum-${b.status || 'damizlik'}`}
              style={isKactiPending(b) ? { background: '#f59e0b', color: '#000', fontWeight: 800 } : undefined}
            >
              {dispTr(isKactiPending(b) ? '🕊️ KAÇTI' : statusLabel(b.status))}
            </span>
          ) : null}
        </div>
      ))}
    </>
  )
}

/**
 * "Eşli kuş" ekranı.
 *
 * Her satır bir ÇİFTLEŞME kaydı: DİŞİ solda, ERKEK sağda. Kuşun
 * cinsiyeti bilinmiyorsa yer boş bırakılmaz, kart sağa dayanır.
 * Yavruların sayısı satırın altında gösterilir.
 */
function MatedList({ db, allDb, coops = [], activeCoopId = '', onClose, onOpen }) {
  const [expandedPairs, setExpandedPairs] = useState(new Set())
  // Eş ve yavru bağları kümes sınırını aşar. Bu yüzden ekran, aktif kümenin
  // görünümüyle (`db`) sınırlı kalmaz; kuşları ve yavruları tam veriden
  // (`allDb`) çözer. Sayılar yine aktif kümeye göre hesaplanır.
  const sourceDb = allDb || db

  const togglePairKids = (pairingId) => {
    setExpandedPairs(prev => {
      const next = new Set(prev)
      if (next.has(pairingId)) next.delete(pairingId)
      else next.add(pairingId)
      return next
    })
  }

  const breakdown = useMemo(
    () => coopMatingBreakdown(sourceDb, activeCoopId),
    [sourceDb, activeCoopId]
  )

  /**
   * Çiftleşmenin yavruları: `chickIds` + kuşların kendi baba/anne alanları.
   * Yavru başka kümede olsa bile burada görünür; kümes rozetiyle işaretlenir.
   */
  const withKids = useCallback((item) => {
    const p = item.pairing
    const ids = new Set([...(p.chickIds || [])])
    for (const b of sourceDb.birds || []) {
      if (b.sireId === p.maleId && b.damId === p.femaleId) ids.add(b.id)
    }
    const kids = (sourceDb.birds || [])
      .filter(b => ids.has(b.id))
      .sort(compareBirds)
    return { ...item, kids }
  }, [sourceDb.birds])

  const pairRows = useMemo(
    () => [...breakdown.samePairs, ...breakdown.crossPairs]
      .map(withKids)
      .sort((a, b) => compareBirds(a.male || a.female, b.male || b.female)),
    [breakdown.samePairs, breakdown.crossPairs, withKids]
  )

  const orphanRows = useMemo(
    () => [...breakdown.orphanPairs]
      .map(withKids)
      .sort((a, b) => compareBirds(a.male || a.female, b.male || b.female)),
    [breakdown.orphanPairs, withKids]
  )

  /**
   * İki ebeveyni de başka kümede olup yavrusu bu kümede kalan çiftler.
   * `scopeDb` bu kayıtları yavru bağlantısı sayesinde gösterir; Eşli Kuşlar
   * ekranında da ayrı bir "ortak yavru" bölümünde görünmelidir.
   */
  const sharedChickRows = useMemo(() => {
    const known = new Set([
      ...breakdown.samePairs.map(x => x.pairing.id),
      ...breakdown.crossPairs.map(x => x.pairing.id),
      ...breakdown.orphanPairs.map(x => x.pairing.id)
    ])
    const byBirdId = new Map((sourceDb.birds || []).map(b => [b.id, b]))
    return (db.pairings || [])
      .filter(p => !isFormer(p) && !known.has(p.id))
      .map(p => ({
        pairing: p,
        male: p.maleId ? (byBirdId.get(p.maleId) || null) : null,
        female: p.femaleId ? (byBirdId.get(p.femaleId) || null) : null
      }))
      .filter(x => x.male || x.female)
      .map(withKids)
      .sort((a, b) => compareBirds(a.male || a.female, b.male || b.female))
  }, [db.pairings, breakdown, sourceDb.birds, withKids])

  const crossCount = breakdown.crossPairs.length

  const coopNameOf = (bird) => {
    if (!bird || !activeCoopId) return ''
    const id = resolveBirdCoopId(bird, coops)
    if (!id || id === activeCoopId) return ''
    return (coops.find(c => c.id === id) || {}).name || ''
  }

  const crossNotes = (item) => {
    const out = []
    const maleName = coopNameOf(item.male)
    const femaleName = coopNameOf(item.female)
    if (maleName) out.push(`${dispTr('ERKEK')}: ${dispTr(maleName)}`)
    if (femaleName) out.push(`${dispTr('DİŞİ')}: ${dispTr(femaleName)}`)
    return out
  }

  const renderPairCard = (item, { orphan = false, shared = false } = {}) => {
    const { pairing: p, male, female, kids } = item
    const isKidsOpen = expandedPairs.has(p.id)
    const cross = crossNotes(item)
    const missing = []
    if (item.maleMissing) missing.push(`${dispTr('ERKEK')} (ID: ${p.maleId})`)
    if (item.femaleMissing) missing.push(`${dispTr('DİŞİ')} (ID: ${p.femaleId})`)

    return (
      <div key={p.id} className={`pair-card${orphan ? ' pair-card-orphan' : ''}`}>
        {/* 2 Kare Kart Yan Yana (Dişi Solda, Erkek Sağda) -> Birlikte Dikdörtgen */}
        <div className="pair-couple-row">
          <PairSquare
            bird={female}
            role="DİŞİ"
            isFemale={true}
            onOpen={onOpen}
            coops={coops}
            activeCoopId={activeCoopId}
            missingId={p.femaleId}
          />

          <div className="pair-link">
            <span className="pair-link-icon">🔗</span>
            <span className="pair-status-tag">{dispTr('EŞ')}</span>
          </div>

          <PairSquare
            bird={male}
            role="ERKEK"
            isFemale={false}
            onOpen={onOpen}
            coops={coops}
            activeCoopId={activeCoopId}
            missingId={p.maleId}
          />
        </div>

        {cross.length > 0 && (
          <div className="pair-cross-note">
            <span>🔄</span>
            <span>{dispTr('Eşi başka kümede:')} {cross.join(' · ')}</span>
          </div>
        )}

        {orphan && (
          <div className="pair-orphan-note">
            <b>{dispTr('KOPUK KAYIT')}</b>
            <span>{dispTr('Kuş kaydı bulunmayan taraf:')} {missing.join(', ')}</span>
            {p.date && <span>{fmtDate(p.date)}</span>}
          </div>
        )}

        {shared && (
          <div className="pair-cross-note">
            <span>🐣</span>
            <span>{dispTr('Ebeveynler başka kümede; yavru bu kümede olduğu için çift burada gösteriliyor.')}</span>
          </div>
        )}

        {/* Alt Kısım: Yavruları Göster Butonu */}
        <div className="pair-kids-section">
          {kids.length > 0 ? (
            <>
              <button
                type="button"
                className={`pair-kids-toggle-btn ${isKidsOpen ? 'open' : ''}`}
                onClick={() => togglePairKids(p.id)}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span>🐣</span>
                  <span>{kids.length} {dispTr('Yavruyu')} {dispTr(isKidsOpen ? 'Gizle' : 'Göster')}</span>
                </span>
                <span className="arrow">{isKidsOpen ? '▲' : '▼'}</span>
              </button>

              {isKidsOpen && (
                <div className="pair-kids-drawer">
                  <div className="pair-kids-grid">
                    {kids.map(k => (
                      <div
                        key={k.id}
                        className="pair-kid-item"
                        onClick={() => onOpen(k.id)}
                        title="Yavru detayını açmak için tıklayın"
                      >
                        <Ring text={ringOf(k)} />
                        {k.name && k.name !== ringOf(k) && <span className="kid-name">«{dispTr(k.name)}»</span>}
                        {k.sex && (
                          <span className={`kid-sex ${k.sex}`}>
                            {dispTr(k.sex === 'F' ? '♀ DİŞİ' : k.sex === 'M' ? '♂ ERKEK' : '?')}
                          </span>
                        )}
                        {k.cinsi && <span className="kid-cinsi">{dispTr(k.cinsi)}</span>}
                        <CoopTag bird={k} coops={coops} activeCoopId={activeCoopId} compact />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="pair-no-kids">🐣 {dispTr('Henüz kayıtlı yavru yok')}</div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div
      className="overlay"
      style={{ zIndex: 70 }}
      onMouseDown={e => e.target === e.currentTarget && onClose()}
    >
      <div className="modal pair-modal" style={{ maxWidth: 720 }}>
        <div className="modal-head">
          <h2>{dispTr(`Eşli Kuşlar (${pairRows.length} çift)`)}</h2>
          <button className="x" onClick={onClose}>×</button>
        </div>

        <p className="hint">
          {dispTr('Yalnızca şu an eşi olan çiftleşmeler listelenir. Eski eşler kuş sayfasındaki')} <b>{dispTr('Eski Eşler')}</b>{dispTr(' sekmesinde durur.')}
        </p>

        <p className="hint pair-summary">
          <b>{breakdown.mated}</b> {dispTr('eşli kuş')}
          {' · '}<b>{breakdown.samePairs.length}</b> {dispTr('aynı kümesde çift')}
          {crossCount > 0 && <> {' · '}<b>{crossCount}</b> {dispTr('eşi başka kümede')}</>}
          {orphanRows.length > 0 && <> {' · '}<b>{orphanRows.length}</b> {dispTr('kopuk kayıt')}</>}
          {' · '}<b>{breakdown.unpaired.length}</b> {dispTr('eşsiz kuş')}
        </p>

        {!pairRows.length && (
          <p className="hint" style={{ padding: '24px 0', textAlign: 'center' }}>
            {dispTr('Şu an eşi olan kuş yok.')}
          </p>
        )}

        <div className="pair-list">
          {pairRows.map(item => renderPairCard(item))}
        </div>

        {crossCount > 0 && (
          <p className="hint pair-cross-summary">
            {dispTr(`${crossCount} çiftin eşi başka kümede. Bu kuşlar silinmiş değildir; kümes rozetiyle gösterilir ve "eşli" sayacına dahildir.`)}
          </p>
        )}

        {sharedChickRows.length > 0 && (
          <div className="pair-shared-section">
            <h3>{dispTr('Yavrusu Bu Kümede Olan Çiftler')} ({sharedChickRows.length})</h3>
            <p className="hint">
              {dispTr('Bu çiftlerin iki ebeveyni de başka kümede; yavruları bu kümede olduğu için burada gösteriliyor.')}
            </p>
            <div className="pair-list">
              {sharedChickRows.map(item => renderPairCard(item, { shared: true }))}
            </div>
          </div>
        )}

        {orphanRows.length > 0 && (
          <div className="pair-orphan-section">
            <h3>{dispTr('Kuşu Silinmiş Çiftleşme Kayıtları')} ({orphanRows.length})</h3>
            <p className="hint" style={{ color: 'var(--danger)' }}>
              {dispTr('Bu kayıtlarda bir tarafın kuş kaydı gerçekten yok. Silinmiş tarafın kimliği aşağıda yazılı; kalan taraf eşli sayacında sayılmaya devam eder.')}
            </p>
            <div className="pair-list">
              {orphanRows.map(item => renderPairCard(item, { orphan: true }))}
            </div>
          </div>
        )}

        {breakdown.unpaired.length > 0 && (
          <div className="pair-unpaired-section">
            <h3>{dispTr('Eşi Olmayan Kuşlar')} ({breakdown.unpaired.length})</h3>
            <p className="hint">
              {dispTr('Bu kuşların güncel bir eş kaydı yok. Toplam ile eşli sayısı arasındaki fark bu listedir.')}
            </p>
            <div className="pair-unpaired-list">
              {[...breakdown.unpaired].sort(compareBirds).map(b => (
                <button
                  key={b.id}
                  type="button"
                  className="pair-unpaired-item"
                  onClick={() => onOpen(b.id)}
                  title="Kuş detayına gitmek için tıklayın"
                >
                  <Ring text={ringOf(b)} />
                  <span className={`tag ${b.sex === '?' || (!b.sex && b.status === 'yavru') ? 'yavru' : (b.sex || '')}`}>{dispTr(SEX[b.sex] || (b.status === 'yavru' ? 'YAVRU' : 'CİNSİYETSİZ'))}</span>
                  <span className="muted">{dispTr(b.cinsi || '—')}</span>
                  {b.name && <span className="muted">«{dispTr(b.name)}»</span>}
                  <CoopTag bird={b} coops={coops} activeCoopId={activeCoopId} compact />
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="form-actions center">
          <button className="btn" onClick={onClose} style={{ width: '100%' }}>{dispTr('Kapat')}</button>
        </div>
      </div>
    </div>
  )
}

function PairSquare({ bird, role, isFemale, onOpen, coops = [], activeCoopId = '', missingId = '' }) {
  if (!bird) {
    return (
      <div className={`pair-square empty ${isFemale ? 'female' : 'male'}`}>
        <div className={`pair-square-role ${isFemale ? 'female' : 'male'}`}>
          {dispTr(isFemale ? '♀ DİŞİ' : '♂ ERKEK')}
        </div>
        <div className="hint" style={{ marginTop: 8 }}>
          {dispTr(missingId ? 'Kayıt silinmiş' : 'Taraf belirtilmemiş')}
        </div>
        {missingId && (
          <div className="hint" style={{ fontSize: 9, wordBreak: 'break-all', marginTop: 2 }}>
            ID: {missingId}
          </div>
        )}
      </div>
    )
  }

  return (
    <div
      className={`pair-square ${isFemale ? 'female' : 'male'}`}
      onClick={() => onOpen(bird.id)}
      title={`${role} detayına gitmek için tıklayın`}
    >
      <div className={`pair-square-role ${isFemale ? 'female' : 'male'}`}>
        {dispTr(isFemale ? '♀ DİŞİ' : '♂ ERKEK')}
      </div>

      <div className="pair-square-pic">
        {(bird.photos || []).length
          ? <PhotoImg name={bird.photos[0]} small />
          : <span className="bird-thumb-empty" />}
      </div>

      <div className="pair-square-ring">
        <Ring text={ringOf(bird)} />
      </div>

      {bird.name ? (
        <div className="pair-square-name" title={bird.name}>«{dispTr(bird.name)}»</div>
      ) : (
        <div className="pair-square-name muted">—</div>
      )}

      {bird.cinsi && (
        <div className="pair-square-cinsi">{dispTr(bird.cinsi)}</div>
      )}

      <CoopTag bird={bird} coops={coops} activeCoopId={activeCoopId} compact />

      <span className={`tag durum-${bird.status || 'damizlik'}`} style={{ fontSize: 10, marginTop: 4, padding: '1px 6px' }}>
        {dispTr(statusLabel(bird.status))}
      </span>
    </div>
  )
}

/**
 * Bir kuşun belirtilen ayaktaki klips kodunda `color` rengini arar.
 *
 * Tek klipsli kuşlarda (yalnızca `code` dolu) ayak bilinmediği için kod her
 * iki ayak için de dikkate alınır; böylece kullanıcı tek renk seçince kuş
 * mutlaka karşısına gelir. Renk karşılaştırması foldTr ile yapılır; böylece
 * "MAVİ" ↔ "MAVI", "YEŞİL" ↔ "YESIL" gibi yazımlar da eşleşir.
 */
function matchesExactKlipsCode(birdCode, selectedCode) {
  const norm = s => foldTr(String(s || '')).replace(/[\s-]+/g, ' ').replace(/\bklips\b/g, '').trim()
  const a = norm(birdCode)
  const b = norm(selectedCode)
  return Boolean(a && b && a === b)
}

function birdHasClipColor(b, color, foot) {
  if (!String(color || '').trim()) return true
  const texts = []
  if (foot === 'right') {
    if (b.rightCode) texts.push(b.rightCode)
    else if (!b.leftCode && b.code) texts.push(b.code)
  } else {
    if (b.leftCode) texts.push(b.leftCode)
    else if (!b.rightCode && b.code) texts.push(b.code)
  }
  return texts.some(t => matchesExactKlipsCode(t, color))
}

/**
 * "Klips Rengiyle Bul" penceresi: sağ ve/veya sol ayak klips rengini seçip
 * ona uyan kuşları listeler. Tek renk yeterlidir; iki ayak da seçilirse
 * yalnızca her ikisine de uyan kuşlar gösterilir.
 */
function ClipColorFinder({ colors, rightSel, leftSel, onChange, onClose }) {
  const [draftRight, setDraftRight] = useState(rightSel || '')
  const [draftLeft, setDraftLeft] = useState(leftSel || '')
  // "Çift Renkleri Göster": her iki seçiciye de aynı anda uygulanır.
  const [showDual, setShowDual] = useState(() => isDualCode(rightSel) || isDualCode(leftSel))

  return (
    <div
      className="overlay"
      style={{ zIndex: 75 }}
      onMouseDown={e => e.target === e.currentTarget && onClose()}
    >
      <div className="modal" style={{ maxWidth: 460 }}>
        <div className="modal-head">
          <h2>🎨 {dispTr('Klips Rengiyle Bul')}</h2>
          <button className="x" onClick={onClose}>×</button>
        </div>

        <p className="hint" style={{ marginTop: 0 }}>
          {dispTr('Sağ ve/veya sol ayak klips rengini seçin.')} <b>{dispTr('Tek renk')}</b> {dispTr('seçmeniz yeterlidir; iki ayak da seçilirse yalnızca')} <b>{dispTr('her ikisine de uyan')}</b> {dispTr('kuşlar listelenir.')}
        </p>

        {/* Çift renk tik kutusu — kuş ekleme ekranındaki gibi, iki seçiciye ortak */}
        <label
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 12,
            fontWeight: 600,
            color: showDual ? 'var(--accent, #38bdf8)' : 'var(--muted)',
            cursor: 'pointer',
            userSelect: 'none',
            background: showDual ? 'rgba(56, 189, 248, 0.12)' : 'transparent',
            padding: '3px 8px',
            borderRadius: 6,
            border: `1px solid ${showDual ? 'var(--accent, #38bdf8)' : 'transparent'}`,
            marginBottom: 12
          }}
        >
          <input
            type="checkbox"
            checked={showDual}
            onChange={e => setShowDual(e.target.checked)}
            style={{ accentColor: 'var(--accent, #38bdf8)', width: 15, height: 15, cursor: 'pointer' }}
          />
          <span>🎨 {dispTr('Çift Renkleri Göster')}</span>
        </label>

        <div className="field" style={{ marginTop: 0 }}>
          <label>{dispTr('SOL AYAK')}</label>
          <CodePicker
            isColor
            selectOnly
            codes={colors}
            value={draftLeft}
            onChange={setDraftLeft}
            dualMode={showDual}
            onDualModeChange={setShowDual}
            title="Sol Ayak Klips Rengi"
            emptyText={dispTr('Kayıtlı klips rengi yok.')}
          />
        </div>

        <div className="field">
          <label>{dispTr('SAĞ AYAK')}</label>
          <CodePicker
            isColor
            selectOnly
            codes={colors}
            value={draftRight}
            onChange={setDraftRight}
            dualMode={showDual}
            onDualModeChange={setShowDual}
            title="Sağ Ayak Klips Rengi"
            emptyText={dispTr('Kayıtlı klips rengi yok.')}
          />
        </div>

        <div className="form-actions">
          <button
            type="button"
            className="btn"
            onClick={() => { setDraftRight(''); setDraftLeft('') }}
          >
            {dispTr('Temizle')}
          </button>
          <div className="spacer" />
          <button type="button" className="btn" onClick={onClose}>{dispTr('Vazgeç')}</button>
          <button
            type="button"
            className="btn primary"
            onClick={() => { onChange(draftRight, draftLeft); onClose() }}
          >
            {dispTr('Kuşları Bul')}
          </button>
        </div>
      </div>
    </div>
  )
}