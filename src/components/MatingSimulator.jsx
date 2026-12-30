import { useState, useMemo, useEffect } from 'react'
import {
  byId, ringOf, SEX, statusLabel, dispTr, trUpper,
  relationshipCoefficient, kinshipPct, relationLabel,
  findCommonAncestors, compareBirds, matesOf, mateIdOf, isGone, sharedOffspring,
  COSTUME_TYPES, detectCostumeType, analyzeCostumeMating, listAllEmpiricalPairStats, todayIso
} from '../lib.js'
import Ring from './Ring.jsx'
import BirdPicker from './BirdPicker.jsx'
import BreedIcon from './BreedIcon.jsx'
import { coopList, birdCoopId } from '../coops.js'

export default function MatingSimulator({ db, allDb = null, activeCoop = null, onUpsertPairing, onOpenBird, onNotify, hideHeader = false }) {
  const fullDb = allDb || db
  const allBirds = fullDb?.birds || db.birds || []
  const coops = useMemo(() => coopList(fullDb), [fullDb])

  const [maleId, setMaleId] = useState('')
  const [femaleId, setFemaleId] = useState('')
  const [femaleCoopIds, setFemaleCoopIds] = useState(() => (
    activeCoop?.id ? [activeCoop.id] : coops.map(c => c.id)
  ))
  const [maleCoopIds, setMaleCoopIds] = useState(() => (
    activeCoop?.id ? [activeCoop.id] : coops.map(c => c.id)
  ))

  useEffect(() => {
    const next = activeCoop?.id ? [activeCoop.id] : coops.map(c => c.id)
    setFemaleCoopIds(next)
    setMaleCoopIds(next)
  }, [activeCoop?.id, coops])

  const toggleCoopSelection = (setter, coopId) => {
    setter(prev => (
      prev.includes(coopId)
        ? prev.filter(id => id !== coopId)
        : [...prev, coopId]
    ))
  }
  const [nestInput, setNestInput] = useState('')
  const [simTab, setSimTab] = useState('all') // 'all' | 'costume' | 'kinship'
  const [showEmpiricalList, setShowEmpiricalList] = useState(false)
  const [showTailDetail, setShowTailDetail] = useState(false)
  const [statOptions, setStatOptions] = useState({
    useParents: true,
    useAncestry: true,
    useSiblings: true,
    useSharedChicks: true
  })

  // Kullanıcının elle seçebileceği kostüm tipleri (kuş seçiliyken geçersiz kılmak için)
  const [manualDamType, setManualDamType] = useState('')
  const [manualSireType, setManualSireType] = useState('')

  // Kuş seçilmediğinde serbest laboratuvar modunda kullanılacak tipler (varsayılan: Seçiniz)
  const [freeDamType, setFreeDamType] = useState('')
  const [freeSireType, setFreeSireType] = useState('')

  // Tüm mevcut cins ve kostüm seçenekleri (COSTUME_TYPES + kümes kuşlarındaki özel cinsler)
  const costumeAndBreedOptions = useMemo(() => {
    const knownBreeds = new Set(COSTUME_TYPES.map(c => c.breedName))
    const extras = []
    for (const b of (db.birds || [])) {
      const c = trUpper(b.cinsi || '').trim()
      if (c && !knownBreeds.has(c)) {
        knownBreeds.add(c)
        extras.push({ id: c, label: c, breedName: c })
      }
    }
    extras.sort((a, b) => a.label.localeCompare(b.label, 'tr'))
    return [...COSTUME_TYPES, ...extras]
  }, [db.birds])

  // Kümes verilerinden canlı hesaplanan tüm gerçek eşleşme oranları
  const empiricalPairStats = useMemo(() => {
    return listAllEmpiricalPairStats(allBirds)
  }, [allBirds])

  // Erkek ve Dişi Kuş Listeleri (seçili kümes tiklerine göre filtrelenir)
  const males = useMemo(() => {
    const allowed = new Set(maleCoopIds)
    return allBirds
      .filter(b => b.sex === 'M' && !isGone(b) && (coops.length <= 1 || allowed.has(birdCoopId(b, fullDb))))
      .sort(compareBirds)
  }, [allBirds, maleCoopIds, coops.length, fullDb])

  const females = useMemo(() => {
    const allowed = new Set(femaleCoopIds)
    return allBirds
      .filter(b => b.sex === 'F' && !isGone(b) && (coops.length <= 1 || allowed.has(birdCoopId(b, fullDb))))
      .sort(compareBirds)
  }, [allBirds, femaleCoopIds, coops.length, fullDb])

  const male = useMemo(() => byId(allBirds, maleId) || byId(db.birds, maleId), [allBirds, db.birds, maleId])
  const female = useMemo(() => byId(allBirds, femaleId) || byId(db.birds, femaleId), [allBirds, db.birds, femaleId])

  // Efektif Kostüm Tipleri
  const effectiveDamType = useMemo(() => {
    if (female) return manualDamType || detectCostumeType(female)
    return freeDamType
  }, [female, manualDamType, freeDamType])

  const effectiveSireType = useMemo(() => {
    if (male) return manualSireType || detectCostumeType(male)
    return freeSireType
  }, [male, manualSireType, freeSireType])

  // Kostüm, Renk ve Kapak Altı Analizi (iki taraf da seçilmeden analiz çalıştırma)
  const costumeAnalysis = useMemo(() => {
    if (!effectiveDamType || !effectiveSireType) return null
    return analyzeCostumeMating(effectiveDamType, effectiveSireType, female, male, allBirds, statOptions)
  }, [effectiveDamType, effectiveSireType, female, male, allBirds, statOptions])

  // Kapak altını toplamak için kümesinizdeki uygun damızlık kuş önerileri
  const recommendedFixers = useMemo(() => {
    if (!costumeAnalysis?.remedyTip?.recommendedType) return []
    const targetType = costumeAnalysis.remedyTip.recommendedType
    return allBirds.filter(b => {
      if (isGone(b)) return false
      return detectCostumeType(b) === targetType
    }).slice(0, 4)
  }, [allBirds, costumeAnalysis])

  // Akrabalık ve Wright Katsayısı Analizi
  const analysis = useMemo(() => {
    if (!male || !female) return null

    // Wright katsayısı hesabı (tüm kümeslerdeki soy bağları dahil)
    const coeff = relationshipCoefficient(allBirds, male, female)
    const directRel = relationLabel(allBirds, male, female) || relationLabel(allBirds, female, male)
    const commonAncestors = findCommonAncestors(allBirds, male, female)

    // Risk Seviyesi
    let riskLevel = 'safe' // safe | mild | linebreeding | high | severe
    let riskText = 'Temiz Kan / Yabancı Eşleşme'
    let riskDesc = 'İki kuş arasında bilinen ortak ata yok. Hibrit canlılığı (heterozis) yüksek olur; bağışıklık ve dayanıklılık artar.'
    let riskColor = '#16a34a'
    let riskBg = '#dcfce7'

    if (coeff > 0.25) {
      riskLevel = 'severe'
      riskText = 'AŞIRI YAKIN AKRABA (Yüksek Risk)'
      riskDesc = 'Öz kardeş, ana-oğul veya baba-kız derecesinde aşırı yakın eşleşme. Genetik sakatlık, bağışıklık düşüşü, yumurtada ölüm ve kısırlık riski çok yüksektir.'
      riskColor = '#dc2626'
      riskBg = '#fee2e2'
    } else if (coeff > 0.125) {
      riskLevel = 'high'
      riskText = 'Yakın Akraba Eşleşmesi'
      riskDesc = 'Yarı kardeş veya dede-torun derecesinde yakın akrabalık. Belirli özellikleri sabitlemek için tercih edilebilir ancak zayıf yönler de katlanarak çıkabilir.'
      riskColor = '#ea580c'
      riskBg = '#ffedd5'
    } else if (coeff > 0.05) {
      riskLevel = 'linebreeding'
      riskText = 'Çizgi Yetiştiriciliği (Linebreeding / Kan Sabitleme)'
      riskDesc = 'Kuzen veya 2.-3. kuşak ortak ata eşleşmesi. Damızlık kan hattını sabitlemek ve üstün özellikleri korumak için kuşçulukta ideal kabul edilen seviyedir.'
      riskColor = '#ca8a04'
      riskBg = '#fef9c3'
    } else if (coeff > 0.005) {
      riskLevel = 'mild'
      riskText = 'Uzak Akraba'
      riskDesc = 'Çok uzak bir ortak ata mevcut; risk önemsizdir, güvenle eşleştirilebilir.'
      riskColor = '#0284c7'
      riskBg = '#e0f2fe'
    }

    // Mevcut eş durumları
    const maleMates = matesOf(db.pairings, male)
    const femaleMates = matesOf(db.pairings, female)

    return {
      coeff,
      pct: kinshipPct(coeff),
      directRel,
      commonAncestors,
      riskLevel,
      riskText,
      riskDesc,
      riskColor,
      riskBg,
      maleHasMate: maleMates.simdi.length > 0 ? byId(db.birds, mateIdOf(maleMates.simdi[0], male)) : null,
      femaleHasMate: femaleMates.simdi.length > 0 ? byId(db.birds, mateIdOf(femaleMates.simdi[0], female)) : null,
      sharedChicks: sharedOffspring(db.birds, male, female)
    }
  }, [male, female, db.birds, db.pairings])

  const handlePairNow = async () => {
    if (!male || !female) return
    if (!window.confirm(dispTr(`${ringOf(female)} ile ${ringOf(male)} kuşlarını kümeste YENİ EŞ olarak kaydetmek istiyor musunuz?`))) return

    try {
      // Aynı çift daha önce kaydedilmişse YENİ belge açma; mevcut kaydı
      // güncelle. Aksi hâlde her basışta ayrı bir "simdi" kaydı oluşuyor
      // ve tek eş kuralı bozuluyordu.
      const existing = (db.pairings || []).find(
        p => p.maleId === male.id && p.femaleId === female.id
      )
      await onUpsertPairing({
        ...(existing || {}),
        maleId: male.id,
        femaleId: female.id,
        nest: nestInput.trim() || existing?.nest || undefined,
        durum: 'simdi',
        date: existing?.date || todayIso(),
        chickIds: existing?.chickIds || []
      })
      onNotify(dispTr(`${ringOf(female)} × ${ringOf(male)} çifti başarıyla eşleştirildi!`))
    } catch (err) {
      onNotify(dispTr('Eşleştirme başarısız: ') + (err.message || err), 'err')
    }
  }

  // Kostüm & Kapak Altı Islah Bölümü Renderı
  const renderCostumeSection = (isFreeMode = false) => {
    const c = costumeAnalysis
    if (!c) {
      return (
        <div className="muted" style={{ fontSize: 12.5, padding: '8px 0' }}>
          {dispTr('Analizi görmek için yukarıdan hem anne hem baba için kuş veya kostüm/renk tipi seçiniz.')}
        </div>
      )
    }
    if (!c) return null

    return (
      <div style={{ marginTop: isFreeMode ? 0 : 20 }}>
        {/* 1. KÜMES ISLAH KURALI BİLGİ KUTUSU */}
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 10,
            background: c.lineStatus === 'warning' ? '#fee2e2' : (c.lineStatus === 'valid' ? '#dcfce7' : '#e0f2fe'),
            border: `1.5px solid ${c.lineBadgeColor}`,
            marginBottom: 16
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, marginBottom: 4 }}>
            <span style={{ fontWeight: 800, fontSize: 13, color: c.lineBadgeColor }}>
              {dispTr(c.lineTitle)}
            </span>
            <span className="tag" style={{ background: c.lineBadgeColor, color: '#fff', fontSize: 10, fontWeight: 700 }}>
              {dispTr(c.lineStatus === 'warning' ? 'KURAL İHLALİ' : 'ISLAH DİSİPLİNİ')}
            </span>
          </div>
          <p style={{ margin: 0, fontSize: 12.5, color: '#1f2937', lineHeight: 1.45 }}>
            {dispTr(c.lineDesc)}
          </p>
        </div>

        {/* 2. KAPAK ALTI BİLGİ ŞERİDİ (Sadeleştirilmiş) */}
        <div
          style={{
            padding: '8px 12px',
            borderRadius: 8,
            background: c.tailBg,
            border: `1px solid ${c.tailColor}`,
            marginBottom: 14,
            cursor: 'pointer'
          }}
          onClick={() => setShowTailDetail(v => !v)}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: 12.5, fontWeight: 700, color: c.tailColor }}>
              <span>{dispTr('🛡️ Kapak Altı:')}</span>
              <span>{dispTr(c.tailTitle)}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span
                className="tag"
                style={{ fontSize: 11, fontWeight: 700, color: c.tailColor, borderColor: c.tailColor, background: 'transparent' }}
              >
                {dispTr(`Güvenlik: %${c.tailScore}`)}
              </span>
              <span style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 600 }}>
                {dispTr(showTailDetail ? '▲ Gizle' : '▼ Detay')}
              </span>
            </div>
          </div>

          {showTailDetail && (
            <p style={{ margin: '8px 0 0', paddingTop: 8, borderTop: '1px solid rgba(0,0,0,0.08)', fontSize: 12, color: '#1f2937', lineHeight: 1.45 }}>
              {dispTr(c.tailDesc)}
            </p>
          )}
        </div>

        {/* 3. TAHMİNİ / GERÇEK YAVRU KIYAFET DAĞILIMI */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
            <h4 style={{ margin: 0, fontSize: 14 }}>
              {dispTr(c.isEmpirical ? '📊 Kümesinizdeki Gerçek Yavru Dağılımı' : '🐣 Tahmini Yavru Kıyafet & Desen Dağılımı')}
            </h4>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span
                className="tag"
                style={{
                  background: c.isEmpirical ? '#10b98122' : '#38bdf822',
                  color: c.isEmpirical ? '#10b981' : '#38bdf8',
                  border: `1px solid ${c.isEmpirical ? '#10b981' : '#38bdf8'}`,
                  fontWeight: 800,
                  fontSize: 11
                }}
              >
                {dispTr(c.isEmpirical
                  ? `✅ Canlı Kümes Verisi (${c.empiricalCount} Yavru)`
                  : '🧬 Teorik Tahmin (Seçili Kriterlerde Yavru Kaydı Yok)')}
              </span>
              {empiricalPairStats.length > 0 && (
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => setShowEmpiricalList(v => !v)}
                  style={{ fontSize: 11, padding: '4px 10px' }}
                >
                  {dispTr(showEmpiricalList
                    ? '▲ Gerçek Oranlar Tablosunu Gizle'
                    : `📊 Kümes Oranları (${empiricalPairStats.length} Çift)`)}
                </button>
              )}
            </div>
          </div>

          {/* Hesaplama Kriteri Tikleri */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '8px 14px',
              padding: '10px 12px',
              marginBottom: 10,
              borderRadius: 10,
              background: 'var(--panel-2)',
              border: '1px solid var(--line)',
              alignItems: 'center'
            }}
          >
            <span style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--muted)' }}>
              {dispTr('Hesaba Katılanlar:')}
            </span>
            {[
              { key: 'useParents', label: 'Anne-Baba Cinsi (1. Kuşak)' },
              { key: 'useAncestry', label: 'Soy / Dede-Nine (2. Kuşak)' },
              { key: 'useSiblings', label: 'Kardeşleri Dahil Et' },
              { key: 'useSharedChicks', label: 'Bu Çiftin Önceki Yavruları' }
            ].map(opt => (
              <label
                key={opt.key}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                  color: 'var(--text)',
                  userSelect: 'none'
                }}
              >
                <input
                  type="checkbox"
                  checked={!!statOptions[opt.key]}
                  onChange={e => setStatOptions(prev => ({ ...prev, [opt.key]: e.target.checked }))}
                  style={{ width: 15, height: 15, cursor: 'pointer', accentColor: 'var(--accent)' }}
                />
                <span>{dispTr(opt.label)}</span>
              </label>
            ))}
          </div>

          {/* Aktif Veri Kaynakları ve Soy/Kardeş Notları */}
          {(c.empiricalSources?.length > 0 || c.ancestryNotes?.length > 0) && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                marginBottom: 10,
                padding: '9px 12px',
                borderRadius: 10,
                background: 'var(--panel-2)',
                border: '1px dashed var(--line)'
              }}
            >
              {c.empiricalSources?.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--muted)' }}>
                    {dispTr('Veri Kaynakları & Çıkan Yavrular:')}
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {c.empiricalSources.map(src => {
                      const summaryText = (src.breakdown || [])
                        .map(item => `${item.count} ${item.label}`)
                        .join(', ')
                      return (
                        <span
                          key={src.key}
                          className="tag"
                          style={{ fontSize: 11, background: '#10b98118', color: '#10b981', border: '1px solid #10b98144' }}
                        >
                          {dispTr(`${src.label} (${src.total}): ${summaryText}`)}
                        </span>
                      )
                    })}
                  </div>
                </div>
              )}
              {c.ancestryNotes?.length > 0 && (
                <div style={{ fontSize: 11.5, color: 'var(--muted)', lineHeight: 1.45 }}>
                  {c.ancestryNotes.map((note, idx) => (
                    <div key={idx}>• {dispTr(note)}</div>
                  ))}
                </div>
              )}
            </div>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 10 }}>
            {c.offspring.map((item, idx) => (
              <div
                key={idx}
                style={{
                  padding: '12px 14px',
                  background: 'var(--panel-2)',
                  border: c.isEmpirical ? '1.5px solid #10b98144' : '1px solid var(--line)',
                  borderRadius: 10,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 13, color: 'var(--text)' }}>
                    <BreedIcon cinsi={item.label} size={18} />
                    <span>{dispTr(item.label)}</span>
                  </span>
                  <span
                    className="tag"
                    style={{
                      background: c.isEmpirical ? '#10b981' : 'var(--accent)',
                      color: c.isEmpirical ? '#fff' : 'var(--on-accent)',
                      fontWeight: 800,
                      fontSize: 11,
                      flexShrink: 0
                    }}
                  >
                    {dispTr(item.badge)}
                  </span>
                </div>
                <div className="muted" style={{ fontSize: 12, lineHeight: 1.4 }}>
                  {dispTr(item.desc)}
                </div>
              </div>
            ))}
          </div>

          {showEmpiricalList && empiricalPairStats.length > 0 && (
            <div
              style={{
                marginTop: 12,
                padding: '12px 14px',
                background: 'var(--panel-2)',
                border: '1px solid var(--line)',
                borderRadius: 10
              }}
            >
              <div style={{ fontWeight: 800, fontSize: 12.5, marginBottom: 8, color: 'var(--text)' }}>
                {dispTr('📋 Kümesinizdeki Tüm Gerçek Eşleşme Oranları (Yeni Yavru Ekledikçe Otomatik Güncellenir)')}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 280, overflowY: 'auto' }}>
                {empiricalPairStats.map(pair => (
                  <button
                    key={pair.pairKey}
                    type="button"
                    onClick={() => {
                      setFemaleId('')
                      setMaleId('')
                      setManualDamType('')
                      setManualSireType('')
                      setFreeDamType(pair.breedA)
                      setFreeSireType(pair.breedB)
                    }}
                    style={{
                      textAlign: 'left',
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: '1px solid var(--line)',
                      background: 'var(--panel)',
                      color: 'var(--text)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      fontSize: 12
                    }}
                  >
                    <span style={{ fontWeight: 800 }}>
                      {dispTr(`${pair.breedA} × ${pair.breedB}`)}{' '}
                      <span className="muted" style={{ fontWeight: 600 }}>({pair.total} yavru)</span>
                    </span>
                    <span style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {pair.breakdown.map(b => (
                        <span
                          key={b.label}
                          className="tag"
                          style={{ fontSize: 11, background: '#10b98118', color: '#10b981', border: '1px solid #10b98144' }}
                        >
                          {dispTr(`${b.label}: %${b.pct} (${b.count})`)}
                        </span>
                      ))}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 4. DAMIZLIK ISLAH & KAPAK ALTI KURTARMA TAVSİYESİ (Varsa) */}
        {c.remedyTip && (
          <div
            style={{
              padding: '14px 16px',
              borderRadius: 10,
              background: '#fef3c7',
              border: '1.5px dashed #d97706',
              marginBottom: 16
            }}
          >
            <div style={{ fontWeight: 800, fontSize: 13, color: '#b45309', marginBottom: 6 }}>
              {dispTr(c.remedyTip.title)}
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: '#78350f', lineHeight: 1.5 }}>
              {dispTr(c.remedyTip.text)}
            </p>

            {/* Kümesinizdeki Uygun Damızlık Önerileri */}
            {recommendedFixers.length > 0 && (
              <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid #fde68a' }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#92400e', textTransform: 'uppercase' }}>
                  {dispTr('🕊️ Kümesinizden Önerilen Düz Renk Frenleyici Kuşlar:')}
                </span>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                  {recommendedFixers.map(fb => (
                    <div
                      key={fb.id}
                      style={{
                        padding: '4px 10px',
                        background: '#fff',
                        borderRadius: 6,
                        border: '1px solid #d97706',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        fontSize: 12
                      }}
                    >
                      <Ring text={ringOf(fb)} />
                      <span style={{ fontWeight: 600 }}>{dispTr(`${fb.name || ''} (${fb.sex === 'M' ? '♂ Erkek' : '♀ Dişi'})`)}</span>
                      <button
                        type="button"
                        className="btn small"
                        style={{ padding: '2px 8px', fontSize: 10.5 }}
                        onClick={() => {
                          if (fb.sex === 'M') setMaleId(fb.id)
                          else setFemaleId(fb.id)
                          onNotify(dispTr(`${ringOf(fb)} damızlık olarak seçildi!`))
                        }}
                      >
                        {dispTr('Seç')}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="mating-simulator-page">
      {!hideHeader && (
        <div className="page-header" style={{ marginBottom: 16 }}>
          <div>
            <h2>{dispTr('Sanal Eşleştirme & Islah Simülatörü')}</h2>
            <p className="muted" style={{ margin: '4px 0 0' }}>
              {dispTr('Damızlık eşleşmesi, kan akrabalığı, renk kalıtımı ve kapak altı desen analizi')}
            </p>
          </div>
        </div>
      )}

      {/* Kuş Seçim Alanı */}
      <div className="panel" style={{ marginBottom: 20, padding: 18 }}>
        <div className="sim-selector-wrap">
          {/* Dişi Seçimi - ÖNCE ANNE */}
          <div className="sim-select-col">
            <label style={{ display: 'block', fontWeight: 700, marginBottom: 6 }}>
              {dispTr('DİŞİ KUŞ (ANNE ADAYI)')}
            </label>
            {coops.length > 1 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                {coops.map(cp => {
                  const checked = femaleCoopIds.includes(cp.id)
                  return (
                    <label
                      key={cp.id}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        padding: '3px 8px',
                        borderRadius: 6,
                        fontSize: 11.5,
                        fontWeight: 700,
                        cursor: 'pointer',
                        border: `1px solid ${checked ? 'var(--accent)' : 'var(--line)'}`,
                        background: checked ? 'var(--accent-soft, rgba(99,102,241,0.14))' : 'var(--panel-2)',
                        color: checked ? 'var(--text)' : 'var(--muted)',
                        userSelect: 'none'
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCoopSelection(setFemaleCoopIds, cp.id)}
                        style={{ width: 13, height: 13, cursor: 'pointer', accentColor: 'var(--accent)' }}
                      />
                      <span>{dispTr(cp.name)}</span>
                    </label>
                  )
                })}
              </div>
            )}
            <BirdPicker
              birds={females}
              value={femaleId}
              onChange={id => {
                setFemaleId(id)
                setManualDamType('')
              }}
              coops={femaleCoopIds.length > 1 ? coops.filter(c => femaleCoopIds.includes(c.id)) : null}
              coopIdOf={femaleCoopIds.length > 1 ? (b => birdCoopId(b, fullDb)) : null}
              defaultCoopId=""
              title="Dişi Kuş (Anne Adayı) Seç"
              placeholder={dispTr(`-- DİŞİ KUŞ SEÇİNİZ (${females.length}) --`)}
              clearLabel={dispTr('— Seçimi Temizle —')}
            />

            {/* Kostüm Tipi Seçimi / Düzenlemesi */}
            <div style={{ marginTop: 8 }}>
              <label style={{ fontSize: 11, color: 'var(--muted)', display: 'block', marginBottom: 2 }}>
                {dispTr('Kostüm / Renk Tipi:')}
              </label>
              <select
                value={effectiveDamType}
                onChange={e => {
                  if (female) setManualDamType(e.target.value)
                  else setFreeDamType(e.target.value)
                }}
                style={{ width: '100%', fontSize: 12, padding: '6px 8px' }}
              >
                <option value="">{dispTr('-- Seçiniz --')}</option>
                {costumeAndBreedOptions.map(ct => (
                  <option key={ct.id} value={ct.id}>{dispTr(ct.label)}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="sim-cross-badge">
            ×
          </div>

          {/* Erkek Seçimi - SONRA BABA */}
          <div className="sim-select-col">
            <label style={{ display: 'block', fontWeight: 700, marginBottom: 6 }}>
              {dispTr('ERKEK KUŞ (BABA ADAYI)')}
            </label>
            {coops.length > 1 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                {coops.map(cp => {
                  const checked = maleCoopIds.includes(cp.id)
                  return (
                    <label
                      key={cp.id}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        padding: '3px 8px',
                        borderRadius: 6,
                        fontSize: 11.5,
                        fontWeight: 700,
                        cursor: 'pointer',
                        border: `1px solid ${checked ? 'var(--accent)' : 'var(--line)'}`,
                        background: checked ? 'var(--accent-soft, rgba(99,102,241,0.14))' : 'var(--panel-2)',
                        color: checked ? 'var(--text)' : 'var(--muted)',
                        userSelect: 'none'
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCoopSelection(setMaleCoopIds, cp.id)}
                        style={{ width: 13, height: 13, cursor: 'pointer', accentColor: 'var(--accent)' }}
                      />
                      <span>{dispTr(cp.name)}</span>
                    </label>
                  )
                })}
              </div>
            )}
            <BirdPicker
              birds={males}
              value={maleId}
              onChange={id => {
                setMaleId(id)
                setManualSireType('')
              }}
              coops={maleCoopIds.length > 1 ? coops.filter(c => maleCoopIds.includes(c.id)) : null}
              coopIdOf={maleCoopIds.length > 1 ? (b => birdCoopId(b, fullDb)) : null}
              defaultCoopId=""
              title="Erkek Kuş (Baba Adayı) Seç"
              placeholder={dispTr(`-- ERKEK KUŞ SEÇİNİZ (${males.length}) --`)}
              clearLabel={dispTr('— Seçimi Temizle —')}
            />

            {/* Kostüm Tipi Seçimi / Düzenlemesi */}
            <div style={{ marginTop: 8 }}>
              <label style={{ fontSize: 11, color: 'var(--muted)', display: 'block', marginBottom: 2 }}>
                {dispTr('Kostüm / Renk Tipi:')}
              </label>
              <select
                value={effectiveSireType}
                onChange={e => {
                  if (male) setManualSireType(e.target.value)
                  else setFreeSireType(e.target.value)
                }}
                style={{ width: '100%', fontSize: 12, padding: '6px 8px' }}
              >
                <option value="">{dispTr('-- Seçiniz --')}</option>
                {costumeAndBreedOptions.map(ct => (
                  <option key={ct.id} value={ct.id}>{dispTr(ct.label)}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Kuşlar Seçilmediğinde: Serbest Kostüm Laboratuvarı */}
      {(!male || !female) && (
        <div className="panel" style={{ padding: 24, marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12, borderBottom: '1px solid var(--line)', paddingBottom: 10 }}>
            <span style={{ fontSize: 24 }}>🎨</span>
            <div>
              <h3 style={{ margin: 0, fontSize: 16 }}>{dispTr('Hızlı Kostüm & Kapak Altı Laboratuvarı (Önizleme)')}</h3>
              <p className="muted" style={{ margin: 0, fontSize: 12 }}>
                {dispTr('Yukarıdan iki kostüm tipi seçerek eşleşme sonucunu ve kapak altı riskini anında görebilirsiniz')}
              </p>
            </div>
          </div>

          {renderCostumeSection(true)}

          <div style={{ marginTop: 16, padding: '12px 14px', background: 'var(--panel-2)', borderRadius: 8, fontSize: 12, color: 'var(--muted)', textAlign: 'center' }}>
            {dispTr('💡 Kendi kümesinizdeki kayıtlı kuşların soy akrabalığını ve geçmişini incelemek için yukarıdaki kutulardan Dişi ve Erkek kuşunuzu seçebilirsiniz.')}
          </div>
        </div>
      )}

      {/* Simülasyon Sonuç Kartı (Her iki kuş seçildiğinde) */}
      {male && female && analysis && (
        <div>
          <div className="panel" style={{ marginBottom: 20 }}>
            {/* Karşılaştırma Kartı */}
            <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
              {/* Dişi Kartı - ÖNCE ANNE ADAYI */}
              <div
                style={{ flex: 1, minWidth: 240, padding: 14, background: 'var(--panel-2)', borderRadius: 8, cursor: 'pointer' }}
                onClick={() => onOpenBird(female.id)}
                title="Kuş detayına git"
              >
                <div className="muted" style={{ fontSize: 11, marginBottom: 4 }}>{dispTr('ANNE ADAYI (DİŞİ)')}</div>
                <div style={{ fontSize: 17, fontWeight: 700 }}>
                  <Ring text={ringOf(female)} /> {female.name && female.name !== ringOf(female) ? dispTr(`· ${female.name}`) : ''}
                </div>
                <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                  {dispTr(female.cinsi || 'Irk Belirtilmedi')} · {dispTr(female.color || 'Renk Belirtilmedi')}
                </div>
                <div style={{ marginTop: 6 }}>
                  <span className="tag" style={{ background: 'var(--panel)', border: '1px solid var(--line)', fontSize: 11, fontWeight: 700 }}>
                    {dispTr(`🏷️ Kostüm: ${COSTUME_TYPES.find(c => c.id === effectiveDamType)?.label.split('(')[0].trim()}`)}
                  </span>
                </div>
                {female.line && <div style={{ fontSize: 12, marginTop: 4 }}>{dispTr(`Hat / Soy: ${female.line}`)}</div>}
                {analysis.femaleHasMate && (
                  <div className="tag muted" style={{ marginTop: 8 }}>
                    {dispTr(`⚠️ Şu an eşli: ${ringOf(analysis.femaleHasMate)}`)}
                  </div>
                )}
              </div>

              {/* Erkek Kartı - SONRA BABA ADAYI */}
              <div
                style={{ flex: 1, minWidth: 240, padding: 14, background: 'var(--panel-2)', borderRadius: 8, cursor: 'pointer' }}
                onClick={() => onOpenBird(male.id)}
                title="Kuş detayına git"
              >
                <div className="muted" style={{ fontSize: 11, marginBottom: 4 }}>{dispTr('BABA ADAYI (ERKEK)')}</div>
                <div style={{ fontSize: 17, fontWeight: 700 }}>
                  <Ring text={ringOf(male)} /> {male.name && male.name !== ringOf(male) ? dispTr(`· ${male.name}`) : ''}
                </div>
                <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                  {dispTr(male.cinsi || 'Irk Belirtilmedi')} · {dispTr(male.color || 'Renk Belirtilmedi')}
                </div>
                <div style={{ marginTop: 6 }}>
                  <span className="tag" style={{ background: 'var(--panel)', border: '1px solid var(--line)', fontSize: 11, fontWeight: 700 }}>
                    {dispTr(`🏷️ Kostüm: ${COSTUME_TYPES.find(c => c.id === effectiveSireType)?.label.split('(')[0].trim()}`)}
                  </span>
                </div>
                {male.line && <div style={{ fontSize: 12, marginTop: 4 }}>{dispTr(`Hat / Soy: ${male.line}`)}</div>}
                {analysis.maleHasMate && (
                  <div className="tag muted" style={{ marginTop: 8 }}>
                    {dispTr(`⚠️ Şu an eşli: ${ringOf(analysis.maleHasMate)}`)}
                  </div>
                )}
              </div>
            </div>

            {/* Analiz Sekmeleri Seçici */}
            <div
              style={{
                display: 'flex',
                gap: 8,
                marginTop: 20,
                marginBottom: 16,
                borderBottom: '1px solid var(--line)',
                paddingBottom: 10,
                flexWrap: 'wrap'
              }}
            >
              <button
                type="button"
                className={`btn small ${simTab === 'all' ? 'primary' : ''}`}
                onClick={() => setSimTab('all')}
              >
                {dispTr('✨ Birleşik Görünüm (Akrabalık + Kostüm)')}
              </button>
              <button
                type="button"
                className={`btn small ${simTab === 'costume' ? 'primary' : ''}`}
                onClick={() => setSimTab('costume')}
              >
                {dispTr('🎨 Kostüm, Renk & Kapak Altı Motoru')}
              </button>
              <button
                type="button"
                className={`btn small ${simTab === 'kinship' ? 'primary' : ''}`}
                onClick={() => setSimTab('kinship')}
              >
                {dispTr('🧬 Soy & Akrabalık Analizi')}
              </button>
            </div>

            {/* KOSTÜM & KAPAK ALTI BÖLÜMÜ */}
            {(simTab === 'all' || simTab === 'costume') && (
              <div style={{ marginBottom: simTab === 'all' ? 24 : 0 }}>
                {simTab === 'all' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                    <span style={{ fontSize: 18 }}>🎨</span>
                    <h4 style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>{dispTr('1. KOSTÜM & KAPAK ALTI ISLAH ANALİZİ')}</h4>
                  </div>
                )}
                {renderCostumeSection(false)}
              </div>
            )}

            {/* SOY & AKRABALIK BÖLÜMÜ */}
            {(simTab === 'all' || simTab === 'kinship') && (
              <div>
                {simTab === 'all' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 24, marginBottom: 12, borderTop: '1px solid var(--line)', paddingTop: 18 }}>
                    <span style={{ fontSize: 18 }}>🧬</span>
                    <h4 style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>{dispTr('2. SOY YAKINLIĞI & AKRABALIK ANALİZİ')}</h4>
                  </div>
                )}

                {/* Kan Yakınlığı ve Risk Skoru Paneli */}
                <div
                  style={{
                    padding: 16,
                    borderRadius: 8,
                    background: analysis.riskBg,
                    border: `1px solid ${analysis.riskColor}`
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: analysis.riskColor, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                        {dispTr('AKRABALIK DERECESİ & RİSK ANALİZİ')}
                      </div>
                      <div style={{ fontSize: 20, fontWeight: 800, color: analysis.riskColor, marginTop: 2 }}>
                        {dispTr(analysis.riskText)}
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 28, fontWeight: 900, color: analysis.riskColor }}>
                        {dispTr(analysis.pct)}
                      </div>
                      <div style={{ fontSize: 11, color: analysis.riskColor }}>{dispTr('Akrabalık Katsayısı')}</div>
                    </div>
                  </div>

                  <p style={{ margin: '10px 0 0', fontSize: 14, color: '#1f2937', lineHeight: 1.5 }}>
                    {dispTr(analysis.riskDesc)}
                  </p>

                  {analysis.directRel && (
                    <div style={{ marginTop: 10, fontWeight: 700, color: analysis.riskColor }}>
                      {dispTr('📌 Doğrudan Bağlantı: Bu iki kuş birbirinin ')}<u>{dispTr(analysis.directRel)}</u>{dispTr(' konumundadır.')}
                    </div>
                  )}

                  {analysis.sharedChicks.length > 0 && (
                    <div style={{ marginTop: 10, fontSize: 13, color: '#166534', background: '#dcfce7', padding: '6px 10px', borderRadius: 6, fontWeight: 600 }}>
                      {dispTr(`🕊️ Bu çiftin daha önce kayıtlı ${analysis.sharedChicks.length} ortak yavrusu bulunmaktadır (eski/mevcut eş).`)}
                    </div>
                  )}
                </div>

                {/* Ortak Atalar */}
                <div style={{ marginTop: 20 }}>
                  <h4 style={{ margin: '0 0 10px' }}>
                    {dispTr(`Ortak Atalar (${analysis.commonAncestors.length})`)}
                  </h4>

                  {analysis.commonAncestors.length === 0 ? (
                    <p className="muted" style={{ fontSize: 13 }}>
                      {dispTr('Kayıtlı soy ağacında her iki kuşun da paylaştığı ortak bir ata bulunmamaktadır (Temiz soy eşleşmesi).')}
                    </p>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 10 }}>
                      {analysis.commonAncestors.map((ca, idx) => (
                        <div
                          key={idx}
                          style={{
                            padding: 10,
                            background: 'var(--panel-2)',
                            borderRadius: 6,
                            border: '1px solid var(--line)',
                            cursor: 'pointer'
                          }}
                          onClick={() => onOpenBird(ca.bird.id)}
                        >
                          <div style={{ fontWeight: 700 }}>
                            <Ring text={ringOf(ca.bird)} /> {ca.bird.name && ca.bird.name !== ringOf(ca.bird) ? dispTr(`· ${ca.bird.name}`) : ''}
                          </div>
                          <div className="muted" style={{ fontSize: 11, marginTop: 4 }}>
                            <div>{dispTr(`Baba tarafında: ${ca.genA}. Kuşak (${ca.pathA || 'Doğrudan'})`)}</div>
                            <div>{dispTr(`Anne tarafında: ${ca.genB}. Kuşak (${ca.pathB || 'Doğrudan'})`)}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Tahmini Yavru Özellikleri */}
                <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--line)' }}>
                  <h4 style={{ margin: '0 0 8px' }}>{dispTr('Tahmini Yavru Soy Bileşimi')}</h4>
                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    <span className="tag" style={{ padding: '6px 12px' }}>
                      {dispTr(`Irk Karışımı: %50 ${male.cinsi || 'Bilinmeyen'} + %50 ${female.cinsi || 'Bilinmeyen'}`)}
                    </span>
                    {male.line && (
                      <span className="tag" style={{ padding: '6px 12px' }}>
                        {dispTr(`Baba Hattı: ${male.line}`)}
                      </span>
                    )}
                    {female.line && (
                      <span className="tag" style={{ padding: '6px 12px' }}>
                        {dispTr(`Anne Hattı: ${female.line}`)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Doğrudan Eşleştirme Alanı */}
            <div
              style={{
                marginTop: 24,
                padding: 16,
                background: 'var(--panel-2)',
                borderRadius: 8,
                display: 'flex',
                gap: 12,
                alignItems: 'center',
                flexWrap: 'wrap'
              }}
            >
              <div style={{ flex: 1, minWidth: 200 }}>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>
                  {dispTr('Folluk / Yuvalık No (Opsiyonel)')}
                </label>
                <input
                  type="text"
                  placeholder={dispTr('Örn: Folluk 1, Yuva 3...')}
                  value={nestInput}
                  onChange={e => setNestInput(e.target.value)}
                  style={{ width: '100%' }}
                />
              </div>

              <div style={{ alignSelf: 'flex-end' }}>
                <button
                  className="btn primary"
                  style={{ padding: '10px 20px', fontWeight: 700 }}
                  onClick={handlePairNow}
                >
                  {dispTr('❤️ Bu Çifti Kümeste Eşleştir')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
