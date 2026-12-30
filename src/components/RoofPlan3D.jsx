import { useEffect, useMemo, useRef, useState } from 'react'
import { dispTr, trUpper, uid } from '../lib.js'

/**
 * Çatı Genel Planı (Tepeden / 3D Kuşbakışı).
 *
 * Tüm kümesleri gerçek cm ölçüleriyle çatı alanı üzerinde konumlandırır,
 * boş alan / teras / yürüyüş yolu bölgeleri eklemeye, sürükleyerek dizmeye,
 * 90° döndürmeye ve kilitlemeye izin verir.
 */

function numVal(v, fallback, min = 0, max = 5000) {
  const n = Number(v)
  if (!Number.isFinite(n)) return fallback
  return Math.max(min, Math.min(max, n))
}

function NumInput({ value, onChange, min = 0, max = 5000, step = 1, disabled = false }) {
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
      disabled={disabled}
      value={text}
      onChange={handleChange}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
      }}
    />
  )
}

function hexToRgb(hex) {
  const clean = String(hex || '#94a3b8').replace('#', '')
  const n = parseInt(clean.length === 3
    ? clean.split('').map(c => c + c).join('')
    : clean, 16)
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }
}

function shadeRgb(rgb, factor, alpha = 1) {
  const r = Math.max(0, Math.min(255, Math.round(rgb.r * factor)))
  const g = Math.max(0, Math.min(255, Math.round(rgb.g * factor)))
  const b = Math.max(0, Math.min(255, Math.round(rgb.b * factor)))
  return `rgba(${r},${g},${b},${alpha})`
}

function buildBoxFaces(x0, y0, z0, x1, y1, z1, hex, alpha = 1, stroke = 'rgba(15,23,42,0.4)') {
  const rgb = hexToRgb(hex)
  const v = [
    [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
    [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]
  ]
  return [
    { pts: [v[4], v[5], v[6], v[7]], n: [0, 0, 1], rgb, alpha, stroke },
    { pts: [v[3], v[2], v[1], v[0]], n: [0, 0, -1], rgb, alpha, stroke },
    { pts: [v[3], v[7], v[6], v[2]], n: [0, 1, 0], rgb, alpha, stroke },
    { pts: [v[0], v[1], v[5], v[4]], n: [0, -1, 0], rgb, alpha, stroke },
    { pts: [v[1], v[2], v[6], v[5]], n: [1, 0, 0], rgb, alpha, stroke },
    { pts: [v[0], v[4], v[7], v[3]], n: [-1, 0, 0], rgb, alpha, stroke }
  ]
}

function buildAutoPlacements(rooms3d, savedLayoutsMap, roofWidth = 800, existingPlacements = {}) {
  const placements = { ...existingPlacements }
  const gap = 20
  let cx = gap
  let cy = gap
  let rowMaxD = 0
  let maxUsedW = 0
  let maxUsedD = 0

  rooms3d.forEach((r) => {
    const prev = placements[r.id]
    const rm = savedLayoutsMap?.[r.id]?.room || { width: 200, depth: 200 }
    const rot = [0, 90, 180, 270].includes(Number(prev?.rot)) ? Number(prev.rot) : 0
    const w = (rot === 90 || rot === 270) ? (rm.depth || 200) : (rm.width || 200)
    const d = (rot === 90 || rot === 270) ? (rm.width || 200) : (rm.depth || 200)

    if (prev?.locked) {
      maxUsedW = Math.max(maxUsedW, (prev.x || 0) + w)
      maxUsedD = Math.max(maxUsedD, (prev.y || 0) + d)
      return
    }

    if (cx > gap && cx + w + gap > roofWidth) {
      cx = gap
      cy += rowMaxD + gap
      rowMaxD = 0
    }
    placements[r.id] = { x: cx, y: cy, rot, locked: false }
    maxUsedW = Math.max(maxUsedW, cx + w)
    maxUsedD = Math.max(maxUsedD, cy + d)
    cx += w + gap
    rowMaxD = Math.max(rowMaxD, d)
  })

  return { placements, maxUsedW, maxUsedD }
}

function buildDefaultRoofPlan(rooms3d, savedLayoutsMap) {
  const { placements, maxUsedW, maxUsedD } = buildAutoPlacements(rooms3d, savedLayoutsMap, 800)
  const roofW = Math.max(700, maxUsedW + 20)
  const roofD = Math.max(500, maxUsedD + 20)
  return {
    roof: { width: roofW, depth: roofD },
    placements,
    openAreas: [
      { id: 'area_1', name: 'BOŞ ALAN / TERAS', x: Math.max(20, roofW - 240), y: 20, width: 220, depth: Math.min(440, roofD - 40), color: '#334155', locked: false }
    ]
  }
}

export default function RoofPlan3D({
  db,
  rooms3d,
  savedLayoutsMap,
  onOpenRoom,
  onSaveSettings,
  onNotify
}) {
  const savedRoof = db?.settings?.coop3dRoofPlan || null
  const [plan, setPlan] = useState(() => savedRoof || buildDefaultRoofPlan(rooms3d, savedLayoutsMap))
  const [selected, setSelected] = useState(() => ({ kind: 'coop', id: rooms3d[0]?.id || '' }))
  const [cam, setCam] = useState({ yaw: 0, pitch: 1.48, zoom: 1.0 })
  const [invertMouse, setInvertMouse] = useState(false)
  const [saving, setSaving] = useState(false)

  const canvasRef = useRef(null)
  const dragRef = useRef(null)
  const pinchRef = useRef(null)
  const hitsRef = useRef([])
  const planeScaleRef = useRef(1)

  // Yeni eklenen 3D kümesleri otomatik yerleştir
  useEffect(() => {
    setPlan(prev => {
      const nextPlacements = { ...(prev.placements || {}) }
      let changed = false
      rooms3d.forEach((r, idx) => {
        if (!nextPlacements[r.id]) {
          changed = true
          nextPlacements[r.id] = {
            x: 20 + (idx % 3) * 220,
            y: 20 + Math.floor(idx / 3) * 220,
            rot: 0,
            locked: false
          }
        }
      })
      return changed ? { ...prev, placements: nextPlacements } : prev
    })
  }, [rooms3d])

  const roof = plan.roof || { width: 700, depth: 500 }
  const openAreas = plan.openAreas || []

  // Her kümesin gerçek boyutunu ve kapı konumunu kendi 3D planından al (yoksa 200×200×200)
  const coopBoxes = useMemo(() => {
    return rooms3d.map(r => {
      const layout = savedLayoutsMap?.[r.id]
      const rm = layout?.room || { width: 200, depth: 200, height: 200 }
      const dr = layout?.door || { align: 'right', offset: 10, width: 80, height: 185 }
      const dw = Math.min(rm.width - 4, numVal(dr.width, 80, 30, rm.width))
      const dh = Math.min(rm.height || 200, numVal(dr.height, 185, 50, rm.height || 200))
      const off = numVal(dr.offset, 10, 0, rm.width - dw)
      const dx0 = dr.align === 'left' ? off : Math.max(0, rm.width - dw - off)
      const dx1 = Math.min(rm.width, dx0 + dw)
      const p = plan.placements?.[r.id] || { x: 20, y: 20, rot: 0, locked: false }
      const rot = [0, 90, 180, 270].includes(Number(p.rot)) ? Number(p.rot) : 0
      const w = (rot === 90 || rot === 270) ? rm.depth : rm.width
      const d = (rot === 90 || rot === 270) ? rm.width : rm.depth
      const maxX = Math.max(0, roof.width - w)
      const maxY = Math.max(0, roof.depth - d)
      return {
        kind: 'coop',
        id: r.id,
        name: r.name,
        color: r.color || '#38bdf8',
        x: Math.min(maxX, numVal(p.x, 20, 0, maxX)),
        y: Math.min(maxY, numVal(p.y, 20, 0, maxY)),
        w,
        d,
        h: rm.height || 200,
        rot,
        door: { dx0, dx1, dh },
        locked: !!p.locked
      }
    })
  }, [rooms3d, savedLayoutsMap, plan.placements, roof.width, roof.depth])

  // Sınır dışı veya kümesler arası çakışma denetimi
  const warnings = useMemo(() => {
    const list = []
    for (const c of coopBoxes) {
      if (c.x + c.w > roof.width || c.y + c.d > roof.depth) {
        list.push(`${c.name} ÇATI SINIRINI AŞIYOR`)
      }
    }
    for (let i = 0; i < coopBoxes.length; i++) {
      for (let j = i + 1; j < coopBoxes.length; j++) {
        const a = coopBoxes[i]
        const b = coopBoxes[j]
        const overlap = a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.d && a.y + a.d > b.y
        if (overlap) list.push(`${a.name} İLE ${b.name} ÜST ÜSTE BİNİYOR`)
      }
    }
    return list
  }, [coopBoxes, roof])

  // 3D Çatı Sahnesi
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

    const cx = roof.width / 2
    const cy = roof.depth / 2
    const cz = 50
    const cosY = Math.cos(cam.yaw)
    const sinY = Math.sin(cam.yaw)
    const cosP = Math.cos(-cam.pitch)
    const sinP = Math.sin(-cam.pitch)

    const maxDim = Math.max(roof.width, roof.depth, 300)
    const camDist = maxDim * 2.4
    const fov = Math.min(w, h) * 1.48 * cam.zoom
    planeScaleRef.current = fov / camDist

    const project = (pt) => {
      const dx = pt[0] - cx
      const dy = pt[1] - cy
      const dz = pt[2] - cz
      const x1 = dx * cosY - dy * sinY
      const y1 = dx * sinY + dy * cosY
      const z1 = dz
      const y2 = y1 * cosP - z1 * sinP
      const z2 = y1 * sinP + z1 * cosP
      const depth = camDist - y2
      if (depth <= 10) return null
      const scale = fov / depth
      return {
        x: w * 0.5 + x1 * scale,
        y: h * 0.5 - z2 * scale,
        depth,
        camVec: [-x1, camDist - y2, -z2]
      }
    }

    const rotateNormal = (n) => {
      const x1 = n[0] * cosY - n[1] * sinY
      const y1 = n[0] * sinY + n[1] * cosY
      const z1 = n[2]
      return [x1, y1 * cosP - z1 * sinP, y1 * sinP + z1 * cosP]
    }

    const faces = []
    // 1. Çatı zemini (layer 0)
    faces.push(
      ...buildBoxFaces(0, 0, -8, roof.width, roof.depth, 0, '#1e293b', 1, 'rgba(148,163,184,0.45)')
        .map(f => ({ ...f, layer: 0 }))
    )

    // 2. Boş alanlar / teraslar (layer 1)
    const labels = []
    for (const a of openAreas) {
      const isSel = selected.kind === 'area' && selected.id === a.id
      const aw = numVal(a.width, 150, 20, 3000)
      const ad = numVal(a.depth, 150, 20, 3000)
      const ax = numVal(a.x, 0, 0, 5000)
      const ay = numVal(a.y, 0, 0, 5000)
      faces.push(
        ...buildBoxFaces(ax, ay, 0, ax + aw, ay + ad, 5, a.color || '#334155', 0.85, isSel ? '#38bdf8' : 'rgba(148,163,184,0.5)')
          .map(f => ({ ...f, layer: 1 }))
      )
      labels.push({
        pt: [ax + aw * 0.5, ay + ad * 0.5, 8],
        title: a.name,
        sub: `${aw}×${ad} CM`,
        isSel,
        locked: !!a.locked,
        bg: 'rgba(15,23,42,0.82)'
      })
    }

    // 3. Kümes kutuları (layer 2)
    for (const c of coopBoxes) {
      const isSel = selected.kind === 'coop' && selected.id === c.id
      const over = c.x + c.w > roof.width || c.y + c.d > roof.depth
      const stroke = isSel ? '#ffffff' : (over ? '#ef4444' : 'rgba(15,23,42,0.6)')
      faces.push(
        ...buildBoxFaces(c.x, c.y, 0, c.x + c.w, c.y + c.d, c.h, over ? '#ef4444' : c.color, 0.96, stroke)
          .map(f => ({ ...f, layer: 2 }))
      )
      // Gerçek kapı konumu (saat yönünde 4 açı: 0=Ön, 90=Sol, 180=Arka, 270=Sağ)
      // Dikey kapı yalnızca ait olduğu duvar kameraya dönükken layer 3'te çizilir (kümes gövdesiyle Z-çakışması olmaz).
      // Tepe eşik şeridi ise daima layer 3'tedir (tepeden her zaman net görünür).
      const { dx0, dx1, dh } = c.door
      const doorOutNormal = c.rot === 90 ? [-1, 0, 0] : (c.rot === 180 ? [0, -1, 0] : (c.rot === 270 ? [1, 0, 0] : [0, 1, 0]))
      const doorWallPt = c.rot === 90
        ? [c.x, c.y + c.d * 0.5, c.h * 0.5]
        : (c.rot === 180 ? [c.x + c.w * 0.5, c.y, c.h * 0.5] : (c.rot === 270 ? [c.x + c.w, c.y + c.d * 0.5, c.h * 0.5] : [c.x + c.w * 0.5, c.y + c.d, c.h * 0.5]))
      const pDoorWall = project(doorWallPt)
      const rOut = rotateNormal(doorOutNormal)
      const isDoorFrontFacing = pDoorWall && (rOut[0] * pDoorWall.camVec[0] + rOut[1] * pDoorWall.camVec[1] + rOut[2] * pDoorWall.camVec[2] > 0)

      if (c.rot === 90) {
        if (isDoorFrontFacing) {
          faces.push(...buildBoxFaces(c.x - 3, c.y + dx0, 0, c.x + 1, c.y + dx1, dh, '#0f172a', 1, '#38bdf8').map(f => ({ ...f, layer: 3 })))
        }
        faces.push(...buildBoxFaces(c.x - 2, c.y + dx0, c.h, c.x + 10, c.y + dx1, c.h + 4, '#38bdf8', 1, '#0284c7').map(f => ({ ...f, layer: 3 })))
      } else if (c.rot === 180) {
        const rx0 = c.w - dx1
        const rx1 = c.w - dx0
        if (isDoorFrontFacing) {
          faces.push(...buildBoxFaces(c.x + rx0, c.y - 3, 0, c.x + rx1, c.y + 1, dh, '#0f172a', 1, '#38bdf8').map(f => ({ ...f, layer: 3 })))
        }
        faces.push(...buildBoxFaces(c.x + rx0, c.y - 2, c.h, c.x + rx1, c.y + 10, c.h + 4, '#38bdf8', 1, '#0284c7').map(f => ({ ...f, layer: 3 })))
      } else if (c.rot === 270) {
        const ry0 = c.d - dx1
        const ry1 = c.d - dx0
        if (isDoorFrontFacing) {
          faces.push(...buildBoxFaces(c.x + c.w - 1, c.y + ry0, 0, c.x + c.w + 3, c.y + ry1, dh, '#0f172a', 1, '#38bdf8').map(f => ({ ...f, layer: 3 })))
        }
        faces.push(...buildBoxFaces(c.x + c.w - 10, c.y + ry0, c.h, c.x + c.w + 2, c.y + ry1, c.h + 4, '#38bdf8', 1, '#0284c7').map(f => ({ ...f, layer: 3 })))
      } else {
        if (isDoorFrontFacing) {
          faces.push(...buildBoxFaces(c.x + dx0, c.y + c.d - 1, 0, c.x + dx1, c.y + c.d + 3, dh, '#0f172a', 1, '#38bdf8').map(f => ({ ...f, layer: 3 })))
        }
        faces.push(...buildBoxFaces(c.x + dx0, c.y + c.d - 10, c.h, c.x + dx1, c.y + c.d + 2, c.h + 4, '#38bdf8', 1, '#0284c7').map(f => ({ ...f, layer: 3 })))
      }

      labels.push({
        pt: [c.x + c.w * 0.5, c.y + c.d * 0.5, c.h + 6],
        title: c.name,
        sub: `${c.w}×${c.d} CM`,
        isSel,
        locked: c.locked,
        bg: 'rgba(15,23,42,0.85)'
      })
    }

    const lLen = Math.hypot(-0.3, 0.5, 0.8)
    const light = [-0.3 / lLen, 0.5 / lLen, 0.8 / lLen]
    const renderList = []
    for (const f of faces) {
      const rn = rotateNormal(f.n)
      const projected = f.pts.map(project)
      if (projected.some(p => !p)) continue
      const vx = (projected[0].camVec[0] + projected[1].camVec[0] + projected[2].camVec[0] + projected[3].camVec[0]) * 0.25
      const vy = (projected[0].camVec[1] + projected[1].camVec[1] + projected[2].camVec[1] + projected[3].camVec[1]) * 0.25
      const vz = (projected[0].camVec[2] + projected[1].camVec[2] + projected[2].camVec[2] + projected[3].camVec[2]) * 0.25
      if (rn[0] * vx + rn[1] * vy + rn[2] * vz <= 0) continue

      const avgDepth = (projected[0].depth + projected[1].depth + projected[2].depth + projected[3].depth) / 4
      const ndotl = Math.max(0, rn[0] * light[0] + rn[1] * light[1] + rn[2] * light[2])
      const shade = 0.55 + 0.45 * ndotl
      renderList.push({
        projected,
        avgDepth,
        layer: f.layer,
        fill: shadeRgb(f.rgb, shade, f.alpha),
        stroke: f.stroke
      })
    }

    renderList.sort((a, b) => (a.layer !== b.layer ? a.layer - b.layer : b.avgDepth - a.avgDepth))
    for (const item of renderList) {
      ctx.beginPath()
      ctx.moveTo(item.projected[0].x, item.projected[0].y)
      ctx.lineTo(item.projected[1].x, item.projected[1].y)
      ctx.lineTo(item.projected[2].x, item.projected[2].y)
      ctx.lineTo(item.projected[3].x, item.projected[3].y)
      ctx.closePath()
      ctx.fillStyle = item.fill
      ctx.fill()
      ctx.strokeStyle = item.stroke
      ctx.lineWidth = 1
      ctx.stroke()
    }

    // 50 cm çatı ızgarası
    ctx.strokeStyle = 'rgba(148,163,184,0.16)'
    ctx.lineWidth = 1
    for (let x = 50; x < roof.width; x += 50) {
      const a = project([x, 0, 0.5])
      const b = project([x, roof.depth, 0.5])
      if (a && b) {
        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
        ctx.stroke()
      }
    }
    for (let y = 50; y < roof.depth; y += 50) {
      const a = project([0, y, 0.5])
      const b = project([roof.width, y, 0.5])
      if (a && b) {
        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
        ctx.stroke()
      }
    }

    // Etiketler
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const lbl of labels) {
      const p = project(lbl.pt)
      if (!p) continue
      const title = (lbl.locked ? '🔒 ' : '') + lbl.title
      ctx.font = 'bold 10px "Segoe UI", sans-serif'
      const tw = Math.max(76, Math.ceil(ctx.measureText(title).width) + 14)
      ctx.fillStyle = lbl.isSel ? 'rgba(14,165,233,0.92)' : lbl.bg
      ctx.fillRect(p.x - tw / 2, p.y - 15, tw, 30)
      ctx.fillStyle = '#ffffff'
      ctx.fillText(title, p.x, p.y - 5)
      ctx.font = '600 9px "Segoe UI", sans-serif'
      ctx.fillStyle = '#e2e8f0'
      ctx.fillText(lbl.sub, p.x, p.y + 7)
    }

    // Sürükleme hit-test kutuları
    const nextHits = []
    const addHit = (kind, id, x, y, ww, dd, zz, locked) => {
      const pts = [
        [x, y, 0], [x + ww, y, 0], [x, y + dd, 0], [x + ww, y + dd, 0],
        [x, y, zz], [x + ww, y, zz], [x, y + dd, zz], [x + ww, y + dd, zz]
      ].map(project).filter(Boolean)
      if (pts.length < 2) return
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
      for (const p of pts) {
        if (p.x < minX) minX = p.x
        if (p.x > maxX) maxX = p.x
        if (p.y < minY) minY = p.y
        if (p.y > maxY) maxY = p.y
      }
      nextHits.push({ kind, id, x, y, w: ww, d: dd, locked, minX, maxX, minY, maxY })
    }
    for (const c of coopBoxes) addHit('coop', c.id, c.x, c.y, c.w, c.d, c.h, c.locked)
    for (const a of openAreas) addHit('area', a.id, a.x, a.y, a.width, a.depth, 6, !!a.locked)
    hitsRef.current = nextHits
  }, [plan, roof, coopBoxes, openAreas, cam, selected])

  const onPointerDown = (e) => {
    if (e.touches && e.touches.length === 2) {
      const dist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY)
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
      const hit = hitsRef.current.find(h => lx >= h.minX && lx <= h.maxX && ly >= h.minY && ly <= h.maxY)
      if (hit) {
        setSelected({ kind: hit.kind, id: hit.id })
        if (!hit.locked) {
          dragRef.current = {
            type: 'item',
            kind: hit.kind,
            id: hit.id,
            x: pt.clientX,
            y: pt.clientY,
            startX: hit.x,
            startY: hit.y,
            w: hit.w,
            d: hit.d
          }
          return
        }
      }
    }
    dragRef.current = { type: 'camera', x: pt.clientX, y: pt.clientY, yaw: cam.yaw, pitch: cam.pitch }
  }

  const onPointerMove = (e) => {
    if (e.touches && e.touches.length === 2 && pinchRef.current) {
      const dist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY)
      const nextZoom = Math.max(0.4, Math.min(5.0, +(pinchRef.current.startZoom * (dist / pinchRef.current.dist)).toFixed(2)))
      setCam(prev => ({ ...prev, zoom: nextZoom }))
      return
    }
    const pt = e.touches ? e.touches[0] : e
    if (!pt) return
    const drag = dragRef.current
    if (!drag) {
      const canvas = canvasRef.current
      if (canvas && !e.touches) {
        const rect = canvas.getBoundingClientRect()
        const lx = pt.clientX - rect.left
        const ly = pt.clientY - rect.top
        const over = hitsRef.current.some(h => !h.locked && lx >= h.minX && lx <= h.maxX && ly >= h.minY && ly <= h.maxY)
        canvas.style.cursor = over ? 'move' : 'grab'
      }
      return
    }

    const dx = pt.clientX - drag.x
    const dy = pt.clientY - drag.y

    if (drag.type === 'item') {
      const s = Math.max(0.1, planeScaleRef.current)
      const cosY = Math.cos(cam.yaw)
      const sinY = Math.sin(cam.yaw)
      const worldDx = (dx * cosY + dy * sinY) / s
      const worldDy = (-dx * sinY + dy * cosY) / s
      const maxX = Math.max(0, roof.width - (drag.w || 0))
      const maxY = Math.max(0, roof.depth - (drag.d || 0))
      const nx = Math.max(0, Math.min(maxX, Math.round((drag.startX + worldDx) / 5) * 5))
      const ny = Math.max(0, Math.min(maxY, Math.round((drag.startY + worldDy) / 5) * 5))
      if (drag.kind === 'coop') {
        setPlan(prev => ({
          ...prev,
          placements: {
            ...prev.placements,
            [drag.id]: { ...(prev.placements?.[drag.id] || {}), x: nx, y: ny }
          }
        }))
      } else {
        setPlan(prev => ({
          ...prev,
          openAreas: (prev.openAreas || []).map(a => (a.id === drag.id ? { ...a, x: nx, y: ny } : a))
        }))
      }
      return
    }

    const dir = invertMouse ? 1 : -1
    const nextYaw = drag.yaw + dir * dx * 0.006
    const nextPitch = Math.max(0.2, Math.min(1.55, drag.pitch + (invertMouse ? -dy : dy) * 0.0055))
    setCam(prev => ({ ...prev, yaw: nextYaw, pitch: nextPitch }))
  }

  const onPointerUp = (e) => {
    if (!e?.touches || e.touches.length < 2) pinchRef.current = null
    dragRef.current = null
  }

  const onWheel = (e) => {
    e.preventDefault()
    const factor = e.deltaY > 0 ? 0.9 : 1.12
    setCam(prev => ({ ...prev, zoom: Math.max(0.4, Math.min(5.0, +(prev.zoom * factor).toFixed(2))) }))
  }

  const stepZoom = (factor) => {
    setCam(prev => ({ ...prev, zoom: Math.max(0.4, Math.min(5.0, +(prev.zoom * factor).toFixed(2))) }))
  }

  const saveRoofPlan = async () => {
    if (!onSaveSettings || saving) return
    setSaving(true)
    try {
      await onSaveSettings({ ...db.settings, coop3dRoofPlan: plan })
      onNotify?.('ÇATI GENEL PLANI KAYDEDİLDİ')
    } finally {
      setSaving(false)
    }
  }

  const addOpenArea = () => {
    const id = 'area_' + uid()
    const item = { id, name: 'BOŞ ALAN', x: 40, y: 40, width: 160, depth: 160, color: '#334155', locked: false }
    setPlan(prev => ({ ...prev, openAreas: [...(prev.openAreas || []), item] }))
    setSelected({ kind: 'area', id })
  }

  const selCoop = selected.kind === 'coop' ? coopBoxes.find(c => c.id === selected.id) : null
  const selArea = selected.kind === 'area' ? openAreas.find(a => a.id === selected.id) : null
  const allCoopsLocked = coopBoxes.length > 0 && coopBoxes.every(c => c.locked)

  const autoArrangeCoops = () => {
    setPlan(prev => {
      const rw = prev.roof?.width || 800
      const rd = prev.roof?.depth || 800
      const { placements, maxUsedW, maxUsedD } = buildAutoPlacements(rooms3d, savedLayoutsMap, rw, prev.placements || {})
      return {
        ...prev,
        roof: {
          width: Math.max(rw, maxUsedW + 20),
          depth: Math.max(rd, maxUsedD + 20)
        },
        placements
      }
    })
  }

  const toggleLockAllCoops = () => {
    const nextLocked = !allCoopsLocked
    setPlan(prev => {
      const nextPlacements = { ...(prev.placements || {}) }
      for (const c of coopBoxes) {
        nextPlacements[c.id] = { ...(nextPlacements[c.id] || { x: c.x, y: c.y, rot: c.rot }), locked: nextLocked }
      }
      return { ...prev, placements: nextPlacements }
    })
  }

  return (
    <div>
      <div className="coop3d-grid">
        <div className="coop3d-stage-card">
          <div className="coop3d-toolbar">
            <div className="coop3d-cam-btns">
              <button type="button" onClick={() => setCam({ yaw: 0, pitch: 1.48, zoom: 1.0 })}>{dispTr('Tepeden')}</button>
              <button type="button" onClick={() => setCam({ yaw: -0.55, pitch: 0.72, zoom: 1.05 })}>{dispTr('Kuşbakışı 3D')}</button>
              <button type="button" title={dispTr('Uzaklaştır')} onClick={() => stepZoom(0.8)}>−</button>
              <button type="button" title={dispTr('Yakınlaştır')} onClick={() => stepZoom(1.25)}>+</button>
            </div>
            <div className="coop3d-head-actions">
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'var(--muted)', cursor: 'pointer' }}>
                <input type="checkbox" checked={invertMouse} onChange={e => setInvertMouse(e.target.checked)} />
                <span>{dispTr('Ters Fare')}</span>
              </label>
              <button
                type="button"
                className={`btn sm ${allCoopsLocked ? 'primary' : 'ghost'}`}
                onClick={toggleLockAllCoops}
              >
                {dispTr(allCoopsLocked ? '🔒 Konumlar Kilitli' : '🔓 Konumları Kilitle')}
              </button>
              <button type="button" className="btn sm" onClick={autoArrangeCoops}>{dispTr('Oto Diz')}</button>
              <button type="button" className="btn sm" onClick={addOpenArea}>{dispTr('+ Boş Alan Ekle')}</button>
              {selCoop && (
                <button type="button" className="btn sm" onClick={() => onOpenRoom?.(selCoop.id)}>
                  {dispTr('Kümes İçini Aç →')}
                </button>
              )}
              <button type="button" className="btn sm primary" onClick={saveRoofPlan} disabled={saving}>
                {dispTr(saving ? 'Kaydediliyor...' : 'Çatı Planını Kaydet')}
              </button>
            </div>
          </div>

          <div className="coop3d-canvas-wrap">
            {warnings.length > 0 && (
              <div className="coop3d-float-alert">
                <strong>{dispTr('UYARI:')}</strong> {dispTr(warnings.join(' · '))}
              </div>
            )}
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
          </div>

          <div className="coop3d-stage-foot">
            <span>{dispTr(`ÇATI ALANI: ${roof.width}×${roof.depth} CM`)}</span>
            <span>{dispTr('KÜMESLERİ VEYA BOŞ ALANLARI SÜRÜKLEYEREK DİZİN')}</span>
            <span>{dispTr(`YAKINLAŞTIRMA: %${Math.round(cam.zoom * 100)}`)}</span>
          </div>
        </div>

        <div className="coop3d-sidebar">
          <div className="coop3d-card">
            <h3>{dispTr('Çatı Ölçüleri (cm)')}</h3>
            <div className="coop3d-fields-2">
              <label>
                <span>{dispTr('Çatı Genişliği')}</span>
                <NumInput min={100} max={5000} value={roof.width} onChange={val => setPlan(prev => ({ ...prev, roof: { ...prev.roof, width: val } }))} />
              </label>
              <label>
                <span>{dispTr('Çatı Derinliği')}</span>
                <NumInput min={100} max={5000} value={roof.depth} onChange={val => setPlan(prev => ({ ...prev, roof: { ...prev.roof, depth: val } }))} />
              </label>
            </div>
          </div>

          {selCoop && (
            <div className="coop3d-card">
              <div className="coop3d-card-head">
                <h3>{dispTr(selCoop.name)}</h3>
                <button
                  type="button"
                  className={`btn sm ${selCoop.locked ? 'primary' : 'ghost'}`}
                  onClick={() => setPlan(prev => ({
                    ...prev,
                    placements: {
                      ...prev.placements,
                      [selCoop.id]: { ...(prev.placements?.[selCoop.id] || {}), locked: !selCoop.locked }
                    }
                  }))}
                >
                  {dispTr(selCoop.locked ? '🔒 Kilitli' : '🔓 Kilitle')}
                </button>
              </div>
              <div className="coop3d-fields-2">
                <label>
                  <span>{dispTr('Soldan Konum (cm)')}</span>
                  <NumInput disabled={selCoop.locked} min={0} max={Math.max(0, roof.width - selCoop.w)} value={selCoop.x} onChange={val => setPlan(prev => ({
                    ...prev,
                    placements: { ...prev.placements, [selCoop.id]: { ...(prev.placements?.[selCoop.id] || {}), x: Math.min(Math.max(0, roof.width - selCoop.w), val) } }
                  }))} />
                </label>
                <label>
                  <span>{dispTr('Arkadan Konum (cm)')}</span>
                  <NumInput disabled={selCoop.locked} min={0} max={Math.max(0, roof.depth - selCoop.d)} value={selCoop.y} onChange={val => setPlan(prev => ({
                    ...prev,
                    placements: { ...prev.placements, [selCoop.id]: { ...(prev.placements?.[selCoop.id] || {}), y: Math.min(Math.max(0, roof.depth - selCoop.d), val) } }
                  }))} />
                </label>
              </div>
              <div className="coop3d-align-row">
                <button
                  type="button"
                  className="btn sm ghost"
                  disabled={selCoop.locked}
                  onClick={() => setPlan(prev => ({
                    ...prev,
                    placements: { ...prev.placements, [selCoop.id]: { ...(prev.placements?.[selCoop.id] || {}), rot: (selCoop.rot + 90) % 360 } }
                  }))}
                >
                  {dispTr(`90° Döndür (${selCoop.rot}°)`)}
                </button>
                <button type="button" className="btn sm primary" onClick={() => onOpenRoom?.(selCoop.id)}>
                  {dispTr('Kümes İçini Aç →')}
                </button>
              </div>
              {!selCoop.locked && (
                <div className="coop3d-align-row">
                  <button type="button" className="btn sm ghost" onClick={() => setPlan(prev => ({
                    ...prev,
                    placements: { ...prev.placements, [selCoop.id]: { ...(prev.placements?.[selCoop.id] || {}), x: 0 } }
                  }))}>{dispTr('Sola Yasla')}</button>
                  <button type="button" className="btn sm ghost" onClick={() => setPlan(prev => ({
                    ...prev,
                    placements: { ...prev.placements, [selCoop.id]: { ...(prev.placements?.[selCoop.id] || {}), x: Math.max(0, Math.round((roof.width - selCoop.w) / 2)) } }
                  }))}>{dispTr('Yatay Ortala')}</button>
                  <button type="button" className="btn sm ghost" onClick={() => setPlan(prev => ({
                    ...prev,
                    placements: { ...prev.placements, [selCoop.id]: { ...(prev.placements?.[selCoop.id] || {}), x: Math.max(0, Math.round(roof.width - selCoop.w)) } }
                  }))}>{dispTr('Sağa Yasla')}</button>
                  <button type="button" className="btn sm ghost" onClick={() => setPlan(prev => ({
                    ...prev,
                    placements: { ...prev.placements, [selCoop.id]: { ...(prev.placements?.[selCoop.id] || {}), y: 0 } }
                  }))}>{dispTr('Arkaya Yasla')}</button>
                  <button type="button" className="btn sm ghost" onClick={() => setPlan(prev => ({
                    ...prev,
                    placements: { ...prev.placements, [selCoop.id]: { ...(prev.placements?.[selCoop.id] || {}), y: Math.max(0, Math.round((roof.depth - selCoop.d) / 2)) } }
                  }))}>{dispTr('Dikey Ortala')}</button>
                  <button type="button" className="btn sm ghost" onClick={() => setPlan(prev => ({
                    ...prev,
                    placements: { ...prev.placements, [selCoop.id]: { ...(prev.placements?.[selCoop.id] || {}), y: Math.max(0, Math.round(roof.depth - selCoop.d)) } }
                  }))}>{dispTr('Öne Yasla')}</button>
                </div>
              )}
            </div>
          )}

          {selArea && (
            <div className="coop3d-card">
              <div className="coop3d-card-head">
                <h3>{dispTr('Seçili Boş Alan')}</h3>
                <button
                  type="button"
                  className={`btn sm ${selArea.locked ? 'primary' : 'ghost'}`}
                  onClick={() => setPlan(prev => ({
                    ...prev,
                    openAreas: (prev.openAreas || []).map(a => (a.id === selArea.id ? { ...a, locked: !a.locked } : a))
                  }))}
                >
                  {dispTr(selArea.locked ? '🔒 Kilitli' : '🔓 Kilitle')}
                </button>
              </div>
              <div className="coop3d-fields-2">
                <label>
                  <span>{dispTr('Alan Adı')}</span>
                  <input
                    type="text"
                    disabled={!!selArea.locked}
                    value={selArea.name}
                    onChange={e => setPlan(prev => ({
                      ...prev,
                      openAreas: (prev.openAreas || []).map(a => (a.id === selArea.id ? { ...a, name: trUpper(e.target.value) } : a))
                    }))}
                  />
                </label>
                <label>
                  <span>{dispTr('Genişlik (cm)')}</span>
                  <NumInput disabled={!!selArea.locked} min={20} max={3000} value={selArea.width} onChange={val => setPlan(prev => ({
                    ...prev,
                    openAreas: (prev.openAreas || []).map(a => (a.id === selArea.id ? { ...a, width: val } : a))
                  }))} />
                </label>
              </div>
              <div className="coop3d-fields-3" style={{ marginTop: 8 }}>
                <label>
                  <span>{dispTr('Derinlik (cm)')}</span>
                  <NumInput disabled={!!selArea.locked} min={20} max={3000} value={selArea.depth} onChange={val => setPlan(prev => ({
                    ...prev,
                    openAreas: (prev.openAreas || []).map(a => (a.id === selArea.id ? { ...a, depth: val } : a))
                  }))} />
                </label>
                <label>
                  <span>{dispTr('Sol (cm)')}</span>
                  <NumInput disabled={!!selArea.locked} min={0} max={5000} value={selArea.x} onChange={val => setPlan(prev => ({
                    ...prev,
                    openAreas: (prev.openAreas || []).map(a => (a.id === selArea.id ? { ...a, x: val } : a))
                  }))} />
                </label>
                <label>
                  <span>{dispTr('Arka (cm)')}</span>
                  <NumInput disabled={!!selArea.locked} min={0} max={5000} value={selArea.y} onChange={val => setPlan(prev => ({
                    ...prev,
                    openAreas: (prev.openAreas || []).map(a => (a.id === selArea.id ? { ...a, y: val } : a))
                  }))} />
                </label>
              </div>
              {!selArea.locked && (
                <>
                  <div className="coop3d-align-row">
                    <button type="button" className="btn sm ghost" onClick={() => setPlan(prev => ({
                      ...prev,
                      openAreas: (prev.openAreas || []).map(a => (a.id === selArea.id ? { ...a, x: 0 } : a))
                    }))}>{dispTr('Sola Yasla')}</button>
                    <button type="button" className="btn sm ghost" onClick={() => setPlan(prev => ({
                      ...prev,
                      openAreas: (prev.openAreas || []).map(a => (a.id === selArea.id ? { ...a, x: Math.max(0, Math.round((roof.width - selArea.width) / 2)) } : a))
                    }))}>{dispTr('Yatay Ortala')}</button>
                    <button type="button" className="btn sm ghost" onClick={() => setPlan(prev => ({
                      ...prev,
                      openAreas: (prev.openAreas || []).map(a => (a.id === selArea.id ? { ...a, x: Math.max(0, Math.round(roof.width - selArea.width)) } : a))
                    }))}>{dispTr('Sağa Yasla')}</button>
                    <button type="button" className="btn sm ghost" onClick={() => setPlan(prev => ({
                      ...prev,
                      openAreas: (prev.openAreas || []).map(a => (a.id === selArea.id ? { ...a, y: 0 } : a))
                    }))}>{dispTr('Arkaya Yasla')}</button>
                    <button type="button" className="btn sm ghost" onClick={() => setPlan(prev => ({
                      ...prev,
                      openAreas: (prev.openAreas || []).map(a => (a.id === selArea.id ? { ...a, y: Math.max(0, Math.round((roof.depth - selArea.depth) / 2)) } : a))
                    }))}>{dispTr('Dikey Ortala')}</button>
                    <button type="button" className="btn sm ghost" onClick={() => setPlan(prev => ({
                      ...prev,
                      openAreas: (prev.openAreas || []).map(a => (a.id === selArea.id ? { ...a, y: Math.max(0, Math.round(roof.depth - selArea.depth)) } : a))
                    }))}>{dispTr('Öne Yasla')}</button>
                  </div>
                  <div className="coop3d-align-row">
                    <button
                      type="button"
                    className="btn sm danger"
                    onClick={() => {
                      setPlan(prev => ({ ...prev, openAreas: (prev.openAreas || []).filter(a => a.id !== selArea.id) }))
                      setSelected({ kind: 'coop', id: rooms3d[0]?.id || '' })
                    }}
                    >
                      {dispTr('Boş Alanı Sil')}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
