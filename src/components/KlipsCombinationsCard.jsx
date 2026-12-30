import { useEffect, useMemo, useState } from 'react'
import { dispTr, isGone, sortTr, trSearch, trUpper, readSessionState, writeSessionState } from '../lib.js'
import { coopList, isCifthaneCoop, resolveBirdCoopId } from '../coops.js'
import Ring from './Ring.jsx'

const DEFAULT_YELLOW_BASES = ['SARI', 'BEYAZ', 'TURUNCU']
const DEFAULT_RED_BASES = ['KIRMIZI', 'SİYAH', 'MOR']
const DEFAULT_EXCLUDED_COLORS = ['KAHVERENGİ', 'BEJ', 'LİLA']
const DEFAULT_PALETTE = [
  'SARI', 'TURUNCU', 'BEYAZ', 'GRİ', 'YEŞİL NEON',
  'KIRMIZI', 'SİYAH', 'MOR', 'MAVİ', 'BORDO',
  'YEŞİL', 'PEMBE', 'TURKUAZ', 'LİLA', 'MAVİ AÇIK', 'BEJ', 'KARAMEL', 'KAHVERENGİ'
]
const YELLOW_BREEDS = ['LİMONİ', 'LIMONI', 'SARI KOMPLE', 'BEYAZ SARILARDAN', 'ÇİKOLATA', 'CIKOLATA']
const RED_BREEDS = ['ÇAKAL', 'CAKAL', 'KIRMIZI KOMPLE', 'JOKER', 'BEYAZ KIRMIZILARDAN']

const BASE_STORAGE_KEY = 'guvercin:klips_combo_bases_v3'
const EXCLUDED_STORAGE_KEY = 'guvercin:klips_combo_excluded_v3'
const CROSS_PAIR_STORAGE_KEY = 'guvercin:klips_cross_pair_codes_v1'
const FILTER_STORAGE_KEY = 'guvercin:klips_combo_filters_v1'
const SIMPLIFY_COOPS_STORAGE_KEY = 'guvercin:klips_simplify_coops_v1'
const SIMPLIFY_ALLOW_DIFF_COOP_KEY = 'guvercin:klips_simplify_allow_diff_coop_v1'

const COLOR_GRID_STYLE = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(126px, 1fr))',
  gap: 6
}

const COLOR_BTN_STYLE = {
  width: '100%',
  height: 28,
  fontSize: 11,
  padding: '0 6px',
  justifyContent: 'center',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis'
}

function cleanColorName(raw) {
  return trUpper(String(raw || '').trim())
    .replace(/\s+KLİPS$/i, '')
    .replace(/\s+KLIPS$/i, '')
    .replace(/NEON\s+YEŞİL/gi, 'YEŞİL NEON')
    .replace(/NEON\s+YESIL/gi, 'YEŞİL NEON')
    .trim()
}

function readStoredBases() {
  try {
    const raw = localStorage.getItem(BASE_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed?.yellow) && Array.isArray(parsed?.red)) {
      return parsed
    }
  } catch {}
  return null
}

function readStoredExcluded() {
  try {
    const raw = localStorage.getItem(EXCLUDED_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    return Array.isArray(parsed) ? parsed : DEFAULT_EXCLUDED_COLORS
  } catch {
    return DEFAULT_EXCLUDED_COLORS
  }
}

function readStoredCrossPairs() {
  try {
    const raw = localStorage.getItem(CROSS_PAIR_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    return Array.isArray(parsed) ? parsed.map(cleanColorName).filter(Boolean) : []
  } catch {
    return []
  }
}

function breedGroupOf(cinsi) {
  const c = trUpper(String(cinsi || '').trim())
  if (!c) return null
  if (YELLOW_BREEDS.some(y => c.includes(y))) return 'yellow'
  if (RED_BREEDS.some(r => c.includes(r))) return 'red'
  return null
}

function isMisriBreed(cinsi) {
  return trSearch(cinsi || '').includes('MISRI')
}

export default function KlipsCombinationsCard({ db, parsedSingleCodes, parsedDualCodes, onAddDualCode, onSaveComboConfig, onNotify }) {
  const cloudCfg = db?.settings?.klipsComboConfig
  const stored = readStoredBases()
  const [yellowBases, setYellowBases] = useState(() => Array.isArray(cloudCfg?.yellowBases) ? cloudCfg.yellowBases : (stored?.yellow || DEFAULT_YELLOW_BASES))
  const [redBases, setRedBases] = useState(() => Array.isArray(cloudCfg?.redBases) ? cloudCfg.redBases : (stored?.red || DEFAULT_RED_BASES))
  const [excludedColors, setExcludedColors] = useState(() => Array.isArray(cloudCfg?.excludedColors) ? cloudCfg.excludedColors : readStoredExcluded())
  const [crossPairCodes, setCrossPairCodes] = useState(() => Array.isArray(cloudCfg?.crossPairCodes) ? cloudCfg.crossPairCodes.map(cleanColorName).filter(Boolean) : readStoredCrossPairs())
  const crossPairSet = useMemo(() => new Set(crossPairCodes), [crossPairCodes])
  const [initFilter] = useState(() => readSessionState(FILTER_STORAGE_KEY))

  useEffect(() => {
    const cfg = db?.settings?.klipsComboConfig
    if (!cfg || typeof cfg !== 'object') return
    if (Array.isArray(cfg.yellowBases)) setYellowBases(cfg.yellowBases)
    if (Array.isArray(cfg.redBases)) setRedBases(cfg.redBases)
    if (Array.isArray(cfg.excludedColors)) setExcludedColors(cfg.excludedColors)
    if (Array.isArray(cfg.crossPairCodes)) setCrossPairCodes(cfg.crossPairCodes.map(cleanColorName).filter(Boolean))
  }, [db?.settings?.klipsComboConfig])

  const [statusFilter, setStatusFilter] = useState(() => initFilter.statusFilter || 'all') // 'all' | 'owned' | 'missing' | 'conflict'
  const [groupFilter, setGroupFilter] = useState(() => initFilter.groupFilter || 'all') // 'all' | 'yellow' | 'red'
  const [baseFilter, setBaseFilter] = useState(() => initFilter.baseFilter || '')
  const [search, setSearch] = useState(() => initFilter.search || '')
  const [includeTahta, setIncludeTahta] = useState(() => Boolean(initFilter.includeTahta))
  const [noReverse, setNoReverse] = useState(() => initFilter.noReverse !== false)
  const [showBaseEditor, setShowBaseEditor] = useState(false)
  const [showSimplifyPlan, setShowSimplifyPlan] = useState(false)
  const [selectedFilaments, setSelectedFilaments] = useState([])

  const persistFilters = (next) => {
    writeSessionState(FILTER_STORAGE_KEY, {
      statusFilter, groupFilter, baseFilter, search, includeTahta, noReverse, ...next
    })
  }

  const saveComboConfig = (overrides = {}) => {
    onSaveComboConfig?.({
      yellowBases,
      redBases,
      excludedColors,
      crossPairCodes,
      ...overrides
    })
  }

  const updateBases = (nextY, nextR) => {
    setYellowBases(nextY)
    setRedBases(nextR)
    try {
      localStorage.setItem(BASE_STORAGE_KEY, JSON.stringify({ yellow: nextY, red: nextR }))
    } catch {}
    saveComboConfig({ yellowBases: nextY, redBases: nextR })
  }

  const toggleExcludedColor = (color) => {
    const next = excludedColors.includes(color)
      ? excludedColors.filter(c => c !== color)
      : [...excludedColors, color]
    setExcludedColors(next)
    try {
      localStorage.setItem(EXCLUDED_STORAGE_KEY, JSON.stringify(next))
    } catch {}
    setSelectedFilaments(cur => cur.filter(f => !next.includes(f)))
    saveComboConfig({ excludedColors: next })
  }

  const clearExcludedColors = () => {
    setExcludedColors([])
    try {
      localStorage.setItem(EXCLUDED_STORAGE_KEY, JSON.stringify([]))
    } catch {}
    saveComboConfig({ excludedColors: [] })
  }

  const toggleCrossPairCode = (code) => {
    const clean = cleanColorName(code)
    if (!clean) return
    const next = crossPairCodes.includes(clean)
      ? crossPairCodes.filter(c => c !== clean)
      : [...crossPairCodes, clean]
    setCrossPairCodes(next)
    try {
      localStorage.setItem(CROSS_PAIR_STORAGE_KEY, JSON.stringify(next))
    } catch {}
    saveComboConfig({ crossPairCodes: next })
  }

  const coops = useMemo(() => coopList(db), [db.settings])
  const coopNameById = useMemo(() => {
    const map = new Map()
    for (const c of coops) map.set(c.id, c.name)
    return map
  }, [coops])

  const tahtaCoopIds = useMemo(() => {
    const ids = new Set()
    for (const c of coops) {
      if (trSearch(c.name).includes('TAHTA') && !isCifthaneCoop(c)) ids.add(c.id)
    }
    return ids
  }, [coops])

  const [simplifyCoopIds, setSimplifyCoopIds] = useState(() => {
    try {
      const raw = localStorage.getItem(SIMPLIFY_COOPS_STORAGE_KEY)
      const parsed = raw ? JSON.parse(raw) : null
      if (Array.isArray(parsed)) return parsed
    } catch {}
    return coops
      .filter(c => !(trSearch(c.name).includes('TAHTA') && !isCifthaneCoop(c)))
      .map(c => c.id)
  })

  const simplifyCoopSet = useMemo(() => new Set(simplifyCoopIds), [simplifyCoopIds])

  const toggleSimplifyCoop = (coopId) => {
    setSimplifyCoopIds(prev => {
      const next = prev.includes(coopId) ? prev.filter(id => id !== coopId) : [...prev, coopId]
      try {
        localStorage.setItem(SIMPLIFY_COOPS_STORAGE_KEY, JSON.stringify(next))
      } catch {}
      return next
    })
  }

  const [allowDiffCoopSameColor, setAllowDiffCoopSameColor] = useState(() => {
    try {
      const raw = localStorage.getItem(SIMPLIFY_ALLOW_DIFF_COOP_KEY)
      if (raw === 'false') return false
    } catch {}
    return true
  })

  const toggleAllowDiffCoop = (checked) => {
    setAllowDiffCoopSameColor(checked)
    try {
      localStorage.setItem(SIMPLIFY_ALLOW_DIFF_COOP_KEY, String(checked))
    } catch {}
  }

  // Palet: ayarlarda kayıtlı düz renkler + varsayılan palet
  const palette = useMemo(() => {
    const fromSettings = (parsedSingleCodes || []).map(cleanColorName).filter(Boolean)
    return sortTr([...new Set([...DEFAULT_PALETTE, ...fromSettings, ...yellowBases, ...redBases])])
  }, [parsedSingleCodes, yellowBases, redBases])

  const excludedSet = useMemo(() => new Set(excludedColors), [excludedColors])
  const activePalette = useMemo(() => palette.filter(c => !excludedSet.has(c)), [palette, excludedSet])
  const activeYellowBases = useMemo(() => yellowBases.filter(c => !excludedSet.has(c)), [yellowBases, excludedSet])
  const activeRedBases = useMemo(() => redBases.filter(c => !excludedSet.has(c)), [redBases, excludedSet])

  // Aktif kuşlardaki klips kullanım haritası (tam kod bazında)
  // Mısri cinsi kuşlar Saya ile aynı klipsi paylaşabildiği için filtre dışı bırakılır.
  const usageMap = useMemo(() => {
    const map = new Map() // codeCore -> { total, yellowCount, redCount, otherCount, nonTahtaYellow, nonTahtaRed, coops: Set }
    for (const b of (db.birds || [])) {
      if (isGone(b)) continue
      if (isMisriBreed(b.cinsi)) continue
      const cId = resolveBirdCoopId(b, coops)
      const isTahta = tahtaCoopIds.has(cId)
      if (!includeTahta && isTahta) continue

      const grp = breedGroupOf(b.cinsi)
      const codes = [...new Set([b.rightCode, b.leftCode, b.code].map(cleanColorName).filter(Boolean))]
      for (const code of codes) {
        if (!map.has(code)) {
          map.set(code, { total: 0, yellowCount: 0, redCount: 0, otherCount: 0, nonTahtaYellow: 0, nonTahtaRed: 0, coops: new Set() })
        }
        const entry = map.get(code)
        entry.total += 1
        if (grp === 'yellow') {
          entry.yellowCount += 1
          if (!isTahta) entry.nonTahtaYellow += 1
        } else if (grp === 'red') {
          entry.redCount += 1
          if (!isTahta) entry.nonTahtaRed += 1
        } else {
          entry.otherCount += 1
        }
        entry.coops.add(coopNameById.get(cId) || cId)
      }
    }
    return map
  }, [db.birds, coops, includeTahta, tahtaCoopIds, coopNameById])

  const dualSetInSettings = useMemo(() => {
    return new Set((parsedDualCodes || []).map(cleanColorName).filter(Boolean))
  }, [parsedDualCodes])

  // Diğer ırklarda (Mısri / Tahta Kümes / Sarı-Kırmızı dışı) kullanılan çok renkli çiftler
  const otherBreedsPairSet = useMemo(() => {
    const set = new Set()
    for (const b of (db.birds || [])) {
      if (isGone(b)) continue
      const cId = resolveBirdCoopId(b, coops)
      const isTahta = tahtaCoopIds.has(cId)
      const grp = breedGroupOf(b.cinsi)
      if (!isMisriBreed(b.cinsi) && !isTahta && grp) continue
      const codes = [...new Set([b.rightCode, b.leftCode, b.code].map(cleanColorName).filter(Boolean))]
      for (const code of codes) {
        if (!code.includes('-')) continue
        const parts = code.split('-').map(x => x.trim()).filter(Boolean)
        if (parts.length === 2) set.add(parts.sort().join('::'))
      }
    }
    return set
  }, [db.birds, coops, tahtaCoopIds])

  // Kombinasyon listesi üretimi (Sarılar + Kırmızılar, öncelik ve 0 çakışma kurallarıyla)
  const combinations = useMemo(() => {
    const ySet = new Set(activeYellowBases)
    const rSet = new Set(activeRedBases)
    const candidates = []

    const buildCandidate = (group, c1, c2) => {
      if (!c1 || !c2 || c1 === c2) return null
      const core = `${c1}-${c2}`
      const revCore = `${c2}-${c1}`
      const pairKey = [c1, c2].sort().join('::')
      const u = usageMap.get(core)
      const uRev = usageMap.get(revCore)
      const inSettings = dualSetInSettings.has(core)
      const myCount = group === 'yellow' ? (u?.nonTahtaYellow || 0) : (u?.nonTahtaRed || 0)
      const otherCount = group === 'yellow' ? (u?.nonTahtaRed || 0) : (u?.nonTahtaYellow || 0)
      const isCrossAllowed = crossPairSet.has(core)
      const effectiveOtherCount = isCrossAllowed ? 0 : otherCount
      const totalCount = u?.total || 0
      const isConflict = effectiveOtherCount > 0 || (uRev ? ((uRev.nonTahtaYellow || 0) + (uRev.nonTahtaRed || 0)) >= myCount && myCount > 0 : false)
      const isCrossBase = group === 'yellow' ? rSet.has(c2) : ySet.has(c2)
      const otherBreedConflict = otherBreedsPairSet.has(pairKey)

      return {
        id: `${group}:${core}`,
        group,
        base: c1,
        top: c2,
        core,
        pairKey,
        fullCode: `${core} KLİPS`,
        totalCount,
        myCount,
        otherCount,
        isCrossAllowed,
        isConflict,
        isCrossBase,
        otherBreedConflict,
        hasReverseUsed: Boolean(uRev && uRev.total > 0),
        coops: u ? [...u.coops] : [],
        inSettings
      }
    }

    for (const base of activeYellowBases) {
      for (const top of activePalette) {
        const item = buildCandidate('yellow', base, top)
        if (item) candidates.push(item)
      }
    }

    for (const base of activeRedBases) {
      for (const top of activePalette) {
        const item = buildCandidate('red', base, top)
        if (item) candidates.push(item)
      }
    }

    if (!noReverse) return candidates

    // Her {A, B} çifti için tek yön seç: hangi cinsten daha çok varsa öncelik onda
    const bestByPair = new Map()
    for (const item of candidates) {
      const prev = bestByPair.get(item.pairKey)
      if (!prev) {
        bestByPair.set(item.pairKey, item)
        continue
      }
      const prevScore = [prev.myCount, prev.isCrossBase ? 0 : 1, prev.inSettings ? 1 : 0]
      const curScore = [item.myCount, item.isCrossBase ? 0 : 1, item.inSettings ? 1 : 0]
      const curBetter =
        curScore[0] > prevScore[0] ||
        (curScore[0] === prevScore[0] && curScore[1] > prevScore[1]) ||
        (curScore[0] === prevScore[0] && curScore[1] === prevScore[1] && curScore[2] > prevScore[2])
      if (curBetter) bestByPair.set(item.pairKey, item)
    }

    return [...bestByPair.values()]
  }, [activeYellowBases, activeRedBases, activePalette, noReverse, usageMap, dualSetInSettings, otherBreedsPairSet, crossPairSet])

  // Acil değişecek klipsler (yanlış taban, iki grupta ortak veya ters yön çakışması — Tahta Kümes ve Mısri hariç)
  const urgentConflicts = useMemo(() => {
    const ySet = new Set(yellowBases)
    const rSet = new Set(redBases)
    const items = []
    for (const [code, u] of usageMap.entries()) {
      if (code === 'KIRMIZI-SARI-SİYAH' || code === 'BOŞ SLOT' || code === 'PEMBE-TURUNCU' || !code.includes('-')) continue
      const parts = code.split('-').map(s => s.trim())
      if (parts.length !== 2) continue
      const [first, second] = parts
      const revCode = `${second}-${first}`
      const revU = usageMap.get(revCode)
      const yCnt = u.nonTahtaYellow || 0
      const rCnt = u.nonTahtaRed || 0
      const revYCnt = revU?.nonTahtaYellow || 0
      const revRCnt = revU?.nonTahtaRed || 0
      const myCnt = yCnt + rCnt
      const revCnt = revYCnt + revRCnt

      const isCrossAllowed = crossPairSet.has(code)
      const bothGroups = !isCrossAllowed && yCnt > 0 && rCnt > 0
      const wrongYellow = !isCrossAllowed && yCnt > 0 && !ySet.has(first)
      const wrongRed = !isCrossAllowed && rCnt > 0 && !rSet.has(first)
      const hasExcluded = excludedSet.has(first) || excludedSet.has(second)
      const reverseConflict = revCnt > 0 && (myCnt <= revCnt)
      if (bothGroups || wrongYellow || wrongRed || hasExcluded || reverseConflict) {
        items.push({
          code,
          yellowCount: yCnt,
          redCount: rCnt,
          coops: [...u.coops],
          reason: bothGroups
            ? 'İki grupta da kullanılıyor'
            : hasExcluded
              ? 'Hariç tutulan renk içeriyor'
              : reverseConflict
                ? `Tersi (${revCode}: ${revCnt} kuş) daha çok — öncelik onda`
                : wrongYellow
                  ? `Sarı tabanı (${yellowBases.join('/')}) dışında`
                  : `Kırmızı tabanı (${redBases.join('/')}) dışında`
        })
      }
    }
    return items.sort((a, b) => (b.yellowCount + b.redCount) - (a.yellowCount + a.redCount))
  }, [usageMap, yellowBases, redBases, excludedSet, crossPairSet])

  // Sadeleştirme Planı: yalnızca seçili (tikli) kümesleri kıyaslayarak değişecek klipsleri hazır boş klipslerle eşleştir
  const simplifyPlan = useMemo(() => {
    const sUsageMap = new Map()
    const sOtherPairs = new Set()
    for (const b of (db.birds || [])) {
      if (isGone(b)) continue
      const cId = resolveBirdCoopId(b, coops)
      if (!simplifyCoopSet.has(cId)) continue
      const misri = isMisriBreed(b.cinsi)
      const grp = breedGroupOf(b.cinsi)
      const codes = [...new Set([b.rightCode, b.leftCode, b.code].map(cleanColorName).filter(Boolean))]
      for (const code of codes) {
        if (!code.includes('-') || code === 'KIRMIZI-SARI-SİYAH' || code === 'BOŞ SLOT' || code === 'PEMBE-TURUNCU') continue
        const parts = code.split('-').map(s => s.trim()).filter(Boolean)
        if (parts.length !== 2) continue
        if (misri || !grp) {
          sOtherPairs.add([...parts].sort().join('::'))
        }
        if (misri) continue
        if (!sUsageMap.has(code)) {
          sUsageMap.set(code, { yellowCount: 0, redCount: 0, coops: new Set(), byCoop: new Map(), birds: [] })
        }
        const entry = sUsageMap.get(code)
        entry.birds.push({ bird: b, cId, grp })
        if (!entry.byCoop.has(cId)) entry.byCoop.set(cId, { yellow: 0, red: 0 })
        const cEntry = entry.byCoop.get(cId)
        if (grp === 'yellow') {
          entry.yellowCount += 1
          cEntry.yellow += 1
        } else if (grp === 'red') {
          entry.redCount += 1
          cEntry.red += 1
        }
        entry.coops.add(coopNameById.get(cId) || cId)
      }
    }

    const ySet = new Set(yellowBases)
    const rSet = new Set(redBases)
    const changeTargets = []
    const seenCodes = new Set()

    for (const [code, u] of sUsageMap.entries()) {
      const [first, second] = code.split('-').map(s => s.trim())
      const revCode = `${second}-${first}`
      const revU = sUsageMap.get(revCode)
      const yCnt = u.yellowCount
      const rCnt = u.redCount
      const myCnt = yCnt + rCnt
      if (myCnt === 0) continue
      const revCnt = revU ? (revU.yellowCount + revU.redCount) : 0

      const isCrossAllowed = crossPairSet.has(code)
      const bothGroups = !isCrossAllowed && yCnt > 0 && rCnt > 0
      const wrongYellow = !isCrossAllowed && yCnt > 0 && !ySet.has(first)
      const wrongRed = !isCrossAllowed && rCnt > 0 && !rSet.has(first)
      const hasExcluded = excludedSet.has(first) || excludedSet.has(second)
      const reverseConflict = revCnt > 0 && (myCnt <= revCnt)

      if (bothGroups || wrongYellow || wrongRed || reverseConflict || hasExcluded) {
        seenCodes.add(code)
        const isRequired = bothGroups || wrongYellow || wrongRed || reverseConflict
        const excludedHits = [first, second].filter(c => excludedSet.has(c))
        changeTargets.push({
          code,
          yellowCount: yCnt,
          redCount: rCnt,
          coops: [...u.coops],
          priority: isRequired ? 1 : 2,
          group: yCnt >= rCnt ? 'yellow' : 'red',
          reason: bothGroups
            ? 'İki grupta da kullanılıyor'
            : reverseConflict
              ? `Tersi (${revCode}: ${revCnt} kuş) daha çok — öncelik onda`
              : wrongYellow
                ? `Sarı tabanı (${yellowBases.join('/')}) dışında`
                : wrongRed
                  ? `Kırmızı tabanı (${redBases.join('/')}) dışında`
                  : `Hariç tutulan renk (${excludedHits.join(', ')}) içeriyor`
        })
      }
    }

    // Seçili kümesler içinde diğer ırklarla (Mısri / tanımsız ırk) ortak kullanılanlar
    for (const [code, u] of sUsageMap.entries()) {
      if (seenCodes.has(code)) continue
      const parts = code.split('-').map(s => s.trim()).filter(Boolean)
      const pk = [...parts].sort().join('::')
      if (!sOtherPairs.has(pk)) continue
      const myCnt = u.yellowCount + u.redCount
      if (myCnt === 0) continue
      seenCodes.add(code)
      changeTargets.push({
        code,
        yellowCount: u.yellowCount,
        redCount: u.redCount,
        coops: [...u.coops],
        priority: 2,
        group: u.yellowCount >= u.redCount ? 'yellow' : 'red',
        reason: 'Seçili kümeslerde diğer ırkla ortak kullanılıyor'
      })
    }

    // "Farklı kümeste aynı renk serbest" kapalıysa, 2+ seçili kümeste ortak kullanılan klipsleri listele
    // (Anne-baba-yavru-kardeş-eş bağı bulunanlar tek aile sayılır ve çakışma olarak gösterilmez)
    if (!allowDiffCoopSameColor) {
      const matePairSet = new Set()
      for (const p of (db.pairings || [])) {
        if (p.maleId && p.femaleId) {
          matePairSet.add([p.maleId, p.femaleId].sort().join('::'))
        }
      }
      const sameFamily = (a, b) => {
        if (!a || !b || a.id === b.id) return true
        if (a.sireId === b.id || a.damId === b.id || a.fosterParentId === b.id) return true
        if (b.sireId === a.id || b.damId === a.id || b.fosterParentId === a.id) return true
        if (a.sireId && b.sireId && a.sireId === b.sireId) return true
        if (a.damId && b.damId && a.damId === b.damId) return true
        if (matePairSet.has([a.id, b.id].sort().join('::'))) return true
        return false
      }

      for (const [code, u] of sUsageMap.entries()) {
        if (seenCodes.has(code)) continue
        if (u.byCoop.size <= 1) continue
        // Kuşları aile bileşenlerine ayır (BFS)
        const list = u.birds.filter(x => x.grp === 'yellow' || x.grp === 'red')
        const visited = new Set()
        let componentCount = 0
        for (let i = 0; i < list.length; i++) {
          if (visited.has(i)) continue
          componentCount++
          const queue = [i]
          visited.add(i)
          while (queue.length > 0) {
            const cur = queue.shift()
            for (let j = 0; j < list.length; j++) {
              if (!visited.has(j) && sameFamily(list[cur].bird, list[j].bird)) {
                visited.add(j)
                queue.push(j)
              }
            }
          }
        }
        if (componentCount <= 1) continue

        const coopEntries = [...u.byCoop.entries()]
          .map(([cId, cnts]) => ({ cId, name: coopNameById.get(cId) || cId, total: cnts.yellow + cnts.red, y: cnts.yellow, r: cnts.red }))
          .filter(x => x.total > 0)
          .sort((a, b) => b.total - a.total)
        if (coopEntries.length <= 1) continue
        const keep = coopEntries[0]
        for (const extra of coopEntries.slice(1)) {
          changeTargets.push({
            code,
            coopKey: extra.cId,
            yellowCount: extra.y,
            redCount: extra.r,
            coops: [extra.name],
            priority: 2,
            group: (u.yellowCount >= u.redCount) ? 'yellow' : 'red',
            reason: `Farklı kümeslerde ortak (${keep.name} ve ${extra.name} — ${keep.name} tutulur)`
          })
        }
      }
    }

    const isFreeInSelected = (c) => !sUsageMap.has(c.core) && !sOtherPairs.has(c.pairKey)
    const readyPool = combinations.filter(c => c.inSettings && isFreeInSelected(c))
    const printPool = combinations.filter(c => !c.inSettings && isFreeInSelected(c))
    const usedPairKeys = new Set()

    const pickTarget = (group) => {
      const order = group === 'yellow' ? yellowBases : redBases
      for (const base of order) {
        const fromReady = readyPool.find(c => c.group === group && c.base === base && !usedPairKeys.has(c.pairKey))
        if (fromReady) {
          usedPairKeys.add(fromReady.pairKey)
          return { combo: fromReady, source: 'ready' }
        }
      }
      const fallbackReady = readyPool.find(c => c.group === group && !usedPairKeys.has(c.pairKey))
      if (fallbackReady) {
        usedPairKeys.add(fallbackReady.pairKey)
        return { combo: fallbackReady, source: 'ready' }
      }
      for (const base of order) {
        const fromPrint = printPool.find(c => c.group === group && c.base === base && !usedPairKeys.has(c.pairKey))
        if (fromPrint) {
          usedPairKeys.add(fromPrint.pairKey)
          return { combo: fromPrint, source: 'print' }
        }
      }
      const fallbackPrint = printPool.find(c => c.group === group && !usedPairKeys.has(c.pairKey))
      if (fallbackPrint) {
        usedPairKeys.add(fallbackPrint.pairKey)
        return { combo: fallbackPrint, source: 'print' }
      }
      return null
    }

    changeTargets.sort((a, b) =>
      a.priority - b.priority ||
      (b.yellowCount + b.redCount) - (a.yellowCount + a.redCount)
    )

    const steps = changeTargets.map(t => {
      const match = pickTarget(t.group)
      return {
        fromCode: t.code,
        coopKey: t.coopKey || '',
        toCode: match ? match.combo.core : null,
        source: match ? match.source : 'none',
        group: t.group,
        birdCount: t.yellowCount + t.redCount,
        coops: t.coops,
        reason: t.reason,
        optional: t.priority === 2
      }
    })

    const leftoverSpares = readyPool.filter(c => !usedPairKeys.has(c.pairKey))
    return {
      steps,
      leftoverSpares,
      readyUsedCount: steps.filter(s => s.source === 'ready').length,
      printNeededCount: steps.filter(s => s.source === 'print').length
    }
  }, [db.birds, coops, simplifyCoopSet, coopNameById, yellowBases, redBases, excludedSet, combinations, allowDiffCoopSameColor, crossPairSet])

  // 4-Filament baskı planlayıcı: seçili 4 renkten basılabilecek elimizde olmayanlar (kuşta yok ve listede de yok)
  const printerCombos = useMemo(() => {
    if (selectedFilaments.length < 2) return []
    const filSet = new Set(selectedFilaments)
    return combinations
      .filter(c =>
        c.totalCount === 0 &&
        !c.inSettings &&
        filSet.has(c.base) &&
        filSet.has(c.top)
      )
      .sort((a, b) => Number(a.otherBreedConflict) - Number(b.otherBreedConflict))
  }, [combinations, selectedFilaments])

  const recommendBestFour = () => {
    const missing = combinations.filter(c => c.totalCount === 0 && !c.inSettings && !c.otherBreedConflict)
    const usedColors = [...new Set(missing.flatMap(c => [c.base, c.top]))]
    let best = []
    let bestCount = -1
    for (let i = 0; i < usedColors.length; i++) {
      for (let j = i + 1; j < usedColors.length; j++) {
        for (let k = j + 1; k < usedColors.length; k++) {
          for (let l = k + 1; l < usedColors.length; l++) {
            const s = new Set([usedColors[i], usedColors[j], usedColors[k], usedColors[l]])
            const cnt = missing.filter(c => s.has(c.base) && s.has(c.top)).length
            if (cnt > bestCount) {
              bestCount = cnt
              best = [usedColors[i], usedColors[j], usedColors[k], usedColors[l]]
            }
          }
        }
      }
    }
    if (best.length) {
      setSelectedFilaments(best)
      onNotify?.(`En verimli 4 filament seçildi: ${best.join(' + ')} (${bestCount} yeni kombinasyon)`)
    }
  }

  const toggleFilament = (color) => {
    setSelectedFilaments(prev => {
      if (prev.includes(color)) return prev.filter(x => x !== color)
      if (prev.length >= 4) {
        onNotify?.('Yazıcıda aynı anda en fazla 4 filament seçilebilir.')
        return prev
      }
      return [...prev, color]
    })
  }

  const toggleBaseColor = (targetGroup, color) => {
    if (targetGroup === 'yellow') {
      const exists = yellowBases.includes(color)
      const nextY = exists ? yellowBases.filter(c => c !== color) : [...yellowBases, color]
      const nextR = redBases.filter(c => c !== color)
      updateBases(nextY, nextR)
    } else {
      const exists = redBases.includes(color)
      const nextR = exists ? redBases.filter(c => c !== color) : [...redBases, color]
      const nextY = yellowBases.filter(c => c !== color)
      updateBases(nextY, nextR)
    }
  }

  const counts = useMemo(() => {
    let owned = 0
    let missing = 0
    let conflict = 0
    for (const c of combinations) {
      if (c.totalCount > 0 || c.inSettings) owned += 1
      else missing += 1
      if (c.isConflict) conflict += 1
    }
    return { total: combinations.length, owned, missing, conflict }
  }, [combinations])

  const filtered = useMemo(() => {
    const q = trSearch(search)
    return combinations.filter(c => {
      if (groupFilter !== 'all' && c.group !== groupFilter) return false
      if (statusFilter === 'owned' && c.totalCount === 0 && !c.inSettings) return false
      if (statusFilter === 'missing' && (c.totalCount > 0 || c.inSettings)) return false
      if (statusFilter === 'conflict' && !c.isConflict) return false
      if (baseFilter && c.base !== baseFilter && c.top !== baseFilter) return false
      if (q && !trSearch(c.core).includes(q)) return false
      return true
    })
  }, [combinations, groupFilter, statusFilter, baseFilter, search])

  const allActiveBases = useMemo(() => {
    if (groupFilter === 'yellow') return activeYellowBases
    if (groupFilter === 'red') return activeRedBases
    return [...activeYellowBases, ...activeRedBases]
  }, [groupFilter, activeYellowBases, activeRedBases])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Özet Sayaçlar */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
        <button
          type="button"
          className={`btn small ${statusFilter === 'all' ? 'primary' : ''}`}
          onClick={() => { setStatusFilter('all'); persistFilters({ statusFilter: 'all' }) }}
          style={{ justifyContent: 'space-between', padding: '8px 10px' }}
        >
          <span>{dispTr('Toplam')}</span>
          <b>{counts.total}</b>
        </button>
        <button
          type="button"
          className={`btn small ${statusFilter === 'owned' ? 'primary' : ''}`}
          onClick={() => { setStatusFilter('owned'); persistFilters({ statusFilter: 'owned' }) }}
          style={{ justifyContent: 'space-between', padding: '8px 10px' }}
        >
          <span>{dispTr('Elimde Olan')}</span>
          <b>{counts.owned}</b>
        </button>
        <button
          type="button"
          className={`btn small ${statusFilter === 'missing' ? 'primary' : ''}`}
          onClick={() => { setStatusFilter('missing'); persistFilters({ statusFilter: 'missing' }) }}
          style={{ justifyContent: 'space-between', padding: '8px 10px' }}
        >
          <span>{dispTr('Basılacak')}</span>
          <b>{counts.missing}</b>
        </button>
        <button
          type="button"
          className={`btn small ${statusFilter === 'conflict' ? 'primary' : ''}`}
          onClick={() => { setStatusFilter('conflict'); persistFilters({ statusFilter: 'conflict' }) }}
          style={{ justifyContent: 'space-between', padding: '8px 10px', borderColor: urgentConflicts.length > 0 ? '#f59e0b' : undefined }}
        >
          <span>{dispTr('Çakışan / Yanlış')}</span>
          <b>{urgentConflicts.length}</b>
        </button>
      </div>

      {/* Sadeleştirme Planı Butonu ve Paneli */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <button
          type="button"
          className={`btn small ${showSimplifyPlan ? 'primary' : ''}`}
          onClick={() => setShowSimplifyPlan(v => !v)}
          style={{ fontWeight: 700 }}
        >
          {dispTr(showSimplifyPlan
            ? `🪄 Sadeleştirme Planını Gizle (${simplifyPlan.steps.length})`
            : `🪄 Sadeleştir (${simplifyPlan.steps.length} Değişim · ${simplifyPlan.readyUsedCount} Hazır)`)}
        </button>
        <span className="muted" style={{ fontSize: 11.5 }}>
          {dispTr('"+ Ekle" ile listeye aldığınız boş klipsler otomatik eşleştirilir.')}
        </span>
      </div>

      {showSimplifyPlan && (
        <div style={{
          padding: 12,
          borderRadius: 8,
          background: 'rgba(56, 189, 248, 0.08)',
          border: '1px solid rgba(56, 189, 248, 0.35)',
          display: 'flex',
          flexDirection: 'column',
          gap: 10
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <strong style={{ fontSize: 13 }}>
              {dispTr(`🪄 Sadeleştirme Değişim Planı (${simplifyPlan.steps.length} Adım)`)}
            </strong>
            <span className="muted" style={{ fontSize: 11.5 }}>
              {dispTr(`Hazır Listeden: ${simplifyPlan.readyUsedCount} · Basılacak: ${simplifyPlan.printNeededCount}`)}
            </span>
          </div>

          {/* Kıyaslanacak Kümes Seçimi */}
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, paddingBottom: 6, borderBottom: '1px solid var(--line)' }}>
            <span className="muted" style={{ fontSize: 11.5, fontWeight: 600 }}>
              {dispTr('Kıyaslanacak Kümesler:')}
            </span>
            {coops.map(c => {
              const checked = simplifyCoopSet.has(c.id)
              return (
                <label
                  key={c.id}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    fontSize: 11.5,
                    padding: '3px 8px',
                    borderRadius: 6,
                    cursor: 'pointer',
                    background: checked ? 'rgba(56, 189, 248, 0.16)' : 'var(--panel-2)',
                    border: `1px solid ${checked ? 'rgba(56, 189, 248, 0.5)' : 'var(--line)'}`,
                    fontWeight: checked ? 600 : 400
                  }}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleSimplifyCoop(c.id)}
                  />
                  <span>{dispTr(c.name)}</span>
                </label>
              )
            })}
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 11.5,
                padding: '3px 8px',
                borderRadius: 6,
                cursor: 'pointer',
                marginLeft: 'auto',
                background: allowDiffCoopSameColor ? 'var(--panel-2)' : 'rgba(245, 158, 11, 0.16)',
                border: `1px solid ${allowDiffCoopSameColor ? 'var(--line)' : 'rgba(245, 158, 11, 0.5)'}`,
                fontWeight: 600
              }}
              title={dispTr('Kapatırsanız birden fazla seçili kümeste ortak kullanılan klipsler de değişim listesine eklenir')}
            >
              <input
                type="checkbox"
                checked={allowDiffCoopSameColor}
                onChange={e => toggleAllowDiffCoop(e.target.checked)}
              />
              <span>{dispTr('Farklı kümeste aynı renk serbest')}</span>
            </label>
          </div>

          {(() => {
            const requiredSteps = simplifyPlan.steps.filter(s => !s.optional)
            const optionalSteps = simplifyPlan.steps.filter(s => s.optional)
            const renderStepRow = (step, isOpt = false) => (
              <div
                key={`${step.fromCode}-${step.coopKey || 'all'}`}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                  padding: '7px 9px',
                  borderRadius: 6,
                  background: 'var(--panel-2)',
                  border: `1px ${isOpt ? 'dashed rgba(56, 189, 248, 0.4)' : 'solid rgba(245, 158, 11, 0.45)'}`
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Ring text={`${step.fromCode} KLİPS`} style={{ fontSize: 10.5, padding: '2px 7px' }} />
                    <span style={{ fontWeight: 700, color: 'var(--muted)' }}>→</span>
                    {step.toCode ? (
                      <Ring text={`${step.toCode} KLİPS`} style={{ fontSize: 10.5, padding: '2px 7px' }} />
                    ) : (
                      <span className="muted" style={{ fontSize: 11 }}>{dispTr('Uygun boş renk yok')}</span>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11 }}>
                    <span className="muted">
                      {dispTr(`${step.birdCount} kuş · ${step.coops.join(', ')}`)}
                    </span>
                    <span style={{
                      fontWeight: 700,
                      color: step.source === 'ready' ? '#10b981' : '#38bdf8'
                    }}>
                      {dispTr(step.source === 'ready' ? '✅ Hazır' : '🖨️ Basılacak')}
                    </span>
                  </div>
                </div>
                <div style={{ fontSize: 11, color: isOpt ? '#7dd3fc' : '#fbbf24' }}>
                  {dispTr(`Neden: ${step.reason}`)}
                </div>
              </div>
            )
            return (
              <>
                {requiredSteps.length === 0 ? (
                  <div className="muted" style={{ fontSize: 12 }}>
                    {dispTr('✅ Zorunlu değiştirilmesi gereken çakışan veya taban dışı klips kalmadı.')}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {requiredSteps.map(step => renderStepRow(step, false))}
                  </div>
                )}

                {optionalSteps.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 8, borderTop: '1px solid var(--line)' }}>
                    <strong style={{ fontSize: 12, color: '#38bdf8' }}>
                      {dispTr(`💡 Bunlar da Değişirse İyi Olur (${optionalSteps.length})`)}
                    </strong>
                    {optionalSteps.map(step => renderStepRow(step, true))}
                  </div>
                )}
              </>
            )
          })()}

          {simplifyPlan.leftoverSpares.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 6, borderTop: '1px solid var(--line)' }}>
              <span className="muted" style={{ fontSize: 11.5, fontWeight: 600 }}>
                {dispTr(`Elde Kalan Hazır Yedekler (${simplifyPlan.leftoverSpares.length}):`)}
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {simplifyPlan.leftoverSpares.map(sp => (
                  <Ring key={sp.id} text={sp.fullCode} style={{ fontSize: 10.5, padding: '2px 7px' }} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Acil Değişecekler Uyarısı */}
      {urgentConflicts.length > 0 && (
        <div style={{
          padding: 10,
          borderRadius: 8,
          background: 'rgba(245, 158, 11, 0.1)',
          border: '1px solid rgba(245, 158, 11, 0.4)',
          fontSize: 12
        }}>
          <div style={{ fontWeight: 700, color: '#fbbf24', marginBottom: 6 }}>
            {dispTr(`⚠️ Acil Değiştirilmesi Gereken Mevcut Klipsler (${urgentConflicts.length})`)}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 6 }}>
            {urgentConflicts.slice(0, 12).map(item => (
              <div
                key={item.code}
                title={dispTr(`${item.reason} · ${item.coops.join(', ')}`)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '5px 8px',
                  borderRadius: 6,
                  background: 'var(--panel-2)',
                  border: '1px solid var(--line)',
                  minWidth: 0
                }}
              >
                <Ring text={`${item.code} KLİPS`} style={{ fontSize: 10.5, padding: '2px 7px', flexShrink: 0 }} />
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                  <span className="muted" style={{ fontSize: 11, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', textAlign: 'right' }}>
                    {dispTr(item.reason)}
                  </span>
                  {item.yellowCount > 0 && item.redCount > 0 && (
                    <label
                      title={dispTr('Çapraz eşleme olarak işaretle ve uyarıyı kaldır')}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 10.5, color: '#cbd5e1', cursor: 'pointer', flexShrink: 0, whiteSpace: 'nowrap' }}
                    >
                      <input
                        type="checkbox"
                        checked={crossPairSet.has(item.code)}
                        onChange={() => toggleCrossPairCode(item.code)}
                        style={{ margin: 0, cursor: 'pointer' }}
                      />
                      {dispTr('Çapraz Eşleme')}
                    </label>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Taban Renkleri Ayarı */}
      <div style={{ background: 'var(--panel-2)', border: '1px solid var(--line)', borderRadius: 8, padding: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ fontSize: 12, lineHeight: 1.5 }}>
            <div><b>{dispTr('Sarı Tabanları:')}</b> {dispTr(activeYellowBases.join(', ') || '—')}</div>
            <div><b>{dispTr('Kırmızı Tabanları:')}</b> {dispTr(activeRedBases.join(', ') || '—')}</div>
            {excludedColors.length > 0 && (
              <div style={{ color: '#f87171' }}>
                <b>{dispTr('Hariç Tutulanlar:')}</b> {dispTr(excludedColors.join(', '))}
              </div>
            )}
            {crossPairCodes.length > 0 && (
              <div style={{ color: '#38bdf8', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                <b>{dispTr('Çapraz Eşleme (Uyarı Kaldırıldı):')}</b>
                {crossPairCodes.map(code => (
                  <button
                    key={`cp-${code}`}
                    type="button"
                    className="btn small"
                    onClick={() => toggleCrossPairCode(code)}
                    title={dispTr('Tıklayarak çapraz eşleme iznini kaldır')}
                    style={{ fontSize: 10.5, padding: '1px 6px', height: 20 }}
                  >
                    {dispTr(`${code} ✕`)}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="btn small"
              onClick={() => setShowBaseEditor(prev => !prev)}
            >
              {dispTr(showBaseEditor ? 'Renk Ayarını Gizle' : 'Taban & Hariç Renkler')}
            </button>
            {showBaseEditor && (
              <button
                type="button"
                className="btn small"
                onClick={() => { updateBases(DEFAULT_YELLOW_BASES, DEFAULT_RED_BASES); clearExcludedColors() }}
              >
                {dispTr('Varsayılana Dön')}
              </button>
            )}
          </div>
        </div>

        {showBaseEditor && (
          <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div>
              <div style={{ fontSize: 11.5, fontWeight: 700, marginBottom: 4, color: '#f87171' }}>
                {dispTr('Hariç Bırakılacak Renkler (tıklanan renk hiçbir kombinasyona dahil edilmez):')}
              </div>
              <div style={COLOR_GRID_STYLE}>
                {palette.map(c => {
                  const excluded = excludedSet.has(c)
                  return (
                    <button
                      key={`ex-${c}`}
                      type="button"
                      className="btn small"
                      onClick={() => toggleExcludedColor(c)}
                      title={dispTr(c)}
                      style={{
                        ...COLOR_BTN_STYLE,
                        borderColor: excluded ? '#ef4444' : undefined,
                        background: excluded ? 'rgba(239, 68, 68, 0.2)' : undefined,
                        color: excluded ? '#fca5a5' : undefined,
                        textDecoration: excluded ? 'line-through' : undefined
                      }}
                    >
                      {dispTr(c)}
                    </button>
                  )
                })}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 11.5, fontWeight: 700, marginBottom: 4 }}>{dispTr('Sarı Grubu Tabanları (tıklayıp ekle/çıkar):')}</div>
              <div style={COLOR_GRID_STYLE}>
                {palette.map(c => {
                  const active = yellowBases.includes(c)
                  return (
                    <button
                      key={`y-${c}`}
                      type="button"
                      className={`btn small ${active ? 'primary' : ''}`}
                      onClick={() => toggleBaseColor('yellow', c)}
                      title={dispTr(c)}
                      style={COLOR_BTN_STYLE}
                    >
                      {dispTr(c)}
                    </button>
                  )
                })}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 11.5, fontWeight: 700, marginBottom: 4 }}>{dispTr('Kırmızı Grubu Tabanları (tıklayıp ekle/çıkar):')}</div>
              <div style={COLOR_GRID_STYLE}>
                {palette.map(c => {
                  const active = redBases.includes(c)
                  return (
                    <button
                      key={`r-${c}`}
                      type="button"
                      className={`btn small ${active ? 'primary' : ''}`}
                      onClick={() => toggleBaseColor('red', c)}
                      title={dispTr(c)}
                      style={COLOR_BTN_STYLE}
                    >
                      {dispTr(c)}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 3D Yazıcı 4-Filament Planlayıcı */}
      <div style={{ background: 'var(--panel-2)', border: '1px solid var(--line)', borderRadius: 8, padding: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
          <div style={{ fontWeight: 700, fontSize: 12.5 }}>
            {dispTr(`🖨️ 3D Yazıcı 4-Filament Planlayıcı (${selectedFilaments.length}/4 seçili)`)}
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="btn small primary" onClick={recommendBestFour}>
              {dispTr('✨ En Verimli 4’lüyü Öner')}
            </button>
            {selectedFilaments.length > 0 && (
              <button type="button" className="btn small" onClick={() => setSelectedFilaments([])}>
                {dispTr('Temizle')}
              </button>
            )}
          </div>
        </div>
        <div style={COLOR_GRID_STYLE}>
          {activePalette.map(c => {
            const on = selectedFilaments.includes(c)
            return (
              <button
                key={`fil-${c}`}
                type="button"
                className={`btn small ${on ? 'primary' : ''}`}
                onClick={() => toggleFilament(c)}
                title={dispTr(c)}
                style={COLOR_BTN_STYLE}
              >
                {dispTr(c)}
              </button>
            )
          })}
        </div>
        {selectedFilaments.length >= 2 && (
          <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--line)', fontSize: 12 }}>
            <div style={{ fontWeight: 600, marginBottom: 6 }}>
              {dispTr(`Seçili filamentlerle basabileceğin elinde olmayanlar (${printerCombos.length}):`)}
            </div>
            {printerCombos.length > 0 ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))', gap: 6 }}>
                {printerCombos.map(c => (
                  <Ring
                    key={c.id}
                    text={c.fullCode}
                    style={{ fontSize: 11, padding: '3px 8px', width: '100%', justifyContent: 'center', textAlign: 'center' }}
                  />
                ))}
              </div>
            ) : (
              <span className="muted">{dispTr('Bu filamentlerden elinde olmayan yeni kombinasyon kalmadı.')}</span>
            )}
          </div>
        )}
      </div>

      {/* Filtre Barı */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: 4 }}>
          {[
            ['all', 'Tümü'],
            ['yellow', 'Sarılar'],
            ['red', 'Kırmızılar']
          ].map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              className={`btn small ${groupFilter === k ? 'primary' : ''}`}
              onClick={() => { setGroupFilter(k); setBaseFilter(''); persistFilters({ groupFilter: k, baseFilter: '' }) }}
            >
              {dispTr(lbl)}
            </button>
          ))}
        </div>

        <select
          value={baseFilter}
          onChange={e => { setBaseFilter(e.target.value); persistFilters({ baseFilter: e.target.value }) }}
          style={{ width: 'auto', minWidth: 140, margin: 0, height: 32, padding: '0 8px', fontSize: 12 }}
        >
          <option value="">{dispTr('Tüm Tabanlar')}</option>
          {allActiveBases.map(b => (
            <option key={b} value={b}>{dispTr(b)}</option>
          ))}
        </select>

        <input
          value={search}
          onChange={e => { setSearch(e.target.value); persistFilters({ search: e.target.value }) }}
          placeholder={dispTr('Kombinasyon ara (örn: MOR, TURUNCU)...')}
          style={{ flex: 1, minWidth: 160, margin: 0, height: 32, fontSize: 12 }}
        />

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={noReverse}
            onChange={e => { setNoReverse(e.target.checked); persistFilters({ noReverse: e.target.checked }) }}
          />
          <span>{dispTr('Tersi Olmasın')}</span>
        </label>

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={includeTahta}
            onChange={e => { setIncludeTahta(e.target.checked); persistFilters({ includeTahta: e.target.checked }) }}
          />
          <span>{dispTr('Tahta Kümes Dahil')}</span>
        </label>
      </div>

      {/* Kombinasyon Listesi */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
        gap: 8,
        alignItems: 'stretch',
        maxHeight: 420,
        overflowY: 'auto',
        paddingRight: 4
      }}>
        {filtered.map(c => (
          <div
            key={c.id}
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 6,
              padding: '8px 10px',
              borderRadius: 8,
              background: 'var(--panel-2)',
              border: `1px solid ${c.isConflict ? '#f59e0b' : c.totalCount === 0 ? 'rgba(56, 189, 248, 0.35)' : 'var(--line)'}`,
              minWidth: 0
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, minWidth: 0 }}>
              <Ring text={c.fullCode} style={{ fontSize: 11, padding: '2px 8px', minWidth: 0, maxWidth: '100%' }} />
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                <span style={{ fontSize: 10.5, fontWeight: 700, color: c.group === 'yellow' ? '#facc15' : '#f87171' }}>
                  {dispTr(c.group === 'yellow' ? 'SARI' : 'KIRMIZI')}
                </span>
                {c.inSettings ? (
                  <span className="muted" style={{ fontSize: 11, fontWeight: 600, minWidth: 52, textAlign: 'right' }}>{dispTr('Listede')}</span>
                ) : (
                  <button
                    type="button"
                    className="btn small"
                    onClick={() => onAddDualCode?.(c.fullCode)}
                    style={{ fontSize: 11, padding: '2px 8px', whiteSpace: 'nowrap', minWidth: 52 }}
                  >
                    {dispTr('+ Ekle')}
                  </button>
                )}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div
                className="muted"
                title={c.totalCount === 0
                  ? dispTr(`${c.hasReverseUsed ? 'Elimde yok (tersi kullanımda) · ' : 'Elimde yok · '}${c.otherBreedConflict ? 'Diğer ırkta var · ' : ''}Basılabilir`)
                  : dispTr(`${c.totalCount} kuşta var${c.coops.length ? ' · ' + c.coops.join(', ') : ''}${c.otherBreedConflict ? ' · Diğer ırkta da var' : ''}${c.isCrossAllowed ? ' · Çapraz eşleme izinli' : ''}`)}
                style={{ fontSize: 11, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}
              >
                {c.totalCount === 0
                  ? dispTr(`${c.hasReverseUsed ? 'Elimde yok (tersi kullanımda) · ' : 'Elimde yok · '}${c.otherBreedConflict ? 'Diğer ırkta var · ' : ''}Basılabilir`)
                  : dispTr(`${c.totalCount} kuşta var${c.coops.length ? ' · ' + c.coops.join(', ') : ''}${c.otherBreedConflict ? ' · Diğer ırkta da var' : ''}${c.isCrossAllowed ? ' · Çapraz eşleme' : ''}`)}
              </div>
              {(c.otherCount > 0 || c.isCrossAllowed) && (
                <label
                  title={dispTr('Çapraz eşleme: İki grupta da kullanım uyarısını kaldır')}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 10.5, color: c.isCrossAllowed ? '#38bdf8' : '#fbbf24', cursor: 'pointer', flexShrink: 0, whiteSpace: 'nowrap' }}
                >
                  <input
                    type="checkbox"
                    checked={c.isCrossAllowed}
                    onChange={() => toggleCrossPairCode(c.core)}
                    style={{ margin: 0, cursor: 'pointer' }}
                  />
                  {dispTr('Çapraz Eşleme')}
                </label>
              )}
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="muted" style={{ fontSize: 12, padding: 12 }}>
            {dispTr('Seçili filtreye uygun kombinasyon bulunamadı.')}
          </div>
        )}
      </div>
    </div>
  )
}
