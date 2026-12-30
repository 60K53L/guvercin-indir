import { useEffect, useMemo, useRef, useState } from 'react'
import { dispTr, foldTr, isGone, ringChip, ringOf, trUpper, uid } from '../lib.js'
import { nextCoopColor, normNestNo, resolveBirdCoopId } from '../coops.js'
import RoofPlan3D from './RoofPlan3D.jsx'
import BreedIcon, { getBreedVisualInfo } from './BreedIcon.jsx'
import { PIGEON_BODY_D } from './pigeonVectorPath.js'

const BREED_IMG_CACHE = new Map()

function getCachedBreedImage(file, onLoad) {
  if (!file) return null
  const hit = BREED_IMG_CACHE.get(file)
  if (hit) {
    if (hit.status === 'ready') return hit.img
    if (hit.status === 'loading' && onLoad) hit.listeners.add(onLoad)
    return null
  }
  const baseUrl = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL)
    ? import.meta.env.BASE_URL
    : '/'
  const cleanBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
  const img = new Image()
  const entry = { status: 'loading', img, listeners: new Set(onLoad ? [onLoad] : []) }
  BREED_IMG_CACHE.set(file, entry)
  img.onload = () => {
    entry.status = 'ready'
    for (const cb of entry.listeners) cb()
    entry.listeners.clear()
  }
  img.onerror = () => {
    entry.status = 'error'
    entry.listeners.clear()
  }
  img.src = `${cleanBase}breeds/${file}`
  return null
}

const DEFAULT_3D_ROOMS = [
  { id: 'room_tahta', name: 'TAHTA KÜMES', color: '#c99763' },
  { id: 'room_ucan_saya', name: 'UÇAN SAYA', color: '#34d399' },
  { id: 'room_cifthane', name: 'ÇİFTHANE', color: '#f59e0b' },
  { id: 'room_damizlik', name: 'DAMIZLIK', color: '#a78bfa' }
]

/**
 * Kümes 3D Yerleşim ve Yuvalık Planlayıcı.
 *
 * Tüm ölçüler santimetre (cm) cinsindendir. Harici 3D motor bağımlılığı olmadan
 * HTML5 Canvas üzerinde üçgen/yüzey projeksiyonu, ışık gölgeleme, yarı saydam
 * duvar modu ve gerçek malzeme et kalınlığıyla yuvalık/çifthane bloklarını çizer.
 */

const DEFAULT_LAYOUT = {
  room: {
    width: 200,
    depth: 200,
    height: 200,
    wallThickness: 8
  },
  door: {
    wall: 'front',
    align: 'right',
    offset: 10,
    width: 80,
    height: 185
  },
  blocks: [
    {
      id: 'blk_sol_1',
      name: 'SOL DUVAR YUVALIK',
      wall: 'left',
      offsetAlongWall: 15,
      elevation: 0,
      cols: 3,
      rows: 7,
      cellW: 27,
      cellH: 27,
      cellD: 27,
      thickness: 2,
      materialColor: '#c99763'
    }
  ]
}

const MATERIAL_PALETTE = [
  { id: 'wood', name: 'HAM MDF / AHŞAP', hex: '#c99763' },
  { id: 'white', name: 'BEYAZ SUNTALAM', hex: '#e2e8f0' },
  { id: 'walnut', name: 'CEVİZ', hex: '#8b5e3c' },
  { id: 'anthracite', name: 'ANTRASİT', hex: '#475569' }
]

const WALL_LABELS = {
  left: 'SOL DUVAR',
  back: 'ARKA DUVAR',
  right: 'SAĞ DUVAR',
  front: 'ÖN DUVAR'
}

function cloneDefaultLayout() {
  return JSON.parse(JSON.stringify(DEFAULT_LAYOUT))
}

function numVal(v, fallback, min = 0, max = 2000) {
  const n = Number(v)
  if (!Number.isFinite(n)) return fallback
  return Math.max(min, Math.min(max, n))
}

/**
 * Yazarken metni kısıtlamadan (ör. 200'ü silip 225 yazarken 22'de 30'a atlamadan)
 * düzenlemeye izin veren, sadece odaktan çıkınca min/max sınırına oturtan sayı kutusu.
 */
function NumInput({ value, onChange, min = 0, max = 2000, step = 1 }) {
  const [text, setText] = useState(() => String(value ?? ''))

  useEffect(() => {
    setText(String(value ?? ''))
  }, [value])

  const handleChange = (e) => {
    const raw = e.target.value
    setText(raw)
    if (raw === '' || raw === '-') return
    const n = Number(raw)
    if (Number.isFinite(n) && n >= min && n <= max) {
      onChange(n)
    }
  }

  const commit = () => {
    const n = Number(text)
    if (text.trim() === '' || !Number.isFinite(n)) {
      setText(String(value ?? min))
      return
    }
    const clamped = Math.max(min, Math.min(max, n))
    setText(String(clamped))
    onChange(clamped)
  }

  return (
    <input
      type="number"
      step={step}
      min={min}
      max={max}
      value={text}
      onChange={handleChange}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
      }}
    />
  )
}

/** Bir bloğun gerçek dış ölçülerini (et kalınlığı dahil) ve malzeme özetini hesaplar. */
function computeBlockMetrics(block, room) {
  const cols = Math.max(1, Math.round(numVal(block.cols, 3, 1, 20)))
  const rows = Math.max(1, Math.round(numVal(block.rows, 7, 1, 20)))
  const cellW = numVal(block.cellW, 27, 10, 200)
  const cellH = numVal(block.cellH, 27, 10, 200)
  const cellD = numVal(block.cellD, 27, 10, 200)
  const t = numVal(block.thickness, 2, 0.5, 10)
  const elevation = numVal(block.elevation, 0, 0, 300)
  const offsetAlong = numVal(block.offsetAlongWall, 0, 0, 2000)

  const totalW = +(cols * cellW + (cols + 1) * t).toFixed(1)
  const totalH = +(rows * cellH + (rows + 1) * t).toFixed(1)
  const totalD = +(cellD + t).toFixed(1)

  const wallLen = (block.wall === 'back' || block.wall === 'front') ? room.width : room.depth
  const topZ = +(elevation + totalH).toFixed(1)
  const endAlong = +(offsetAlong + totalW).toFixed(1)

  const overflowH = +(topZ - room.height).toFixed(1)
  const overflowW = +(endAlong - wallLen).toFixed(1)
  const overflowD = +(totalD - ((block.wall === 'back' || block.wall === 'front') ? room.depth : room.width)).toFixed(1)

  // Kesim listesi (cm)
  const verticalBoardLen = +(totalH - 2 * t).toFixed(1)
  const horizontalBoardLen = totalW
  const verticalCount = cols + 1
  const horizontalCount = rows + 1
  const areaM2 = +(
    (verticalCount * verticalBoardLen * cellD +
      horizontalCount * horizontalBoardLen * cellD +
      totalW * totalH) /
    10000
  ).toFixed(2)

  return {
    cols,
    rows,
    cellW,
    cellH,
    cellD,
    t,
    elevation,
    offsetAlong,
    totalW,
    totalH,
    totalD,
    topZ,
    endAlong,
    wallLen,
    overflowH,
    overflowW,
    overflowD,
    hasOverflow: overflowH > 0.01 || overflowW > 0.01 || overflowD > 0.01,
    totalCells: cols * rows,
    verticalCount,
    verticalBoardLen,
    horizontalCount,
    horizontalBoardLen,
    areaM2
  }
}

function hexToRgb(hex) {
  const clean = String(hex || '#94a3b8').replace('#', '')
  const n = parseInt(clean.length === 3
    ? clean.split('').map(c => c + c).join('')
    : clean, 16)
  return {
    r: (n >> 16) & 255,
    g: (n >> 8) & 255,
    b: n & 255
  }
}

function shadeRgb(rgb, factor, alpha = 1) {
  const r = Math.max(0, Math.min(255, Math.round(rgb.r * factor)))
  const g = Math.max(0, Math.min(255, Math.round(rgb.g * factor)))
  const b = Math.max(0, Math.min(255, Math.round(rgb.b * factor)))
  return `rgba(${r},${g},${b},${alpha})`
}

/**
 * 3D eksen hizalı kutuyu (x0..x1, y0..y1, z0..z1) 6 yüzeye ayırır.
 * Koordinatlar: X=sağ, Y=öne, Z=yukarı.
 */
function buildBoxFaces(x0, y0, z0, x1, y1, z1, hex, alpha = 1, stroke = 'rgba(15,23,42,0.35)') {
  const rgb = hexToRgb(hex)
  const v = [
    [x0, y0, z0], // 0
    [x1, y0, z0], // 1
    [x1, y1, z0], // 2
    [x0, y1, z0], // 3
    [x0, y0, z1], // 4
    [x1, y0, z1], // 5
    [x1, y1, z1], // 6
    [x0, y1, z1]  // 7
  ]
  return [
    { pts: [v[4], v[5], v[6], v[7]], n: [0, 0, 1], rgb, alpha, stroke },   // Üst (+Z)
    { pts: [v[3], v[2], v[1], v[0]], n: [0, 0, -1], rgb, alpha, stroke },  // Alt (-Z)
    { pts: [v[3], v[7], v[6], v[2]], n: [0, 1, 0], rgb, alpha, stroke },   // Ön (+Y)
    { pts: [v[0], v[1], v[5], v[4]], n: [0, -1, 0], rgb, alpha, stroke },  // Arka (-Y)
    { pts: [v[1], v[2], v[6], v[5]], n: [1, 0, 0], rgb, alpha, stroke },   // Sağ (+X)
    { pts: [v[0], v[4], v[7], v[3]], n: [-1, 0, 0], rgb, alpha, stroke }   // Sol (-X)
  ]
}

/**
 * Blok yerel koordinatlarını (u: duvar boyunca, d: duvar derinliği, z: yükseklik)
 * dünya koordinatlarına (X, Y, Z) çevirip eksen hizalı kutu oluşturur.
 */
function makeWallLocalBox(wall, room, u0, u1, d0, d1, z0, z1, hex, alpha = 1, stroke) {
  if (wall === 'left') {
    // Sol duvar X=0; u arka(0)->ön(D) ekseninde ilerler, d içeri(+X) uzanır
    return buildBoxFaces(d0, u0, z0, d1, u1, z1, hex, alpha, stroke)
  }
  if (wall === 'right') {
    // Sağ duvar X=W; u arka(0)->ön(D) ekseninde ilerler, d içeri(-X) uzanır
    return buildBoxFaces(room.width - d1, u0, z0, room.width - d0, u1, z1, hex, alpha, stroke)
  }
  if (wall === 'front') {
    // Ön duvar Y=D; u sol(0)->sağ(W) ekseninde ilerler, d içeri(-Y) uzanır
    return buildBoxFaces(u0, room.depth - d1, z0, u1, room.depth - d0, z1, hex, alpha, stroke)
  }
  // Arka duvar Y=0; u sol(0)->sağ(W) ekseninde ilerler, d içeri(+Y) uzanır
  return buildBoxFaces(u0, d0, z0, u1, d1, z1, hex, alpha, stroke)
}

function wallLocalPoint(wall, room, u, d, z) {
  if (wall === 'left') return [d, u, z]
  if (wall === 'right') return [room.width - d, u, z]
  if (wall === 'front') return [u, room.depth - d, z]
  return [u, d, z]
}

export default function Coop3DPlanner({
  db,
  coops = [],
  onSaveSettings,
  onNotify
}) {
  const rooms3d = useMemo(() => {
    const saved = db?.settings?.coop3dRooms
    return Array.isArray(saved) && saved.length ? saved : DEFAULT_3D_ROOMS
  }, [db?.settings?.coop3dRooms])

  const [activeRoomId, setActiveRoomId] = useState('__roof__')
  const isRoofView = activeRoomId === '__roof__'
  const targetCoop = rooms3d.find(r => r.id === activeRoomId) || rooms3d[0]
  const coopKey = targetCoop?.id || 'room_tahta'
  const savedLayoutsMap = db?.settings?.coop3dLayouts || {}
  const legacyFirstSaved = coopKey === 'room_tahta' && !savedLayoutsMap.room_tahta
    ? (Object.values(savedLayoutsMap)[0] || null)
    : null
  const savedLayout = savedLayoutsMap[coopKey] || legacyFirstSaved || null

  const [layout, setLayout] = useState(() => savedLayout || cloneDefaultLayout())
  const [selectedBlockId, setSelectedBlockId] = useState(() => (savedLayout?.blocks?.[0]?.id || DEFAULT_LAYOUT.blocks[0].id))
  const [transparentWalls, setTransparentWalls] = useState(true)
  const [showNumbers, setShowNumbers] = useState(true)
  const [showGrid, setShowGrid] = useState(true)
  const [invertMouse, setInvertMouse] = useState(false)
  const [bindBirds, setBindBirds] = useState(false)
  const [selectedNestNo, setSelectedNestNo] = useState('')
  const [cam, setCam] = useState({ yaw: -0.62, pitch: 0.42, zoom: 1.0, inside: false })
  const [saving, setSaving] = useState(false)
  const [addingCoop, setAddingCoop] = useState(false)
  const [newCoopName, setNewCoopName] = useState('')
  const [breedImgTick, setBreedImgTick] = useState(0)

  const canvasRef = useRef(null)
  const dragRef = useRef(null)
  const pinchRef = useRef(null)
  const blockHitsRef = useRef([])
  const doorHitRef = useRef(null)
  const wallSnapSamplesRef = useRef([])

  useEffect(() => {
    const map = db?.settings?.coop3dLayouts || {}
    const legacy = coopKey === 'room_tahta' && !map.room_tahta ? (Object.values(map)[0] || null) : null
    const next = map[coopKey] || legacy
    if (next && next.room && Array.isArray(next.blocks)) {
      setLayout(next)
      setSelectedBlockId(next.blocks[0]?.id || '')
    } else {
      const def = cloneDefaultLayout()
      setLayout(def)
      setSelectedBlockId(def.blocks[0].id)
    }
  }, [coopKey])

  const room = layout.room
  const door = layout.door
  const blocks = layout.blocks || []
  const selectedBlock = blocks.find(b => b.id === selectedBlockId) || blocks[0] || null

  const blockMetricsMap = useMemo(() => {
    const m = {}
    for (const b of blocks) {
      m[b.id] = computeBlockMetrics(b, room)
    }
    return m
  }, [blocks, room])

  // "Kuşları Bağla" açıkken aktif 3D odayla eşleşen gerçek kümesin yuva kuşlarını haritala
  const nestBirdsMap = useMemo(() => {
    if (!bindBirds) return {}
    const realCoop = coops.find(c => foldTr(c.name) === foldTr(targetCoop?.name || ''))
    if (!realCoop) return {}
    const map = {}
    for (const b of db?.birds || []) {
      if (isGone(b)) continue
      if (resolveBirdCoopId(b, coops) !== realCoop.id) continue
      const keys = [normNestNo(b.nestNo), normNestNo(b.nestNo2), normNestNo(b.cifthaneNo)].filter(Boolean)
      for (const k of new Set(keys)) {
        if (!map[k]) map[k] = []
        map[k].push(b)
      }
    }
    return map
  }, [bindBirds, coops, db?.birds, targetCoop?.name])

  // Kapının ön duvardaki X aralığı
  const doorRange = useMemo(() => {
    const dw = Math.min(room.width - 4, numVal(door.width, 80, 30, room.width))
    const dh = Math.min(room.height, numVal(door.height, 185, 50, room.height))
    const off = numVal(door.offset, 10, 0, room.width - dw)
    const x0 = door.align === 'left' ? off : Math.max(0, room.width - dw - off)
    const x1 = Math.min(room.width, x0 + dw)
    return { x0, x1, dw, dh }
  }, [door, room])

  // 3D Sahne Çizimi
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    const rect = canvas.getBoundingClientRect()
    const w = Math.max(300, Math.round(rect.width))
    const h = Math.max(280, Math.round(rect.height))
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)

    const cx = room.width / 2
    const cy = room.depth / 2
    const cz = room.height / 2

    const cosY = Math.cos(cam.yaw)
    const sinY = Math.sin(cam.yaw)
    const cosP = Math.cos(-cam.pitch)
    const sinP = Math.sin(-cam.pitch)

    const maxDim = Math.max(room.width, room.depth, room.height, 120)
    const camDist = cam.inside ? maxDim * 0.42 : maxDim * 2.7
    const fov = Math.min(w, h) * 1.18 * cam.zoom

    const project = (pt) => {
      const dx = pt[0] - cx
      const dy = pt[1] - cy
      const dz = pt[2] - cz

      // Yatay döndürme (yaw, Z ekseni etrafında)
      const x1 = dx * cosY - dy * sinY
      const y1 = dx * sinY + dy * cosY
      const z1 = dz

      // Dikey eğim (pitch)
      const y2 = y1 * cosP - z1 * sinP
      const z2 = y1 * sinP + z1 * cosP

      const depth = camDist - y2
      if (depth <= 2) return null
      const scale = fov / depth
      return {
        x: w * 0.5 + x1 * scale,
        y: h * 0.52 - z2 * scale,
        depth,
        camVec: [-x1, camDist - y2, -z2]
      }
    }

    const rotateNormal = (n) => {
      const x1 = n[0] * cosY - n[1] * sinY
      const y1 = n[0] * sinY + n[1] * cosY
      const z1 = n[2]
      const y2 = y1 * cosP - z1 * sinP
      const z2 = y1 * sinP + z1 * cosP
      return [x1, y2, z2]
    }

    const faces = []
    const wt = numVal(room.wallThickness, 8, 2, 30)
    const W = room.width
    const D = room.depth
    const H = room.height

    // 1. Zemin (layer 0: her zaman en altta)
    const floorFaces = buildBoxFaces(-wt, -wt, -4, W + wt, D + wt, 0, '#334155', 1, 'rgba(15,23,42,0.45)')
      .map(f => ({ ...f, layer: 0 }))
    faces.push(...floorFaces)

    // Kamera yönüne göre her duvarın arkada mı (opak, layer 1) önde mi (şeffaf cam) olduğunu belirle
    const isWallBehind = (inwardNormal) => rotateNormal(inwardNormal)[1] > 0.05
    const addShellBox = (x0, y0, z0, x1, y1, z1, hex, behind) => {
      const alpha = behind ? 1 : (transparentWalls ? 0.15 : 1)
      const stroke = behind ? 'rgba(15,23,42,0.3)' : 'rgba(148,163,184,0.32)'
      const layer = behind ? 1 : 2
      faces.push(...buildBoxFaces(x0, y0, z0, x1, y1, z1, hex, alpha, stroke).map(f => ({ ...f, layer })))
    }

    // 2. Arka duvar (Y: -wt..0)
    addShellBox(-wt, -wt, 0, W + wt, 0, H, '#64748b', isWallBehind([0, 1, 0]))

    // 3. Sol duvar (X: -wt..0)
    addShellBox(-wt, 0, 0, 0, D, H, '#7c8ba1', isWallBehind([1, 0, 0]))

    // 4. Sağ duvar (X: W..W+wt)
    addShellBox(W, 0, 0, W + wt, D, H, '#7c8ba1', isWallBehind([-1, 0, 0]))

    // 5. Ön duvar (Y: D..D+wt) - Kapı boşluğu kesilmiş!
    const frontBehind = isWallBehind([0, -1, 0])
    if (doorRange.x0 > 0) addShellBox(-wt, D, 0, doorRange.x0, D + wt, H, '#64748b', frontBehind)
    if (doorRange.x1 < W) addShellBox(doorRange.x1, D, 0, W + wt, D + wt, H, '#64748b', frontBehind)
    if (doorRange.dh < H) addShellBox(doorRange.x0, D, doorRange.dh, doorRange.x1, D + wt, H, '#64748b', frontBehind)

    // Kapı kasası (yalnızca çerçeve)
    faces.push(...buildBoxFaces(doorRange.x0 - 2, D - 1, 0, doorRange.x0 + 2, D + wt + 1, doorRange.dh, '#38bdf8', 1).map(f => ({ ...f, layer: 2 })))
    faces.push(...buildBoxFaces(doorRange.x1 - 2, D - 1, 0, doorRange.x1 + 2, D + wt + 1, doorRange.dh, '#38bdf8', 1).map(f => ({ ...f, layer: 2 })))
    faces.push(...buildBoxFaces(doorRange.x0 - 2, D - 1, doorRange.dh - 2, doorRange.x1 + 2, D + wt + 1, doorRange.dh + 2, '#38bdf8', 1).map(f => ({ ...f, layer: 2 })))

    // 6. Yuvalık Blokları (gerçek et kalınlığı ile dikmeler, raflar ve arka panel)
    const labelsToDraw = []
    let globalNestNum = 1
    for (const blk of blocks) {
      const m = blockMetricsMap[blk.id] || computeBlockMetrics(blk, room)
      const isSel = blk.id === selectedBlock?.id
      const baseColor = blk.materialColor || '#c99763'
      const warnColor = '#ef4444'
      const uStart = m.offsetAlong
      const zStart = m.elevation

      // Arka panel (hücre bazında bölünmüş — Painter Z-sıralaması hatasız olsun)
      for (let c = 0; c < m.cols; c++) {
        const u0 = uStart + c * (m.cellW + m.t)
        const u1 = u0 + m.cellW + m.t + (c === m.cols - 1 ? m.t : 0)
        for (let r = 0; r < m.rows; r++) {
          const z0 = zStart + r * (m.cellH + m.t)
          const z1 = z0 + m.cellH + m.t + (r === m.rows - 1 ? m.t : 0)
          const over = z1 > H || u1 > m.wallLen
          faces.push(
            ...makeWallLocalBox(
              blk.wall,
              room,
              u0,
              u1,
              0,
              m.t,
              z0,
              z1,
              over ? warnColor : baseColor,
              0.98,
              isSel ? 'rgba(56,189,248,0.55)' : 'rgba(15,23,42,0.35)'
            )
          )
        }
      }

      // Yatay raflar (rows + 1 kat, sütun bazında bölünmüş)
      for (let r = 0; r <= m.rows; r++) {
        const z0 = zStart + r * (m.cellH + m.t)
        const z1 = z0 + m.t
        for (let c = 0; c < m.cols; c++) {
          const u0 = uStart + c * (m.cellW + m.t)
          const u1 = u0 + m.cellW + m.t + (c === m.cols - 1 ? m.t : 0)
          const over = z1 > H || u1 > m.wallLen
          faces.push(
            ...makeWallLocalBox(
              blk.wall,
              room,
              u0,
              u1,
              m.t,
              m.totalD,
              z0,
              z1,
              over ? warnColor : baseColor,
              0.99,
              isSel ? 'rgba(56,189,248,0.55)' : 'rgba(15,23,42,0.35)'
            )
          )
        }
      }

      // Dikey bölmeler (cols + 1 adet)
      for (let c = 0; c <= m.cols; c++) {
        const u0 = uStart + c * (m.cellW + m.t)
        const u1 = u0 + m.t
        for (let r = 0; r < m.rows; r++) {
          const z0 = zStart + m.t + r * (m.cellH + m.t)
          const z1 = z0 + m.cellH
          const over = z1 > H || u1 > m.wallLen
          faces.push(
            ...makeWallLocalBox(
              blk.wall,
              room,
              u0,
              u1,
              m.t,
              m.totalD,
              z0,
              z1,
              over ? warnColor : baseColor,
              0.98,
              isSel ? 'rgba(56,189,248,0.55)' : 'rgba(15,23,42,0.4)'
            )
          )
        }
      }

      // Göz numaraları (bloğun karşısından bakınca sol üstten aşağıya: 01..07, sonra 2. sütun 08..14..., sonraki blok devam eder)
      if (showNumbers) {
        for (let colIdx = 0; colIdx < m.cols; colIdx++) {
          const c = (blk.wall === 'left' || blk.wall === 'front') ? (m.cols - 1 - colIdx) : colIdx
          for (let r = m.rows - 1; r >= 0; r--) {
            const cu = uStart + m.t + c * (m.cellW + m.t) + m.cellW * 0.5
            const czCell = zStart + m.t + r * (m.cellH + m.t) + m.cellH * 0.5
            const worldPt = wallLocalPoint(blk.wall, room, cu, m.totalD + 0.5, czCell)
            labelsToDraw.push({
              pt: worldPt,
              text: String(globalNestNum).padStart(2, '0'),
              over: czCell + m.cellH * 0.5 > H
            })
            globalNestNum++
          }
        }
      }
    }

    // Işık vektörü (kamera uzayında üst-ön-sol)
    const lx = -0.35
    const ly = 0.6
    const lz = 0.72
    const lLen = Math.hypot(lx, ly, lz)
    const light = [lx / lLen, ly / lLen, lz / lLen]

    const renderOpaque = []
    const renderTransparent = []
    for (const f of faces) {
      const rn = rotateNormal(f.n)
      const projected = f.pts.map(project)
      if (projected.some(p => !p)) continue

      // Gerçek perspektif backface culling: yüzey merkezinden kameraya giden vektör ile normalin nokta çarpımı
      const vx = (projected[0].camVec[0] + projected[1].camVec[0] + projected[2].camVec[0] + projected[3].camVec[0]) * 0.25
      const vy = (projected[0].camVec[1] + projected[1].camVec[1] + projected[2].camVec[1] + projected[3].camVec[1]) * 0.25
      const vz = (projected[0].camVec[2] + projected[1].camVec[2] + projected[2].camVec[2] + projected[3].camVec[2]) * 0.25
      const dotView = rn[0] * vx + rn[1] * vy + rn[2] * vz
      if (f.alpha >= 0.95 && dotView <= 0) continue

      const avgDepth = (projected[0].depth + projected[1].depth + projected[2].depth + projected[3].depth) / 4
      const ndotl = Math.max(0, rn[0] * light[0] + rn[1] * light[1] + rn[2] * light[2])
      const shade = 0.52 + 0.48 * ndotl

      const entry = {
        projected,
        avgDepth,
        layer: f.layer ?? 2,
        fill: shadeRgb(f.rgb, shade, f.alpha),
        stroke: f.stroke
      }
      if (f.alpha < 0.95) renderTransparent.push(entry)
      else renderOpaque.push(entry)
    }

    // Katman sırası: 0=Zemin, 1=Arka duvarlar, 2=Yuvalıklar & kapı kasası (uzaktan yakına), en son şeffaf ön duvarlar
    renderOpaque.sort((a, b) => {
      if (a.layer !== b.layer) return a.layer - b.layer
      return b.avgDepth - a.avgDepth
    })
    renderTransparent.sort((a, b) => b.avgDepth - a.avgDepth)

    for (const item of [...renderOpaque, ...renderTransparent]) {
      ctx.beginPath()
      ctx.moveTo(item.projected[0].x, item.projected[0].y)
      ctx.lineTo(item.projected[1].x, item.projected[1].y)
      ctx.lineTo(item.projected[2].x, item.projected[2].y)
      ctx.lineTo(item.projected[3].x, item.projected[3].y)
      ctx.closePath()
      ctx.fillStyle = item.fill
      ctx.fill()
      if (item.stroke) {
        ctx.strokeStyle = item.stroke
        ctx.lineWidth = 1
        ctx.stroke()
      }
    }

    // Zemin ızgarası (20 cm adımlı)
    if (showGrid) {
      ctx.strokeStyle = 'rgba(148,163,184,0.18)'
      ctx.lineWidth = 1
      for (let x = 20; x < W; x += 20) {
        const a = project([x, 0, 0.3])
        const b = project([x, D, 0.3])
        if (a && b) {
          ctx.beginPath()
          ctx.moveTo(a.x, a.y)
          ctx.lineTo(b.x, b.y)
          ctx.stroke()
        }
      }
      for (let y = 20; y < D; y += 20) {
        const a = project([0, y, 0.3])
        const b = project([W, y, 0.3])
        if (a && b) {
          ctx.beginPath()
          ctx.moveTo(a.x, a.y)
          ctx.lineTo(b.x, b.y)
          ctx.stroke()
        }
      }
    }

    // Yuvalık göz numaraları (kuş bağlıysa yuvaya ortalanmış şekilde klips rengini göster)
    if (showNumbers || bindBirds) {
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      for (const lbl of labelsToDraw) {
        const p = project(lbl.pt)
        if (!p) continue
        const occupants = bindBirds ? (nestBirdsMap[lbl.text] || []) : []
        const hasBirds = occupants.length > 0
        if (bindBirds && hasBirds) {
          const chips = []
          const seen = new Set()
          for (const b of occupants) {
            const raw = String(b.rightCode || b.leftCode || b.code || ringOf(b) || '')
            const chip = ringChip(raw)
            const key = chip ? chip.kelime : trUpper(raw.replace(/\bKLİPS\b/gi, '').trim())
            if (key && !seen.has(key)) {
              seen.add(key)
              const hexList = String(chip?.dolgu || '').match(/#[0-9a-fA-F]{3,8}/g) || []
              chips.push({
                label: key,
                colors: hexList.length ? hexList : ['#10b981'],
                fg: chip?.yazi || '#ffffff'
              })
            }
          }
          const main = chips[0] || { label: `${occupants.length} KUŞ`, colors: ['#10b981'], fg: '#ffffff' }
          const hasChick = occupants.some(b => b.status === 'yavru')
          const klipsText = chips.length > 1
            ? `${main.label}+${chips.length - 1}${hasChick ? '🐣' : ''}`
            : `${main.label}${hasChick ? '🐣' : ''}`
          const sortedOccupants = [...occupants].sort((a, b) => {
            const aChick = a.status === 'yavru' ? 1 : 0
            const bChick = b.status === 'yavru' ? 1 : 0
            if (aChick !== bChick) return aChick - bChick
            const aSex = a.sex === 'ERKEK' ? 0 : (a.sex === 'DİŞİ' ? 1 : 2)
            const bSex = b.sex === 'ERKEK' ? 0 : (b.sex === 'DİŞİ' ? 1 : 2)
            return aSex - bSex
          })
          const breedItems = sortedOccupants
            .map(b => {
              const info = getBreedVisualInfo(b.cinsi || b.breed)
              if (!info) return null
              return { info, size: b.status === 'yavru' ? 10 : 13 }
            })
            .filter(Boolean)
          const iconGap = 2
          const hasIcons = breedItems.length > 0
          const iconsRowW = hasIcons
            ? breedItems.reduce((sum, item) => sum + item.size, 0) + iconGap * (breedItems.length - 1)
            : 0
          const pillPadX = 4
          const pillW = hasIcons ? (iconsRowW + pillPadX * 2) : 0
          const pillH = 15
          ctx.font = 'bold 9.5px "Segoe UI", sans-serif'
          const textW = Math.ceil(ctx.measureText(klipsText).width)
          const tw = Math.max(36, textW + 12, hasIcons ? pillW + 6 : 0)
          const boxH = hasIcons ? (showNumbers ? 40 : 32) : (showNumbers ? 24 : 16)
          const leftX = p.x - tw / 2
          const topY = p.y - boxH / 2
          const bgColors = main.colors
          if (bgColors.length > 1) {
            const sliceW = tw / bgColors.length
            bgColors.forEach((col, idx) => {
              ctx.fillStyle = col
              ctx.fillRect(leftX + idx * sliceW, topY, sliceW + 0.5, boxH)
            })
          } else {
            ctx.fillStyle = bgColors[0]
            ctx.fillRect(leftX, topY, tw, boxH)
          }
          ctx.strokeStyle = lbl.over ? '#ef4444' : 'rgba(15,23,42,0.7)'
          ctx.lineWidth = 1
          ctx.strokeRect(leftX, topY, tw, boxH)

          const avgLuma = bgColors.reduce((sum, hex) => {
            const c = hexToRgb(hex)
            return sum + (0.299 * c.r + 0.587 * c.g + 0.114 * c.b)
          }, 0) / bgColors.length
          const textFg = bgColors.length > 1 ? (avgLuma < 145 ? '#ffffff' : '#12151b') : main.fg
          ctx.fillStyle = textFg
          if (bgColors.length > 1) {
            ctx.strokeStyle = textFg === '#ffffff' ? 'rgba(0,0,0,0.65)' : 'rgba(255,255,255,0.75)'
            ctx.lineWidth = 2.2
          }

          if (showNumbers) {
            ctx.font = 'bold 8.5px "Segoe UI", sans-serif'
            if (bgColors.length > 1) ctx.strokeText(lbl.text, p.x, topY + 6.5)
            ctx.fillText(lbl.text, p.x, topY + 6.5)
            ctx.font = 'bold 9.5px "Segoe UI", sans-serif'
          }
          const klipsRowY = hasIcons
            ? (showNumbers ? (topY + 16.5) : (topY + 8.5))
            : (showNumbers ? (topY + 17) : p.y)
          if (bgColors.length > 1) ctx.strokeText(klipsText, p.x, klipsRowY)
          ctx.fillText(klipsText, p.x, klipsRowY)

          if (hasIcons) {
            const iconsRowY = showNumbers ? (topY + 30) : (topY + 21.5)
            const pillX = p.x - pillW / 2
            const pillY = iconsRowY - pillH / 2
            ctx.save()
            ctx.fillStyle = 'rgba(30, 41, 59, 0.88)'
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)'
            ctx.lineWidth = 0.8
            if (typeof ctx.roundRect === 'function') {
              ctx.beginPath()
              ctx.roundRect(pillX, pillY, pillW, pillH, 4)
              ctx.fill()
              ctx.stroke()
            } else {
              ctx.fillRect(pillX, pillY, pillW, pillH)
              ctx.strokeRect(pillX, pillY, pillW, pillH)
            }
            ctx.restore()

            let curX = p.x - iconsRowW / 2
            for (const item of breedItems) {
              const { info, size } = item
              const iconY = iconsRowY - size / 2
              const cachedImg = info.file
                ? getCachedBreedImage(info.file, () => setBreedImgTick(t => t + 1))
                : null
              ctx.save()
              ctx.shadowColor = 'rgba(255,255,255,0.85)'
              ctx.shadowBlur = 2
              if (cachedImg && cachedImg.complete && cachedImg.naturalWidth > 0) {
                const natRatio = cachedImg.naturalWidth / cachedImg.naturalHeight
                const drawW = natRatio >= 1 ? size : size * natRatio
                const drawH = natRatio >= 1 ? size / natRatio : size
                ctx.drawImage(
                  cachedImg,
                  curX + (size - drawW) / 2,
                  iconY + (size - drawH) / 2,
                  drawW,
                  drawH
                )
              } else if (!info.file && typeof Path2D !== 'undefined') {
                ctx.translate(curX, iconY)
                ctx.scale(size / 100, size / 100)
                ctx.fillStyle = info.color || '#38bdf8'
                ctx.fill(new Path2D(PIGEON_BODY_D))
              }
              ctx.restore()
              curX += size + iconGap
            }
          }
        } else if (showNumbers) {
          ctx.font = 'bold 10px "Segoe UI", sans-serif'
          ctx.fillStyle = lbl.over ? 'rgba(239,68,68,0.92)' : 'rgba(15,23,42,0.75)'
          ctx.fillRect(p.x - 10, p.y - 7, 20, 14)
          ctx.fillStyle = '#f8fafc'
          ctx.fillText(lbl.text, p.x, p.y)
        }
      }
    }

    // 3D sahne üzerinde blok tutup sürüklemek için 2D ekran kutuları & duvar eksen vektörleri
    const nextHits = []
    for (const blk of blocks) {
      const m = blockMetricsMap[blk.id] || computeBlockMetrics(blk, room)
      const u0 = m.offsetAlong
      const u1 = u0 + m.totalW
      const z0 = m.elevation
      const z1 = z0 + m.totalH
      const corners = [
        wallLocalPoint(blk.wall, room, u0, 0, z0),
        wallLocalPoint(blk.wall, room, u1, 0, z0),
        wallLocalPoint(blk.wall, room, u0, m.totalD, z0),
        wallLocalPoint(blk.wall, room, u1, m.totalD, z0),
        wallLocalPoint(blk.wall, room, u0, 0, z1),
        wallLocalPoint(blk.wall, room, u1, 0, z1),
        wallLocalPoint(blk.wall, room, u0, m.totalD, z1),
        wallLocalPoint(blk.wall, room, u1, m.totalD, z1)
      ].map(project).filter(Boolean)

      if (corners.length >= 2) {
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, depthSum = 0
        for (const p of corners) {
          if (p.x < minX) minX = p.x
          if (p.x > maxX) maxX = p.x
          if (p.y < minY) minY = p.y
          if (p.y > maxY) maxY = p.y
          depthSum += p.depth
        }
        const pA = project(wallLocalPoint(blk.wall, room, u0, m.totalD * 0.5, z0 + m.totalH * 0.5))
        const pB = project(wallLocalPoint(blk.wall, room, u0 + 10, m.totalD * 0.5, z0 + m.totalH * 0.5))
        const ux = pA && pB ? (pB.x - pA.x) / 10 : 1
        const uy = pA && pB ? (pB.y - pA.y) / 10 : 0
        nextHits.push({
          id: blk.id,
          wall: blk.wall,
          totalW: m.totalW,
          locked: !!blk.locked,
          minX,
          maxX,
          minY,
          maxY,
          avgDepth: depthSum / corners.length,
          offset: m.offsetAlong,
          maxOffset: Math.max(0, +(m.wallLen - m.totalW).toFixed(1)),
          ux,
          uy
        })
      }
    }
    nextHits.sort((a, b) => a.avgDepth - b.avgDepth)
    blockHitsRef.current = nextHits

    // 4 duvar boyunca sürüklerken duvarlar arası geçiş (wall snap) için 2D örnek noktaları
    const snapSamples = []
    for (const wKey of ['left', 'back', 'right', 'front']) {
      const wLen = (wKey === 'back' || wKey === 'front') ? W : D
      const pA = project(wallLocalPoint(wKey, room, 0, 14, H * 0.45))
      const pB = project(wallLocalPoint(wKey, room, 10, 14, H * 0.45))
      const wUx = pA && pB ? (pB.x - pA.x) / 10 : 1
      const wUy = pA && pB ? (pB.y - pA.y) / 10 : 0
      for (let u = 0; u <= wLen; u += 15) {
        const sp = project(wallLocalPoint(wKey, room, u, 14, H * 0.45))
        if (sp) snapSamples.push({ wall: wKey, u, x: sp.x, y: sp.y, ux: wUx, uy: wUy, wallLen: wLen })
      }
    }
    wallSnapSamplesRef.current = snapSamples

    // Kapı çerçevesi için 2D ekran kutusu & X ekseni sürükleme vektörü
    const doorCorners = [
      [doorRange.x0 - 2, D, 0],
      [doorRange.x1 + 2, D, 0],
      [doorRange.x0 - 2, D + wt, 0],
      [doorRange.x1 + 2, D + wt, 0],
      [doorRange.x0 - 2, D, doorRange.dh],
      [doorRange.x1 + 2, D, doorRange.dh],
      [doorRange.x0 - 2, D + wt, doorRange.dh],
      [doorRange.x1 + 2, D + wt, doorRange.dh]
    ].map(project).filter(Boolean)
    if (doorCorners.length >= 2) {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, depthSum = 0
      for (const p of doorCorners) {
        if (p.x < minX) minX = p.x
        if (p.x > maxX) maxX = p.x
        if (p.y < minY) minY = p.y
        if (p.y > maxY) maxY = p.y
        depthSum += p.depth
      }
      const dA = project([doorRange.x0, D + wt * 0.5, doorRange.dh * 0.5])
      const dB = project([doorRange.x0 + 10, D + wt * 0.5, doorRange.dh * 0.5])
      doorHitRef.current = {
        minX,
        maxX,
        minY,
        maxY,
        avgDepth: depthSum / doorCorners.length,
        x0: doorRange.x0,
        maxX0: Math.max(0, +(W - doorRange.dw).toFixed(1)),
        ux: dA && dB ? (dB.x - dA.x) / 10 : 1,
        uy: dA && dB ? (dB.y - dA.y) / 10 : 0
      }
    } else {
      doorHitRef.current = null
    }
  }, [layout, cam, transparentWalls, showNumbers, showGrid, bindBirds, nestBirdsMap, doorRange, blocks, blockMetricsMap, selectedBlock, room, breedImgTick])

  // Fare / dokunmatik: 2 parmakla yakınlaştır, kilitli değilse kapıyı veya bloğu taşı, boşluktaysa kamerayı döndür
  const onPointerDown = (e) => {
    if (e.touches && e.touches.length === 2) {
      const t1 = e.touches[0]
      const t2 = e.touches[1]
      const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY)
      pinchRef.current = { dist: Math.max(10, dist), startZoom: cam.zoom }
      dragRef.current = null
      return
    }
    const pt = e.touches ? e.touches[0] : e
    if (!pt) return
    const canvas = canvasRef.current
    if (canvas) {
      const rect = canvas.getBoundingClientRect()
      const lx = pt.clientX - rect.left
      const ly = pt.clientY - rect.top
      const hitBlock = blockHitsRef.current.find(
        b => lx >= b.minX && lx <= b.maxX && ly >= b.minY && ly <= b.maxY
      )
      const dh = doorHitRef.current
      const hitDoor = !door.locked && dh && lx >= dh.minX && lx <= dh.maxX && ly >= dh.minY && ly <= dh.maxY
      if (hitDoor && (!hitBlock || dh.avgDepth <= hitBlock.avgDepth)) {
        dragRef.current = {
          type: 'door',
          x: pt.clientX,
          y: pt.clientY,
          startX0: dh.x0,
          maxX0: dh.maxX0,
          ux: dh.ux,
          uy: dh.uy
        }
        return
      }
      if (hitBlock) {
        setSelectedBlockId(hitBlock.id)
        if (!hitBlock.locked) {
          dragRef.current = {
            type: 'block',
            blockId: hitBlock.id,
            wall: hitBlock.wall,
            totalW: hitBlock.totalW,
            x: pt.clientX,
            y: pt.clientY,
            startOffset: hitBlock.offset,
            maxOffset: hitBlock.maxOffset,
            ux: hitBlock.ux,
            uy: hitBlock.uy
          }
          return
        }
      }
    }
    dragRef.current = { type: 'camera', x: pt.clientX, y: pt.clientY, yaw: cam.yaw, pitch: cam.pitch }
  }

  const onPointerMove = (e) => {
    if (e.touches && e.touches.length === 2 && pinchRef.current) {
      const t1 = e.touches[0]
      const t2 = e.touches[1]
      const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY)
      const ratio = dist / pinchRef.current.dist
      const nextZoom = Math.max(0.4, Math.min(6.0, +(pinchRef.current.startZoom * ratio).toFixed(2)))
      setCam(prev => ({ ...prev, zoom: nextZoom }))
      return
    }
    const pt = e.touches ? e.touches[0] : e
    if (!pt) return
    const drag = dragRef.current
    if (!drag) {
      // Hover sırasında blok veya kilitsiz kapı üstünde taşıma imleci göster
      const canvas = canvasRef.current
      if (canvas && !e.touches) {
        const rect = canvas.getBoundingClientRect()
        const lx = pt.clientX - rect.left
        const ly = pt.clientY - rect.top
        const overBlock = blockHitsRef.current.some(
          b => !b.locked && lx >= b.minX && lx <= b.maxX && ly >= b.minY && ly <= b.maxY
        )
        const dh = doorHitRef.current
        const overDoor = !door.locked && dh && lx >= dh.minX && lx <= dh.maxX && ly >= dh.minY && ly <= dh.maxY
        canvas.style.cursor = (overBlock || overDoor) ? 'move' : 'grab'
      }
      return
    }

    const dx = pt.clientX - drag.x
    const dy = pt.clientY - drag.y

    if (drag.type === 'door') {
      const { startX0, maxX0, ux, uy } = drag
      const uLenSq = ux * ux + uy * uy
      const deltaCm = uLenSq > 0.0001 ? (dx * ux + dy * uy) / uLenSq : 0
      const nextX0 = Math.round(Math.max(0, Math.min(maxX0, startX0 + deltaCm)))
      setLayout(prev => {
        const dw = Math.min(prev.room.width - 4, numVal(prev.door.width, 80, 30, prev.room.width))
        const nextOffset = prev.door.align === 'left'
          ? nextX0
          : Math.max(0, Math.round(prev.room.width - dw - nextX0))
        return {
          ...prev,
          door: { ...prev.door, offset: nextOffset }
        }
      })
      return
    }

    if (drag.type === 'block') {
      const { blockId, wall, totalW, startOffset, maxOffset, ux, uy } = drag
      const canvas = canvasRef.current
      if (canvas && wallSnapSamplesRef.current.length > 0) {
        const rect = canvas.getBoundingClientRect()
        const lx = pt.clientX - rect.left
        const ly = pt.clientY - rect.top
        let bestCurDist = Infinity
        let bestOther = null
        let bestOtherDist = Infinity
        for (const s of wallSnapSamplesRef.current) {
          const d = Math.hypot(lx - s.x, ly - s.y)
          if (s.wall === wall) {
            if (d < bestCurDist) bestCurDist = d
          } else if (d < bestOtherDist) {
            bestOtherDist = d
            bestOther = s
          }
        }
        if (bestOther && bestOtherDist < 42 && bestOtherDist + 16 < bestCurDist) {
          const newMax = Math.max(0, Math.round(bestOther.wallLen - totalW))
          const newOffset = Math.round(Math.max(0, Math.min(newMax, bestOther.u - totalW * 0.5)))
          dragRef.current = {
            ...drag,
            wall: bestOther.wall,
            x: pt.clientX,
            y: pt.clientY,
            startOffset: newOffset,
            maxOffset: newMax,
            ux: bestOther.ux,
            uy: bestOther.uy
          }
          setLayout(prev => ({
            ...prev,
            blocks: prev.blocks.map(b => {
              if (b.id !== blockId) return b
              const isAutoName = Object.values(WALL_LABELS).some(lbl => b.name === `${lbl} YUVALIK`)
              return {
                ...b,
                wall: bestOther.wall,
                offsetAlongWall: newOffset,
                name: isAutoName ? `${WALL_LABELS[bestOther.wall]} YUVALIK` : b.name
              }
            })
          }))
          return
        }
      }

      const uLenSq = ux * ux + uy * uy
      const deltaCm = uLenSq > 0.0001 ? (dx * ux + dy * uy) / uLenSq : 0
      const nextOffset = Math.round(Math.max(0, Math.min(maxOffset, startOffset + deltaCm)))
      setLayout(prev => ({
        ...prev,
        blocks: prev.blocks.map(b => (b.id === blockId ? { ...b, offsetAlongWall: nextOffset } : b))
      }))
      return
    }

    const dir = invertMouse ? 1 : -1
    const nextYaw = drag.yaw + dir * dx * 0.006
    const nextPitch = Math.max(-0.2, Math.min(1.55, drag.pitch + (invertMouse ? -dy : dy) * 0.0055))
    setCam(prev => ({
      ...prev,
      yaw: nextYaw,
      pitch: nextPitch
    }))
  }

  const onPointerUp = (e) => {
    if (e?.touches && e.touches.length < 2) {
      pinchRef.current = null
    } else if (!e?.touches) {
      pinchRef.current = null
    }
    dragRef.current = null
  }

  const onWheel = (e) => {
    e.preventDefault()
    const factor = e.deltaY > 0 ? 0.9 : 1.12
    setCam(prev => ({ ...prev, zoom: Math.max(0.4, Math.min(6.0, +(prev.zoom * factor).toFixed(2))) }))
  }

  const stepZoom = (factor) => {
    setCam(prev => ({ ...prev, zoom: Math.max(0.4, Math.min(6.0, +(prev.zoom * factor).toFixed(2))) }))
  }

  const updateRoom = (key, val) => {
    setLayout(prev => ({
      ...prev,
      room: { ...prev.room, [key]: numVal(val, prev.room[key], 30, 1500) }
    }))
  }

  const updateDoor = (key, val) => {
    setLayout(prev => ({
      ...prev,
      door: { ...prev.door, [key]: val }
    }))
  }

  const updateSelectedBlock = (key, val) => {
    if (!selectedBlock) return
    setLayout(prev => ({
      ...prev,
      blocks: prev.blocks.map(b => (b.id === selectedBlock.id ? { ...b, [key]: val } : b))
    }))
  }

  const changeBlockWall = (nextWall) => {
    if (!selectedBlock || selectedBlock.locked) return
    const m = blockMetricsMap[selectedBlock.id]
    const nextWallLen = (nextWall === 'back' || nextWall === 'front') ? room.width : room.depth
    const maxOff = Math.max(0, Math.round(nextWallLen - (m?.totalW || 0)))
    const nextOffset = Math.max(0, Math.min(maxOff, Math.round(selectedBlock.offsetAlongWall || 0)))
    const isAutoName = Object.values(WALL_LABELS).some(lbl => selectedBlock.name === `${lbl} YUVALIK`)
    setLayout(prev => ({
      ...prev,
      blocks: prev.blocks.map(b => (b.id === selectedBlock.id ? {
        ...b,
        wall: nextWall,
        offsetAlongWall: nextOffset,
        name: isAutoName ? `${WALL_LABELS[nextWall]} YUVALIK` : b.name
      } : b))
    }))
  }

  const addBlock = (preferredWall) => {
    const id = 'blk_' + uid()
    const nextWall = preferredWall || (blocks.some(b => b.wall === 'left')
      ? (blocks.some(b => b.wall === 'back') ? 'right' : 'back')
      : 'left')
    const newBlock = {
      id,
      name: `${WALL_LABELS[nextWall]} YUVALIK`,
      wall: nextWall,
      offsetAlongWall: 10,
      elevation: 0,
      cols: 3,
      rows: 5,
      cellW: 30,
      cellH: 30,
      cellD: 30,
      thickness: 2,
      materialColor: '#c99763'
    }
    setLayout(prev => ({ ...prev, blocks: [...prev.blocks, newBlock] }))
    setSelectedBlockId(id)
  }

  const removeSelectedBlock = () => {
    if (!selectedBlock) return
    const next = blocks.filter(b => b.id !== selectedBlock.id)
    setLayout(prev => ({ ...prev, blocks: next }))
    setSelectedBlockId(next[0]?.id || '')
  }

  const saveLayoutToCoop = async () => {
    if (!onSaveSettings || saving) return
    setSaving(true)
    try {
      const prevMap = db?.settings?.coop3dLayouts || {}
      await onSaveSettings({
        ...db.settings,
        coop3dLayouts: {
          ...prevMap,
          [coopKey]: layout
        }
      })
      onNotify?.(`${targetCoop?.name || 'KÜMES'} 3D PLANI KAYDEDİLDİ`)
    } finally {
      setSaving(false)
    }
  }

  const resetExample = () => {
    const def = cloneDefaultLayout()
    setLayout(def)
    setSelectedBlockId(def.blocks[0].id)
    setCam({ yaw: -0.62, pitch: 0.42, zoom: 1.0 })
    onNotify?.('ÖRNEK KÜMES ÖLÇÜLERİ YÜKLENDİ')
  }

  const handleAddCoop = async (e) => {
    e?.preventDefault()
    if (!onSaveSettings || saving) return
    const cleanName = trUpper(String(newCoopName || '').trim()).trim()
    if (!cleanName) {
      onNotify?.('KÜMES ADI BOŞ OLAMAZ', 'err')
      return
    }
    if (rooms3d.some(c => trUpper(c.name) === cleanName)) {
      onNotify?.(`${cleanName} ZATEN MEVCUT`, 'err')
      return
    }
    setSaving(true)
    try {
      const created = {
        id: 'room_' + uid(),
        name: cleanName,
        color: nextCoopColor(rooms3d)
      }
      const nextRooms = [...rooms3d, created]
      await onSaveSettings({ ...db.settings, coop3dRooms: nextRooms })
      setNewCoopName('')
      setAddingCoop(false)
      setActiveRoomId(created.id)
      onNotify?.(`${created.name} 3D LİSTESİNE EKLENDİ`)
    } finally {
      setSaving(false)
    }
  }

  const selMetrics = selectedBlock ? blockMetricsMap[selectedBlock.id] : null
  const anyOverflow = blocks.some(b => blockMetricsMap[b.id]?.hasOverflow)

  return (
    <div className="coop3d-page">
      <div className="coop3d-head">
        <div>
          <h2 className="coop3d-title">{dispTr('Kümes 3D Yerleşim Planı')}</h2>
          <p className="coop3d-sub">
            {dispTr(`${targetCoop?.name || 'ANA KÜMES'} · ÖLÇÜLER CM CİNSİNDEN · SÜRÜKLEYEREK DÖNDÜRÜN`)}
          </p>
        </div>
        <div className="coop3d-head-actions">
          {!isRoofView && (
            <>
              <button type="button" className="btn ghost" onClick={resetExample}>
                {dispTr('Örnek Kümesi Yükle')}
              </button>
              <button type="button" className="btn primary" onClick={saveLayoutToCoop} disabled={saving}>
                {dispTr(saving ? 'Kaydediliyor...' : 'Planı Kaydet')}
              </button>
            </>
          )}
        </div>
      </div>

      <div className="coop3d-coop-bar">
        <button
          type="button"
          className={`coop3d-coop-pill ${isRoofView ? 'on' : ''}`}
          onClick={() => setActiveRoomId('__roof__')}
        >
          <span>🏠</span>
          <span>{dispTr('Çatı Genel Planı')}</span>
          {db?.settings?.coop3dRoofPlan && <span className="coop3d-coop-saved" title={dispTr('Kayıtlı Plan Var')}>✓</span>}
        </button>
        {rooms3d.map(c => {
          const isActive = !isRoofView && c.id === coopKey
          const hasSaved = !!savedLayoutsMap[c.id] || (c.id === 'room_tahta' && !!legacyFirstSaved)
          return (
            <button
              key={c.id}
              type="button"
              className={`coop3d-coop-pill ${isActive ? 'on' : ''}`}
              onClick={() => setActiveRoomId(c.id)}
            >
              <span className="coop3d-coop-dot" style={{ background: c.color || 'var(--accent)' }} />
              <span>{dispTr(c.name)}</span>
              {hasSaved && <span className="coop3d-coop-saved" title={dispTr('Kayıtlı Plan Var')}>✓</span>}
            </button>
          )
        })}
        {!addingCoop ? (
          <button
            type="button"
            className="coop3d-coop-pill add"
            onClick={() => setAddingCoop(true)}
          >
            {dispTr('+ Kümes Ekle')}
          </button>
        ) : (
          <form className="coop3d-coop-add-form" onSubmit={handleAddCoop}>
            <input
              type="text"
              autoFocus
              placeholder={dispTr('Kümes adı')}
              value={newCoopName}
              onChange={e => setNewCoopName(trUpper(e.target.value))}
            />
            <button type="submit" className="btn sm primary" disabled={saving}>
              {dispTr('Ekle')}
            </button>
            <button
              type="button"
              className="btn sm ghost"
              onClick={() => { setAddingCoop(false); setNewCoopName('') }}
            >
              {dispTr('İptal')}
            </button>
          </form>
        )}
      </div>

      {isRoofView ? (
        <RoofPlan3D
          db={db}
          rooms3d={rooms3d}
          savedLayoutsMap={savedLayoutsMap}
          onOpenRoom={(id) => setActiveRoomId(id)}
          onSaveSettings={onSaveSettings}
          onNotify={onNotify}
        />
      ) : (
        <>
          {anyOverflow && (
        <div className="coop3d-alert">
          <strong>{dispTr('ÖLÇÜ TAŞMASI TESPİT EDİLDİ:')}</strong>{' '}
          {blocks.map(b => {
            const m = blockMetricsMap[b.id]
            if (!m?.hasOverflow) return null
            const parts = []
            if (m.overflowH > 0.01) parts.push(`YÜKSEKLİK ${m.topZ} CM > ${room.height} CM (+${m.overflowH} CM)`)
            if (m.overflowW > 0.01) parts.push(`DUVAR BOYU ${m.endAlong} CM > ${m.wallLen} CM (+${m.overflowW} CM)`)
            return <span key={b.id} style={{ marginRight: 10 }}>{dispTr(`${b.name}: ${parts.join(' · ')}`)}</span>
          })}
        </div>
      )}

      <div className="coop3d-grid">
        {/* SOL: 3D KANVAS */}
        <div className="coop3d-stage-card">
          <div className="coop3d-toolbar">
            <div className="coop3d-cam-btns">
              <button type="button" onClick={() => setCam({ yaw: -0.62, pitch: 0.42, zoom: 1.0, inside: false })}>{dispTr('İzometrik')}</button>
              <button type="button" onClick={() => setCam({ yaw: 0, pitch: 0.12, zoom: 1.05, inside: false })}>{dispTr('Ön')}</button>
              <button type="button" onClick={() => setCam({ yaw: -1.55, pitch: 0.16, zoom: 1.05, inside: false })}>{dispTr('Sol')}</button>
              <button type="button" onClick={() => setCam({ yaw: 0, pitch: 1.52, zoom: 0.95, inside: false })}>{dispTr('Üst')}</button>
              <button
                type="button"
                className={cam.inside ? 'on' : ''}
                onClick={() => setCam(cam.inside
                  ? { yaw: -0.62, pitch: 0.42, zoom: 1.0, inside: false }
                  : { yaw: -0.45, pitch: 0.05, zoom: 1.5, inside: true }
                )}
              >
                {dispTr(cam.inside ? 'Dışarı Çık' : 'İçeri Gir')}
              </button>
              <button type="button" title={dispTr('Uzaklaştır')} onClick={() => stepZoom(0.8)}>−</button>
              <button type="button" title={dispTr('Yakınlaştır')} onClick={() => stepZoom(1.25)}>+</button>
            </div>
            <div className="coop3d-toggles">
              <label>
                <input type="checkbox" checked={transparentWalls} onChange={e => setTransparentWalls(e.target.checked)} />
                <span>{dispTr('Şeffaf Duvar')}</span>
              </label>
              <label>
                <input type="checkbox" checked={showNumbers} onChange={e => setShowNumbers(e.target.checked)} />
                <span>{dispTr('Numaralar')}</span>
              </label>
              <label>
                <input type="checkbox" checked={showGrid} onChange={e => setShowGrid(e.target.checked)} />
                <span>{dispTr('Izgara')}</span>
              </label>
              <label>
                <input type="checkbox" checked={invertMouse} onChange={e => setInvertMouse(e.target.checked)} />
                <span>{dispTr('Ters Fare')}</span>
              </label>
              <label>
                <input type="checkbox" checked={bindBirds} onChange={e => { setBindBirds(e.target.checked); setSelectedNestNo('') }} />
                <span>{dispTr('Kuşları Bağla')}</span>
              </label>
            </div>
          </div>

          <canvas
            ref={canvasRef}
            className="coop3d-canvas"
            onMouseDown={onPointerDown}
            onMouseMove={onPointerMove}
            onMouseUp={onPointerUp}
            onMouseLeave={onPointerUp}
            onTouchStart={onPointerDown}
            onTouchMove={onPointerMove}
            onTouchEnd={onPointerUp}
            onWheel={onWheel}
          />

          <div className="coop3d-stage-foot">
            <span>{dispTr(`KÜMES: ${room.width}×${room.depth}×${room.height} CM`)}</span>
            <span>{dispTr('YUVALIK ÜZERİNDEN TUTUP SÜRÜKLEYEREK TAŞIYIN')}</span>
            <span>{dispTr(`YAKINLAŞTIRMA: %${Math.round(cam.zoom * 100)}`)}</span>
          </div>
        </div>

        {/* SAĞ: PARAMETRE & KESİM LİSTESİ PANELİ */}
        <div className="coop3d-sidebar">
          <div className="coop3d-card">
            <div className="coop3d-card-head">
              <h3>{dispTr('Kümes ve Kapı Ölçüleri (cm)')}</h3>
              <button
                type="button"
                className={`btn sm ${door.locked ? 'primary' : 'ghost'}`}
                onClick={() => updateDoor('locked', !door.locked)}
              >
                {dispTr(door.locked ? '🔒 Kapı Kilitli' : '🔓 Kapıyı Kilitle')}
              </button>
            </div>
            <div className="coop3d-fields-3">
              <label>
                <span>{dispTr('Genişlik')}</span>
                <NumInput min={50} max={1500} value={room.width} onChange={val => updateRoom('width', val)} />
              </label>
              <label>
                <span>{dispTr('Derinlik')}</span>
                <NumInput min={50} max={1500} value={room.depth} onChange={val => updateRoom('depth', val)} />
              </label>
              <label>
                <span>{dispTr('Yükseklik')}</span>
                <NumInput min={50} max={500} value={room.height} onChange={val => updateRoom('height', val)} />
              </label>
            </div>
            <div className="coop3d-fields-3" style={{ marginTop: 8 }}>
              <label>
                <span>{dispTr('Kapı Konumu')}</span>
                <select disabled={!!door.locked} value={door.align} onChange={e => updateDoor('align', e.target.value)}>
                  <option value="right">{dispTr('Ön Sağ')}</option>
                  <option value="left">{dispTr('Ön Sol')}</option>
                </select>
              </label>
              <label>
                <span>{dispTr('Kapı Eni')}</span>
                <NumInput min={40} max={200} value={door.width} onChange={val => { if (!door.locked) updateDoor('width', val) }} />
              </label>
              <label>
                <span>{dispTr('Kapı Boyu')}</span>
                <NumInput min={80} max={260} value={door.height} onChange={val => { if (!door.locked) updateDoor('height', val) }} />
              </label>
            </div>
          </div>

          <div className="coop3d-card">
            <div className="coop3d-card-head">
              <h3>{dispTr('Yuvalık Blokları')}</h3>
              {selectedBlock && (
                <button
                  type="button"
                  className={`btn sm ${selectedBlock.locked ? 'primary' : 'ghost'}`}
                  onClick={() => updateSelectedBlock('locked', !selectedBlock.locked)}
                >
                  {dispTr(selectedBlock.locked ? '🔒 Blok Kilitli' : '🔓 Bloğu Kilitle')}
                </button>
              )}
            </div>

            <div className="coop3d-align-row" style={{ marginTop: 0, marginBottom: 8 }}>
              <button type="button" className="btn sm" onClick={() => addBlock('left')}>{dispTr('+ Sol Duvar')}</button>
              <button type="button" className="btn sm" onClick={() => addBlock('back')}>{dispTr('+ Arka Duvar')}</button>
              <button type="button" className="btn sm" onClick={() => addBlock('right')}>{dispTr('+ Sağ Duvar')}</button>
              <button type="button" className="btn sm" onClick={() => addBlock('front')}>{dispTr('+ Ön Duvar')}</button>
            </div>

            <div className="coop3d-block-pills">
              {blocks.map(b => {
                const m = blockMetricsMap[b.id]
                return (
                  <button
                    key={b.id}
                    type="button"
                    className={`coop3d-block-pill ${b.id === selectedBlock?.id ? 'on' : ''} ${m?.hasOverflow ? 'warn' : ''}`}
                    onClick={() => setSelectedBlockId(b.id)}
                  >
                    {b.locked ? '🔒 ' : ''}{dispTr(b.name)} ({m?.cols}×{m?.rows})
                  </button>
                )
              })}
            </div>

            {selectedBlock && (
              <>
                <div className="coop3d-fields-2" style={{ marginTop: 10 }}>
                  <label>
                    <span>{dispTr('Yaslı Duvar')}</span>
                    <select disabled={!!selectedBlock.locked} value={selectedBlock.wall} onChange={e => changeBlockWall(e.target.value)}>
                      <option value="left">{dispTr('Sol Duvar')}</option>
                      <option value="back">{dispTr('Arka Duvar')}</option>
                      <option value="right">{dispTr('Sağ Duvar')}</option>
                      <option value="front">{dispTr('Ön Duvar')}</option>
                    </select>
                  </label>
                  <label>
                    <span>{dispTr('Et Kalınlığı (cm)')}</span>
                    <NumInput step={0.5} min={0.5} max={10} value={selectedBlock.thickness} onChange={val => { if (!selectedBlock.locked) updateSelectedBlock('thickness', val) }} />
                  </label>
                </div>

                <div className="coop3d-fields-2" style={{ marginTop: 8 }}>
                  <label>
                    <span>{dispTr('Soldan Sağa (Sütun)')}</span>
                    <NumInput min={1} max={20} value={selectedBlock.cols} onChange={val => { if (!selectedBlock.locked) updateSelectedBlock('cols', val) }} />
                  </label>
                  <label>
                    <span>{dispTr('Aşağıdan Yukarı (Kat)')}</span>
                    <NumInput min={1} max={20} value={selectedBlock.rows} onChange={val => { if (!selectedBlock.locked) updateSelectedBlock('rows', val) }} />
                  </label>
                </div>

                <div className="coop3d-fields-3" style={{ marginTop: 8 }}>
                  <label>
                    <span>{dispTr('Göz Eni')}</span>
                    <NumInput min={10} max={150} value={selectedBlock.cellW} onChange={val => { if (!selectedBlock.locked) updateSelectedBlock('cellW', val) }} />
                  </label>
                  <label>
                    <span>{dispTr('Göz Boyu')}</span>
                    <NumInput min={10} max={150} value={selectedBlock.cellH} onChange={val => { if (!selectedBlock.locked) updateSelectedBlock('cellH', val) }} />
                  </label>
                  <label>
                    <span>{dispTr('Derinlik')}</span>
                    <NumInput min={10} max={150} value={selectedBlock.cellD} onChange={val => { if (!selectedBlock.locked) updateSelectedBlock('cellD', val) }} />
                  </label>
                </div>

                <div className="coop3d-fields-2" style={{ marginTop: 8 }}>
                  <label>
                    <span>{dispTr('Köşeden Mesafe (cm)')}</span>
                    <NumInput min={0} max={1000} value={selectedBlock.offsetAlongWall} onChange={val => { if (!selectedBlock.locked) updateSelectedBlock('offsetAlongWall', val) }} />
                  </label>
                  <label>
                    <span>{dispTr('Yerden Yükseklik (cm)')}</span>
                    <NumInput min={0} max={250} value={selectedBlock.elevation} onChange={val => { if (!selectedBlock.locked) updateSelectedBlock('elevation', val) }} />
                  </label>
                </div>

                {selMetrics && !selectedBlock.locked && (
                  <div className="coop3d-align-row">
                    <button
                      type="button"
                      className="btn sm ghost"
                      onClick={() => updateSelectedBlock('offsetAlongWall', 0)}
                    >
                      {dispTr(selectedBlock.wall === 'back' ? 'Sol Köşeye Yasla' : 'Arka Köşeye Yasla')}
                    </button>
                    <button
                      type="button"
                      className="btn sm ghost"
                      onClick={() => updateSelectedBlock('offsetAlongWall', Math.max(0, Math.round((selMetrics.wallLen - selMetrics.totalW) / 2)))}
                    >
                      {dispTr('Duvara Ortala')}
                    </button>
                    <button
                      type="button"
                      className="btn sm ghost"
                      onClick={() => updateSelectedBlock('offsetAlongWall', Math.max(0, Math.round(selMetrics.wallLen - selMetrics.totalW)))}
                    >
                      {dispTr(selectedBlock.wall === 'back' ? 'Sağ Köşeye Yasla' : 'Ön Köşeye Yasla')}
                    </button>
                  </div>
                )}

                <div className="coop3d-palette">
                  {MATERIAL_PALETTE.map(p => (
                    <button
                      key={p.id}
                      type="button"
                      title={dispTr(p.name)}
                      className={`coop3d-swatch ${selectedBlock.materialColor === p.hex ? 'on' : ''}`}
                      style={{ background: p.hex }}
                      onClick={() => updateSelectedBlock('materialColor', p.hex)}
                    />
                  ))}
                  {!selectedBlock.locked && (
                    <button type="button" className="btn danger sm" style={{ marginLeft: 'auto' }} onClick={removeSelectedBlock}>
                      {dispTr('Bloğu Sil')}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>

          {bindBirds && (
            <div className="coop3d-card">
              <h3>{dispTr('Yuvadaki Kuşlar & Yavrular')}</h3>
              {Object.keys(nestBirdsMap).length === 0 ? (
                <p className="coop3d-sub">{dispTr('Bu kümeste yuvalık numarası atanmış aktif kuş bulunamadı.')}</p>
              ) : (
                <>
                  <div className="coop3d-block-pills">
                    {Object.keys(nestBirdsMap).sort().map(no => (
                      <button
                        key={no}
                        type="button"
                        className={`coop3d-block-pill ${(selectedNestNo || Object.keys(nestBirdsMap).sort()[0]) === no ? 'on' : ''}`}
                        onClick={() => setSelectedNestNo(no)}
                      >
                        {no} ({nestBirdsMap[no].length})
                      </button>
                    ))}
                  </div>
                  <ul className="coop3d-summary" style={{ marginTop: 10 }}>
                    {(nestBirdsMap[selectedNestNo || Object.keys(nestBirdsMap).sort()[0]] || []).map(b => (
                      <li key={b.id}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <BreedIcon cinsi={b.cinsi || b.breed} size={18} />
                          <span>{dispTr(`${ringOf(b) || b.name || 'KUŞ'} (${b.sex || '-'})`)}</span>
                        </span>
                        <strong>{dispTr(b.status === 'yavru' ? '🐣 YAVRU' : (b.status || 'AKTİF'))}</strong>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}

          {selMetrics && (
            <div className="coop3d-card">
              <h3>{dispTr('Dış Ölçü ve Kesim Özeti')}</h3>
              <ul className="coop3d-summary">
                <li>
                  <span>{dispTr('Toplam Blok Ölçüsü:')}</span>
                  <strong>{selMetrics.totalW} × {selMetrics.totalD} × {selMetrics.totalH} CM</strong>
                </li>
                <li>
                  <span>{dispTr('Toplam Yuvalık Gözü:')}</span>
                  <strong>{selMetrics.totalCells} {dispTr('Adet')}</strong>
                </li>
                <li>
                  <span>{dispTr('Dikey Dikmeler:')}</span>
                  <strong>{selMetrics.verticalCount} × ({selMetrics.verticalBoardLen} × {selMetrics.cellD} × {selMetrics.t} CM)</strong>
                </li>
                <li>
                  <span>{dispTr('Yatay Raflar:')}</span>
                  <strong>{selMetrics.horizontalCount} × ({selMetrics.horizontalBoardLen} × {selMetrics.cellD} × {selMetrics.t} CM)</strong>
                </li>
                <li>
                  <span>{dispTr('Arka Kapama:')}</span>
                  <strong>1 × ({selMetrics.totalW} × {selMetrics.totalH} × {selMetrics.t} CM)</strong>
                </li>
                <li>
                  <span>{dispTr('Tahmini Levha Alanı:')}</span>
                  <strong>{selMetrics.areaM2} M²</strong>
                </li>
              </ul>
            </div>
          )}
        </div>
      </div>
        </>
      )}
    </div>
  )
}
