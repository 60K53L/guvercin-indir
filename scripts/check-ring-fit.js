import fs from 'fs'
import { fitFontSize } from '../src/fitText.js'
import { dispTr } from '../src/lib.js'

const css = fs.readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8')
const birdList = fs.readFileSync(new URL('../src/components/BirdList.jsx', import.meta.url), 'utf8')

const checks = [
  ['Masaüstü grup rozeti sabit 150px', /width:\s*150px;\s*min-width:\s*150px;\s*max-width:\s*150px;\s*flex:\s*0 0 150px;/.test(css)],
  ['Mobil grup rozeti sabit 102px', /width:\s*102px;\s*min-width:\s*102px;\s*max-width:\s*102px;\s*flex:\s*0 0 102px;/.test(css)],
  ['Grup rozetinde ellipsis kesmesi yok (clip)', /text-overflow:\s*clip;/.test(css)],
  ['groupChipStyle fitFontSize kullaniyor', /function groupChipStyle[\s\S]*?fitFontSize\(/.test(birdList)]
]

let failed = 0
for (const [label, ok] of checks) {
  console.log(`  ${ok ? '✓' : '✗'} ${label}`)
  if (!ok) failed++
}

const longLabels = [
  'BEYAZ-YEŞİL NEON KLİPS',
  'SÜTLÜ KAHVERENGİ KLİPS',
  'KLİPSSİZ / TANIMSIZ',
  'ÖLEN / KAÇTI / SATILDI'
]

for (const raw of longLabels) {
  const txt = dispTr(raw)
  const mobSize = fitFontSize(txt, 98, { max: 10.5, min: 6 })
  const deskSize = fitFontSize(txt, 142, { max: 12, min: 6 })
  const ok = mobSize >= 6 && mobSize < 10.5 && deskSize >= 6 && deskSize <= 12
  console.log(`  ${ok ? '✓' : '✗'} ${raw}: mobil=${mobSize}px, masaüstü=${deskSize}px`)
  if (!ok) failed++
}

if (failed > 0) {
  console.error(`\n❌ ${failed} klips kartı sığdırma kontrolü başarısız!`)
  process.exit(1)
}
console.log(`\n✓ ${checks.length + longLabels.length} klips kartı sabit boyut ve sığdırma kontrolü geçti`)
