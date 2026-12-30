const fs = require('fs')
const path = require('path')

const ROOT = path.resolve(__dirname, '..')
const SRC = path.join(ROOT, 'src')

/**
 * Kalıcı kullanıcı ayarlarının yalnızca localStorage'da bırakılmasını önler.
 * Yalnızca cihaz-özel oturum/önbellek/UI durumları localStorage'da tutulabilir;
 * tüm yeni kalıcı kullanıcı ayarları db.settings (Firebase) üzerinden kaydedilmelidir.
 */
const ALLOWED_LOCAL_KEYS = new Set([
  'guvercin:active_coop',
  'settings_open_cards',
  'emailForSignIn',
  'guvercin-tema',
  'guvercin:klips_combo_bases_v3',
  'guvercin:klips_combo_excluded_v3',
  'guvercin:klips_cross_pair_codes_v1',
  'guvercin:klips_simplify_coops_v1',
  'guvercin:klips_simplify_allow_diff_coop_v1',
])

const ALLOWED_KEY_VARS = new Set([
  'STORAGE_KEY',      // activityLog yerel önbellek
  'lastKey',          // activityLog son kayıt zamanı
  'CLEARED_KEY',      // activityLog temizleme damgası
  'BASE_STORAGE_KEY', // KlipsCombinationsCard (db.settings.klipsComboConfig ile senkron)
  'EXCLUDED_STORAGE_KEY',
  'CROSS_PAIR_STORAGE_KEY',
  'SIMPLIFY_COOPS_STORAGE_KEY',
  'SIMPLIFY_ALLOW_DIFF_COOP_KEY',
  'key',              // firebase/api.js deviceId
  'DISMISS_KEY',      // updater.js cihaza özel bildirim
  'APPLY_KEY',        // updater.js cihaza özel bildirim
])

function walk(dir) {
  let results = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      results = results.concat(walk(full))
    } else if (entry.name.endsWith('.js') || entry.name.endsWith('.jsx')) {
      results.push(full)
    }
  }
  return results
}

const errors = []
for (const file of walk(SRC)) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/')
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/)
  lines.forEach((line, idx) => {
    const m = line.match(/localStorage\.setItem\(\s*(['"`]([^'"`]+)['"`]|([A-Za-z0-9_]+))/)
    if (!m) return
    const literalKey = m[2]
    const varKey = m[3]
    if (literalKey && ALLOWED_LOCAL_KEYS.has(literalKey)) return
    if (varKey && ALLOWED_KEY_VARS.has(varKey)) return
    errors.push(`${rel}:${idx + 1} -> Tanımsız localStorage.setItem kullanımı (${literalKey || varKey}). Kalıcı ayarlar db.settings (Firebase) üzerinden kaydedilmelidir!`)
  })
}

// KlipsCombinationsCard bulut kayıt kontrolü
const klipsCardPath = path.join(SRC, 'components', 'KlipsCombinationsCard.jsx')
const klipsCard = fs.readFileSync(klipsCardPath, 'utf8')
if (!klipsCard.includes('onSaveComboConfig') || !klipsCard.includes('klipsComboConfig')) {
  errors.push('src/components/KlipsCombinationsCard.jsx -> klipsComboConfig bulut kaydı (onSaveComboConfig) eksik!')
}

if (errors.length > 0) {
  console.error('\n❌ Bulut Ayarları Denetimi Başarısız:')
  for (const e of errors) console.error('  - ' + e)
  process.exit(1)
}

console.log('✓ Bulut ayarları kuralı denetlendi, yerel-kısıtlı kalıcı ayar bulunamadı')
