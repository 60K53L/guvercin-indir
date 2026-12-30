import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { applyTheme } from './themes.js'
import { uid, ringOf, sortTr, isFormer, DURUM_ESKI, SEX, statusLabel, setGlobalCodeColors, dispTr, getAffectedFamilyBirdsForNest, currentMateIdOf, trUpper, isDualCode, isEmptySlotKlips, isGone, trSearch, isKactiPending, kactiRemainingLabel, kactiRemainingHours } from './lib.js'
import BirdList from './components/BirdList.jsx'
import BirdForm from './components/BirdForm.jsx'
import BirdDetail from './components/BirdDetail.jsx'
import Backup from './components/Backup.jsx'
import AuthScreen from './components/AuthScreen.jsx'
import SetupScreen from './components/SetupScreen.jsx'
import PhotoViewer, { isPhotoOpen, closePhoto } from './components/PhotoViewer.jsx'
import { Capacitor } from '@capacitor/core'
import { App as CapApp } from '@capacitor/app'
import Medications from './components/Medications.jsx'
import Incubation from './components/Incubation.jsx'
import TreatmentBoard from './components/TreatmentBoard.jsx'
import Coop3DPlanner from './components/Coop3DPlanner.jsx'
import ActivityLogModal from './components/ActivityLogModal.jsx'
import { emptyDb, normalizeBird } from './schema.js'
import { initNotificationChannel, syncClutchNotifications } from './notifications.js'
import { recordActivity, recordSessionLogin, getAllActivities, clearActivities } from './activityLog.js'
import UpdateModal from './components/UpdateModal.jsx'
import VersionHistoryModal from './components/VersionHistoryModal.jsx'
import CoopPicker from './components/CoopPicker.jsx'
import { ALL_COOPS, birdCoopId, coopList, coopStats, fallbackCoopId, scopeDb, withCoopCinsi, sortCinsi, isCifthaneCoop, resolveBirdCoopId, isConflictingCrossCoopFoster } from './coops.js'
import { notifyAppReady, checkForUpdate, rememberDismissedUpdate } from './updater.js'
import { APP_VERSION } from './version.js'

/**
 * Bir nesneden yalnızca ARAYÜZDE hesaplanan alanları çıkarır.
 *
 * Liste görünümleri kayıtlara `male`, `female`, `tl` (kuluçka) ve `bird`,
 * `days` (tedavi) gibi türetilmiş alanlar ekliyor. Bunlar kayda geri
 * sızarsa Firestore belgesini şişirir ve kuşun BAYAT bir kopyasını
 * saklar; ayrıca iç içe `undefined` değer yazımı reddettirebilir.
 */
const withoutComputed = (obj, keys) => {
  const out = { ...obj }
  for (const k of keys) delete out[k]
  return out
}

export default function App() {
  const [configured] = useState(() => !!api.configured)

  // oturum durumu
  const [auth, setAuth] = useState({ signedIn: false, email: '', ready: false })
  const [db, setDb] = useState(emptyDb())
  const dbRef = useRef(db)
  dbRef.current = db

  const [view, setView] = useState('list')
  const [openId, setOpenId] = useState(null)
  const [birdHistory, setBirdHistory] = useState([])
  const [editing, setEditing] = useState(null)
  const [toast, setToast] = useState(null)
  const [showActivityLog, setShowActivityLog] = useState(false)
  const [activityTick, setActivityTick] = useState(0)
  const [showExitModal, setShowExitModal] = useState(false)
  const [showLogoutModal, setShowLogoutModal] = useState(false)
  const [pendingUpdate, setPendingUpdate] = useState(null)
  const [showVersionModal, setShowVersionModal] = useState(false)

  /**
   * Aktif kümes: cihaz bazlı görünüm tercihi.
   * null → henüz seçilmedi (ilk kümes otomatik seçilir)
   * ''   → kullanıcı bilinçli olarak "Tümü" dedi
   */
  const [activeCoopId, setActiveCoopId] = useState(() => {
    try {
      const saved = localStorage.getItem('guvercin:active_coop')
      return saved === null ? null : saved
    } catch {
      return null
    }
  })

  const navStateRef = useRef({ view, openId, birdHistory, editing, showActivityLog, showExitModal })
  navStateRef.current = { view, openId, birdHistory, editing, showActivityLog, showExitModal }

  // Mobil alt menünün yüksekliğini (.bottom-nav) CSS değişkenine yazar.
  // Pencere (modal) bu değeri alt boşluğa ekleyerek alt menünün altına
  // taşmaz (eski 100vh hesabı menüyü dikkate almıyordu). Masaüstünde menü
  // gizlidir → offsetHeight 0 → değişken 0 kalır, davranış aynıdır.
  const bottomNavRef = useRef(null)
  useEffect(() => {
    const el = bottomNavRef.current
    if (!el) return
    const apply = () => {
      document.documentElement.style.setProperty('--nav-h', `${el.offsetHeight || 0}px`)
    }
    apply()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(apply)
    ro.observe(el)
    return () => ro.disconnect()
  }, [auth.ready, auth.signedIn])

  // OTA Canlı Kod Güncelleme denetimi
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    notifyAppReady()

    const timer = setTimeout(async () => {
      try {
        const res = await checkForUpdate()
        if (res.hasUpdate && res.update) {
          setPendingUpdate(res.update)
        }
      } catch (err) {
        console.warn('Otomatik güncelleme denetimi hatası:', err)
      }
    }, 1500)

    return () => clearTimeout(timer)
  }, [])

  // Android donanım / kaydırma geri tuşu yönetimi
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return

    let subHandle = null
    CapApp.addListener('backButton', () => {
      // 1. Fotoğraf tam ekran açıksa kapat
      if (isPhotoOpen()) {
        closePhoto()
        return
      }

      // 2. Çıkış onay penceresi ekrandaysa geri tuşu pencereyi kapatır;
      // uygulamadan çıkış yalnızca penceredeki onay düğmesiyle yapılır.
      if (navStateRef.current.showExitModal) {
        setShowExitModal(false)
        return
      }

      // 3. Açık bir klips/kuş picker veya dropdown varsa Escape ile kapat
      const openPicker = document.querySelector('.picker-backdrop') || document.querySelector('.code-picker-overlay')
      if (openPicker) {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
        return
      }

      // 4. Açık bir dialog/modal (overlay) varsa (çıkış modalı hariç) kapat
      const openModal = document.querySelector('.overlay:not(.exit-modal-overlay)')
      if (openModal) {
        const closeBtn = openModal.querySelector('.modal-head button.x, button.x, .btn-close')
        if (closeBtn) {
          closeBtn.click()
          return
        }
        openModal.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
        return
      }

      const state = navStateRef.current

      // 5. Kuş formu açıksa formu kapat
      if (state.editing) {
        setEditing(null)
        return
      }

      // 6. İşlem geçmişi modalı açıksa kapat
      if (state.showActivityLog) {
        setShowActivityLog(false)
        return
      }

      // 7. Kuş profil kartı açıksa: geçmiş varsa önceki kuşa, yoksa listeye dön
      if (state.openId) {
        if (state.birdHistory && state.birdHistory.length > 0) {
          goBackBird()
        } else {
          closeBird()
        }
        return
      }

      // 8. Farklı sekmedeyse ana sekmeye (Kuşlar) dön
      if (state.view !== 'list') {
        setView('list')
        return
      }

      // 9. Ana ekranda ve geri gidecek yer kalmadıysa -> Çıkış teyidi sor
      setShowExitModal(true)
    }).then(h => {
      subHandle = h
    }).catch(() => {})

    return () => {
      if (subHandle && typeof subHandle.remove === 'function') {
        subHandle.remove()
      }
    }
  }, [])

  useEffect(() => {
    const handler = () => setActivityTick(t => t + 1)
    window.addEventListener('guvercin:activity', handler)
    window.addEventListener('guvercin:activity_clear', handler)
    return () => {
      window.removeEventListener('guvercin:activity', handler)
      window.removeEventListener('guvercin:activity_clear', handler)
    }
  }, [])

  const activities = useMemo(() => getAllActivities(db), [db, activityTick])

  // ------------------------------------------------------------- oturum akışı
  useEffect(() => {
    if (!configured) return
    const off = api.onAuth(state => setAuth({ ...state, ready: true }))
    api.authState().then(r => {
      if (r.ok) setAuth({ ...r.data, ready: true })
      else setAuth({ signedIn: false, email: '', ready: true })
    })
    return off
  }, [configured])

  // Oturum / aktiflik ve mobil arka plandan dönüş takibi (son görülme ve giriş logu)
  useEffect(() => {
    if (!configured || !auth.signedIn) return

    const plat = typeof window !== 'undefined' && window.__guvercinPlatform
      ? window.__guvercinPlatform
      : (Capacitor.isNativePlatform() ? 'capacitor' : 'web')

    // İlk açılışta oturum kaydı ve son görülme tazele
    recordSessionLogin(plat, APP_VERSION)
    if (typeof api !== 'undefined' && typeof api.touchMember === 'function') {
      api.touchMember(false)
    }

    const handleActive = () => {
      if (typeof api !== 'undefined' && typeof api.touchMember === 'function') {
        api.touchMember(false)
      }
      recordSessionLogin(plat, APP_VERSION)
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        handleActive()
      }
    }

    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('focus', handleActive)

    let capHandle = null
    if (Capacitor.isNativePlatform()) {
      CapApp.addListener('appStateChange', ({ isActive }) => {
        if (isActive) handleActive()
      }).then(h => { capHandle = h }).catch(() => {})
    }

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('focus', handleActive)
      if (capHandle && typeof capHandle.remove === 'function') {
        capHandle.remove()
      }
    }
  }, [configured, auth.signedIn])

  // Android yerel kuluçka bildirim kanalı ve zamanlanmış alarmlar
  useEffect(() => {
    initNotificationChannel()
  }, [])

  useEffect(() => {
    if (db.clutches && db.clutches.length > 0) {
      syncClutchNotifications(db).catch(() => {})
    }
  }, [db.clutches])

  // ------------------------------------------- gerçek zamanlı veri dinleme
  // Başka cihazda yapılan her değişiklik buraya düşer.
  const [settingsLoaded, setSettingsLoaded] = useState(false)

  useEffect(() => {
    if (!configured || !auth.signedIn) return
    let alive = true
    const off = api.dbSubscribe(part => {
      if (!alive || part.error) return
      if (part.settings) setSettingsLoaded(true)
      setDb(cur => {
        const next = { ...cur }
        const pairingsList = part.pairings || next.pairings || cur.pairings || []
        const activeMatedIds = new Set()
        for (const p of pairingsList) {
          if (!isFormer(p)) {
            if (p.maleId) activeMatedIds.add(p.maleId)
            if (p.femaleId) activeMatedIds.add(p.femaleId)
          }
        }

        if (part.birds) {
          const needsDbUpdate = []
          next.birds = part.birds.map(raw => {
            const norm = normalizeBird(raw)
            const isDamizlik = norm.status === 'damizlik'
            const isMated = activeMatedIds.has(norm.id)
            let updated = norm

            // KESİN KURAL: Damızlık ya da mevcutta eşi olan tüm kuşlar 2 doz aşılandı olarak işaretlenir.
            if (isDamizlik || isMated) {
              if (!norm.asiDose1 || !norm.asiDose2) {
                updated = {
                  ...norm,
                  asiDose1: true,
                  asiDose2: true,
                  asiDose1Date: norm.asiDose1Date || '2026-11-12',
                  asiDose2Date: norm.asiDose2Date || '2026-11-24'
                }
              }
            }

            const vaccineNeedsUpdate = (isDamizlik || isMated) && (!raw.asiDose1 || !raw.asiDose2)
            const feetNeedsUpdate = (raw.leftCode || '') !== (norm.leftCode || '') ||
              (raw.rightCode || '') !== (norm.rightCode || '') ||
              (raw.leftNumber || '') !== (norm.leftNumber || '') ||
              (raw.rightNumber || '') !== (norm.rightNumber || '') ||
              (raw.number || '') !== (norm.number || '')

            if (vaccineNeedsUpdate || feetNeedsUpdate) {
              needsDbUpdate.push(updated)
            }
            return updated
          })

          if (needsDbUpdate.length > 0) {
            setTimeout(() => {
              for (const norm of needsDbUpdate) {
                api.birdPut(norm).catch(e => console.warn('Kuş Firestore aktarım hatası:', e))
              }
            }, 300)
          }
        }
        if (part.pairings) {
          next.pairings = part.pairings

          // Otomatik senkronizasyon: Eşlerden biri satılmış/kaçmış/ölmüşse bulutta da 'eski' yap
          const birdMap = new Map((next.birds || cur.birds || []).map(b => [b.id, b]))
          const needsPairUpdate = part.pairings.filter(p => {
            if (p.durum === 'eski') return false
            const m = p.maleId ? birdMap.get(p.maleId) : null
            const f = p.femaleId ? birdMap.get(p.femaleId) : null
            return !m || isGone(m) || !f || isGone(f)
          })
          if (needsPairUpdate.length > 0) {
            setTimeout(() => {
              for (const p of needsPairUpdate) {
                api.pairingPut({ ...p, durum: 'eski' }).catch(e => console.warn('Çiftleşme Firestore aktarım hatası:', e))
              }
            }, 300)
          }

          // Eşleşmiş olan kuşların aşı durumlarını güncelle:
          const updatedMatedIds = new Set()
          for (const p of part.pairings) {
            if (!isFormer(p)) {
              if (p.maleId) updatedMatedIds.add(p.maleId)
              if (p.femaleId) updatedMatedIds.add(p.femaleId)
            }
          }
          if (next.birds) {
            const pairBirdsToUpdate = []
            next.birds = next.birds.map(b => {
              if ((b.status === 'damizlik' || updatedMatedIds.has(b.id)) && (!b.asiDose1 || !b.asiDose2)) {
                const vBird = {
                  ...b,
                  asiDose1: true,
                  asiDose2: true,
                  asiDose1Date: b.asiDose1Date || '2026-11-12',
                  asiDose2Date: b.asiDose2Date || '2026-11-24'
                }
                pairBirdsToUpdate.push(vBird)
                return vBird
              }
              return b
            })
            if (pairBirdsToUpdate.length > 0) {
              setTimeout(() => {
                for (const pb of pairBirdsToUpdate) {
                  api.birdPut(pb).catch(e => console.warn('Eşli kuş aşı Firestore aktarım hatası:', e))
                }
              }, 300)
            }
          }
        }
        if (part.clutches) next.clutches = part.clutches
        if (part.medications) next.medications = part.medications
        if (part.vaccinations) next.vaccinations = part.vaccinations
        if (part.treatments) next.treatments = part.treatments
        if (part.supplements) next.supplements = part.supplements
        if (part.settings || part.birds) {
          // Başka cihazdan gelen kodlar da hep alfabetik görünsün.
          const s = { ...cur.settings, ...(part.settings || {}) }
          if (!s.rightCodes || !s.rightCodes.length) {
            const birdRightCodes = (next.birds || []).map(b => b.rightCode).filter(Boolean)
            s.rightCodes = sortTr([...new Set(birdRightCodes)])
          }
          if (!s.leftCodes || !s.leftCodes.length) {
            const birdLeftCodes = (next.birds || []).map(b => b.leftCode).filter(Boolean)
            s.leftCodes = sortTr([...new Set(birdLeftCodes)])
          }
          if (!s.codes || !s.codes.length) {
            s.codes = sortTr([...new Set([...(s.rightCodes || []), ...(s.leftCodes || [])])])
          }
          if (Array.isArray(s.dualCodes)) {
            if (!s.dualCodes.some(c => trSearch(c) === trSearch('KIRMIZI-SARI-SİYAH KLİPS') || trSearch(c) === trSearch('KIRMIZI-SARI-SIYAH KLİPS'))) {
              s.dualCodes = sortTr([...s.dualCodes, 'KIRMIZI-SARI-SİYAH KLİPS'])
            }
          }
          if (Array.isArray(s.cinsi)) s.cinsi = sortCinsi(s.cinsi)
          if (s.coopCinsi && typeof s.coopCinsi === 'object') {
            const norm = {}
            for (const [k, v] of Object.entries(s.coopCinsi)) {
              if (Array.isArray(v)) norm[k] = sortCinsi(v)
            }
            s.coopCinsi = norm
          }
          next.settings = s

          const coopsNow = next.settings?.coops || []
          const hasCift = coopsNow.some(c => isCifthaneCoop(c))
          if (hasCift && Array.isArray(next.birds) && next.birds.length) {
            const bMap = new Map(next.birds.map(x => [x.id, x]))
            const fixedForCloud = []
            next.birds = next.birds.map(b => {
              let changed = false
              let copy = b
              const bCoopId = resolveBirdCoopId(copy, coopsNow)
              const bIsCift = isCifthaneCoop(coopsNow.find(c => c.id === bCoopId))

              if (bIsCift && (copy.nestNo || copy.nestNo2)) {
                copy = {
                  ...copy,
                  cifthaneNo: copy.cifthaneNo || copy.nestNo || '',
                  nestNo: '',
                  nestNo2: ''
                }
                changed = true
              } else if (!bIsCift && copy.cifthaneNo) {
                copy = { ...copy, cifthaneNo: '' }
                changed = true
              }

              if (copy.status === 'yavru' && copy.fosterParentId) {
                const fp = bMap.get(copy.fosterParentId)
                if (fp && isConflictingCrossCoopFoster(copy, fp, coopsNow)) {
                  copy = {
                    ...copy,
                    fosterParentId: '',
                    ...(/ALTINDA\s*YAVRU/i.test(copy.name || '') ? { name: '' } : {})
                  }
                  changed = true
                }
              }

              if (changed) fixedForCloud.push(copy)
              return copy
            })
            if (fixedForCloud.length > 0) {
              setTimeout(() => {
                for (const fb of fixedForCloud) {
                  api.birdPut(fb).catch(e => console.warn('Kuş yuvalık/bakıcı Firestore aktarım hatası:', e))
                }
              }, 300)
            }
          }
        }
        return next
      })
    })
    return () => { alive = false; off() }
  }, [configured, auth.signedIn])

  const notify = useCallback((text, kind = 'ok') => {
    setToast({ text, kind })
    setTimeout(() => setToast(null), 2400)
  }, [])

  // --------------------------------------------------------------- yazma işlemleri
  // Dikkat: her işlem YALNIZCA kendi belgesini yazar. Tüm veritabanını
  // göndermiyoruz; yoksa iki kişi aynı anda çalışınca birbirinin kaydını
  // silerdi.

  /** Görünümü hemen güncelle, sonra buluta yaz. */
  const apply = useCallback(next => {
    dbRef.current = next
    setDb(next)
  }, [])

  // ÖNEMLİ: upsertPairing, upsertBird'dan ÖNCE tanımlanmalı. Ters sırada
  // olursa bağımlılık dizisi okunurken "before initialization" hatası verir
  // ve uygulama beyaz ekranda açılır.
  /**
 * Çiftleşme kaydı yazar.
 *
 * TEK EŞ KURALI: Bir kuşun aynı anda yalnızca bir "simdi" eşi olabilir.
 * Yeni bir mevcut eş atandığında, o iki kuşun önceki mevcut eşleri
 * otomatik olarak "eski" duruma alınır. Böylece veri katmanı da kuralı
 * uygular; arayüz kısıtlaması tek başına yeterli sayılmaz.
 *
 * `durum: 'eski'` ile gelen kayıtlar hiçbir zaman "simdi"ye yükseltilmez.
 */
const upsertPairing = useCallback(async (p) => {
    const cur = dbRef.current
    // Eğer p.id verilmemişse, aynı iki kuş arasında zaten bir eşleşme var mı kontrol et
    const existingPair = (!p.id && p.maleId && p.femaleId)
      ? cur.pairings.find(x => x.maleId === p.maleId && x.femaleId === p.femaleId)
      : null

    const id = p.id || existingPair?.id || uid()
    const durum = p.durum ? (p.durum === 'eski' ? 'eski' : 'simdi') : (existingPair?.durum || 'simdi')

    // Var olan yavruları kaybetme, yeni gelenlerle birleştir
    const existingChickIds = existingPair?.chickIds || []
    const chickIds = Array.isArray(p.chickIds)
      ? [...new Set([...existingChickIds, ...p.chickIds])]
      : existingChickIds

    const record = { ...(existingPair || {}), ...p, id, chickIds, durum }
    const exists = cur.pairings.some(x => x.id === record.id)

    let pairings
    if (exists) {
      pairings = cur.pairings.map(x => (x.id === record.id ? record : x))
    } else {
      pairings = [...cur.pairings, record]
    }

    // Yeni MEVCUT eş atandıysa, aynı kuşların önceki mevcut eşlerini eskiye al.
    let updatedBirdsList = cur.birds
    const vaccinatedBirds = []
    if (durum === 'simdi') {
      const touched = new Set([record.maleId, record.femaleId].filter(Boolean))
      const demoted = []
      pairings = pairings.map(x => {
        if (x.id === record.id) return x
        const inPair = touched.has(x.maleId) || touched.has(x.femaleId)
        if (!inPair || isFormer(x)) return x
        const next = { ...x, durum: 'eski' }
        demoted.push(next)
        return next
      })
      for (const d of demoted) await api.pairingPut(d)

      // KESİN KURAL: Eşleşen kuşlar (mevcutta eşi olan) 2 doz aşılandı olarak işaretlenir
      updatedBirdsList = cur.birds.map(b => {
        if (touched.has(b.id) && (!b.asiDose1 || !b.asiDose2)) {
          const vb = {
            ...b,
            asiDose1: true,
            asiDose2: true,
            asiDose1Date: b.asiDose1Date || '2026-11-12',
            asiDose2Date: b.asiDose2Date || '2026-11-24'
          }
          vaccinatedBirds.push(vb)
          return vb
        }
        return b
      })
    }

    apply({ ...cur, pairings, birds: updatedBirdsList })
    await api.pairingPut(record)
    for (const vb of vaccinatedBirds) {
      await api.birdPut(vb)
    }

    const male = cur.birds.find(b => b.id === record.maleId)
    const female = cur.birds.find(b => b.id === record.femaleId)
    recordActivity({
      type: 'pairing_add',
      title: `Eşleme: ${female ? ringOf(female) : 'Dişi'} × ${male ? ringOf(male) : 'Erkek'}`,
      detail: durum === 'eski' ? 'Eski Eş Olarak Kaydedildi' : 'Mevcut Eş'
    })

    return record
  }, [apply])

  const upsertBird = useCallback(async (bird) => {
    const now = new Date().toISOString()
    const cur = dbRef.current
    const previous = cur.birds.find(b => b.id === bird.id)
    const exists = Boolean(previous)
    // Yeni eklenen kuş/yavru yeni mevcudiyet kontrolü yapılmış olarak başlar
    const checkedAt = previous
      ? (bird.checkedAt !== undefined ? bird.checkedAt : previous.checkedAt)
      : (bird.checkedAt || now)

    const record = {
      ...(previous || {}),
      ...bird,
      id: bird.id || previous?.id || uid(),
      checkedAt,
      updatedAt: now,
      createdAt: bird.createdAt || previous?.createdAt || now
    }

    // KAÇTI MANTIĞI (3 Günlük Geri Dönüş Bekleme Süresi - Grace Period):
    if (record.status === 'kacti') {
      if (!record.kactiAt) {
        record.kactiAt = previous?.kactiAt || now
      }
      if (!record.prevStatus) {
        record.prevStatus = (previous?.status && previous.status !== 'kacti') ? previous.status : 'damizlik'
      }
    } else {
      // Kuş kaçtı durumundan çıkarıldıysa kaçtı kayıtlarını temizle
      if (record.kactiAt || record.prevStatus || record.kactiDefinitive) {
        record.kactiAt = null
        record.prevStatus = null
        record.kactiDefinitive = false
      }
    }

    // KESİN KURAL: Damızlık ya da mevcutta eşi olan tüm kuşlar 2 doz aşılandı olarak işaretlenir.
    // Yavru durumlu kuşların aşılarını kullanıcı kendisi ayarlar.
    const isMatedBird = cur.pairings.some(p => !isFormer(p) && (p.maleId === record.id || p.femaleId === record.id))
    if (record.status === 'damizlik' || isMatedBird) {
      record.asiDose1 = true
      record.asiDose2 = true
      record.asiDose1Date = record.asiDose1Date || '2026-11-12'
      record.asiDose2Date = record.asiDose2Date || '2026-11-24'
    }

    // Kuşun kümesini tespit et
    const coopOptions = (coops && coops.length ? coops : (cur.settings?.coops || []))
    const currentBirdCoopId = resolveBirdCoopId(record, coopOptions)
    const birdCoop = coopOptions.find(c => c.id === currentBirdCoopId)
    const isCifthane = isCifthaneCoop(birdCoop)

    // YUVANIN/ÇİFTHANENİN KORUNMASI:
    // Aşı, durum veya basit profil güncellemelerinde kuşun mevcut yuvası/çifthanesi ASLA silinemez!
    // Yuvalık alanları yalnızca kullanıcı kuşu FARKLI BİR KÜMESE TAŞIDIĞINDA temizlenir:
    const coopChanged = Boolean(previous && previous.coopId && record.coopId && previous.coopId !== record.coopId)
    if (coopChanged) {
      if (isCifthane) {
        record.nestNo = ''
        record.nestNo2 = ''
      } else {
        record.cifthaneNo = ''
      }
    } else {
      // Kümes değişmediyse önceki yuva/çifthane değerleri varsa korunur
      if (!record.cifthaneNo && previous?.cifthaneNo) record.cifthaneNo = previous.cifthaneNo
      if (!record.nestNo && previous?.nestNo) record.nestNo = previous.nestNo
      if (!record.nestNo2 && previous?.nestNo2) record.nestNo2 = previous.nestNo2
    }

    // Çifthane ve Yuvalık alanlarının kümes tipine göre kesin ayrımı:
    if (coopOptions.some(c => isCifthaneCoop(c))) {
      if (isCifthane) {
        record.nestNo = ''
        record.nestNo2 = ''
      } else {
        record.cifthaneNo = ''
      }
    }

    // Çifthane kümesindeki yavrunun başka kümesteki çifthanesiz bir kuşla çakışan bakıcı bağını önle
    if (record.status === 'yavru' && record.fosterParentId) {
      const fp = cur.birds.find(x => x.id === record.fosterParentId)
      if (fp && isConflictingCrossCoopFoster(record, fp, coopOptions)) {
        record.fosterParentId = ''
        if (/ALTINDA\s*YAVRU/i.test(record.name || '')) record.name = ''
      }
    }

    // Aile yuvalık / çifthane senkronizasyonu:
    let familyUpdated = []
    if (isCifthane) {
      // Çifthane kümesinde: Kuşa cifthaneNo atandığında hazırda eşi ve yavruları da aynı çifthaneye bağlanır!
      const cifthaneChanged = (!previous && record.cifthaneNo) ||
        (previous && previous.cifthaneNo !== record.cifthaneNo)

      if (cifthaneChanged && record.cifthaneNo) {
        familyUpdated = getAffectedFamilyBirdsForNest(record, cur)
      }
    } else {
      // Diğer kümeslerde: Kuşa nestNo / nestNo2 atandığında eş ve yavrular taşınır
      const nestChanged = (!previous && (record.nestNo || record.nestNo2)) ||
        (previous && (previous.nestNo !== record.nestNo || previous.nestNo2 !== record.nestNo2))

      if (nestChanged && (record.nestNo || record.nestNo2)) {
        familyUpdated = getAffectedFamilyBirdsForNest(record, cur)
      }
    }

    const birds = exists
      ? cur.birds.map(b => (b.id === record.id ? record : (familyUpdated.find(f => f.id === b.id) || b)))
      : [...cur.birds.map(b => familyUpdated.find(f => f.id === b.id) || b), record]

    apply({ ...cur, birds })
    await api.birdPut(record)
    for (const fb of familyUpdated) {
      await api.birdPut(fb)
    }

    if (familyUpdated.length > 0) {
      const mateCount = familyUpdated.filter(f => f.status !== 'yavru').length
      const chickCount = familyUpdated.filter(f => f.status === 'yavru').length
      const parts = []
      if (mateCount) parts.push('eşi')
      if (chickCount) parts.push(`${chickCount} yavrusu`)
      const nestLabel = record.cifthaneNo ? `Çifthane #${record.cifthaneNo}` : (record.nestNo ? `Yuva #${record.nestNo}` : `2. Yuva #${record.nestNo2}`)
      notify(`🏠 ${nestLabel}: ${parts.join(' ve ')} da taşındı`)
    }

    if (!exists) {
      recordActivity({
        type: 'bird_add',
        title: `${ringOf(record)} Sisteme Eklendi`,
        detail: `${SEX[record.sex] || 'Cinsiyet Belirtilmemiş'} · ${statusLabel(record.status)}${record.name ? ` · ${record.name}` : ''}${record.cinsi ? ` · ${record.cinsi}` : ''}`,
        birdId: record.id
      })
    } else {
      recordActivity({
        type: 'bird_edit',
        title: `${ringOf(record)} Güncellendi`,
        detail: record.name || record.cinsi || `${SEX[record.sex] || ''} ${statusLabel(record.status)}`,
        birdId: record.id
      })
    }

    // KURAL: Eğer kaydedilen kuş satıldı, kaçtı veya öldü olarak işaretlendiyse (isGone),
    // aktif olan tüm çiftleşmeleri otomatik olarak 'eski' eş konumuna geçer!
    if (isGone(record)) {
      const activePairs = cur.pairings.filter(p => !isFormer(p) && (p.maleId === record.id || p.femaleId === record.id))
      for (const p of activePairs) {
        await upsertPairing({ ...p, durum: 'eski' })
      }
    } else if (record.status === 'kacti' && previous?.status !== 'kacti') {
      notify('🕊️ Kuş KAÇTI olarak işaretlendi. 3 gün boyunca eş bağı ve yuvası korunur, tek tıkla geri alabilirsiniz.')
    }

    // Yavru "Yeni Kuş" ekranından baba/ana seçilerek girildiğinde, o
    // eşleşmenin yavru listesine de eklenir. Böylece kuş sayfasındaki
    // "Eşler" kartı kaç yavru var doğru gösterir.
    if (record.sireId && record.damId) {
      const pairing = cur.pairings.find(p => p.maleId === record.sireId && p.femaleId === record.damId)
      if (pairing) {
        if (!(pairing.chickIds || []).includes(record.id)) {
          await upsertPairing({ ...pairing, chickIds: [...(pairing.chickIds || []), record.id] })
        }
      } else {
        // Eğer anne veya babanın zaten başka bir mevcut eşi varsa,
        // geriye dönük yavru kaydı o mevcut evliliği bozmamalı; durum: 'eski' olarak açılır.
        const sireHasMate = cur.pairings.some(p => p.maleId === record.sireId && !isFormer(p))
        const damHasMate = cur.pairings.some(p => p.femaleId === record.damId && !isFormer(p))
        const durum = (sireHasMate || damHasMate) ? 'eski' : 'simdi'
        await upsertPairing({ maleId: record.sireId, femaleId: record.damId, chickIds: [record.id], durum })
      }
    }
    return record
  }, [apply, upsertPairing, activeCoopId, notify])

  const handleBirdReturned = useCallback(async (birdId) => {
    const cur = dbRef.current
    const bird = cur.birds.find(b => b.id === birdId)
    if (!bird) return
    const targetStatus = bird.prevStatus || 'damizlik'
    await upsertBird({
      ...bird,
      status: targetStatus,
      kactiAt: null,
      prevStatus: null,
      kactiDefinitive: false
    })
    notify(`✅ ${ringOf(bird)} yuvaya geri döndü! Eş bağı ve durumu (${statusLabel(targetStatus)}) aynen korundu.`)
  }, [upsertBird, notify])

  const handleBirdDefinitiveKacti = useCallback(async (birdId) => {
    const cur = dbRef.current
    const bird = cur.birds.find(b => b.id === birdId)
    if (!bird) return
    await upsertBird({
      ...bird,
      kactiDefinitive: true
    })
    notify(`🕊️ ${ringOf(bird)} kesin kaçtı olarak işaretlendi ve kayıtlardan düşürüldü.`)
  }, [upsertBird, notify])

  const removeBird = useCallback(async (id) => {
    const cur = dbRef.current
    const target = cur.birds.find(b => b.id === id)
    // Silinen kuşun çocuklarındaki baba/ana ve bakıcı bağı boşalır; soy kaydı kaybolmasın.
    const affected = cur.birds
      .filter(b => b.sireId === id || b.damId === id || b.fosterParentId === id)
      .map(b => ({
        ...b,
        sireId: b.sireId === id ? '' : b.sireId,
        damId: b.damId === id ? '' : b.damId,
        fosterParentId: b.fosterParentId === id ? '' : b.fosterParentId
      }))
    const dropPairings = cur.pairings.filter(p => p.maleId === id || p.femaleId === id)
    const keepPairings = cur.pairings
      .filter(p => p.maleId !== id && p.femaleId !== id)
      .map(p => ({ ...p, chickIds: (p.chickIds || []).filter(c => c !== id) }))

    const next = {
      ...cur,
      birds: cur.birds.map(b => affected.find(a => a.id === b.id) || b).filter(b => b.id !== id),
      pairings: keepPairings
    }
    apply(next)

    await api.birdDelete(id)
    /* Kuş silinirken fotoğrafları da silinmeli: yoksa Firestore'da sahibi
     * kalmayan belge yığılıyor (kota + gereksiz okuma). */
    for (const name of (target?.photos || [])) {
      const r = await api.photoDelete(name)
      if (!r.ok) console.warn('Fotoğraf silinemedi:', name, r.error)
    }
    for (const b of affected) await api.birdPut(b)
    for (const p of dropPairings) await api.pairingDelete(p.id)
    for (const p of keepPairings) await api.pairingPut(p)

    if (target) {
      recordActivity({
        type: 'bird_delete',
        title: `${ringOf(target)} Sistemden Silindi`,
        detail: target.name ? `İsim: ${target.name}` : ''
      })
    }
  }, [apply])

  const resetAllLoftChecks = useCallback(async () => {
    const cur = dbRef.current
    let changed = 0
    const nextBirds = cur.birds.map(b => {
      if (b.checkedAt) {
        changed++
        const copy = { ...b }
        delete copy.checkedAt
        return copy
      }
      return b
    })
    if (changed === 0) return 0
    apply({ ...cur, birds: nextBirds })
    for (const b of cur.birds) {
      if (b.checkedAt) {
        const copy = { ...b }
        delete copy.checkedAt
        await api.birdPut(copy)
      }
    }
    recordActivity({
      type: 'bird_edit',
      title: 'Tüm Kümes Kontrolleri Sıfırlandı',
      detail: `${changed} kuşun mevcudiyet kontrol kaydı temizlendi`
    })
    return changed
  }, [apply])

  /** Çiftleşme kaydını yönetir:
   *  - Mevcut ("simdi") eş ayrıldığında "eski" duruma düşer.
   *  - Zaten "eski" olan kayıt silindiğinde veritabanından tamamen silinir.
   */
  const removePairing = useCallback(async (id) => {
    const cur = dbRef.current
    const target = cur.pairings.find(p => p.id === id)
    if (!target) return
    const male = cur.birds.find(b => b.id === target.maleId)
    const female = cur.birds.find(b => b.id === target.femaleId)
    if (target.durum === DURUM_ESKI) {
      const toRemove = cur.pairings.filter(p => p.id === id || (p.maleId === target.maleId && p.femaleId === target.femaleId && p.durum === DURUM_ESKI))
      apply({ ...cur, pairings: cur.pairings.filter(p => !toRemove.some(r => r.id === p.id)) })
      for (const r of toRemove) {
        await api.pairingDelete(r.id)
      }
      recordActivity({
        type: 'pairing_remove',
        title: `Eski Eş Kaydı Silindi: ${female ? ringOf(female) : 'Dişi'} × ${male ? ringOf(male) : 'Erkek'}`
      })
    } else {
      const next = { ...target, durum: DURUM_ESKI }
      apply({ ...cur, pairings: cur.pairings.map(p => p.id === id ? next : p) })
      await api.pairingPut(next)
      recordActivity({
        type: 'pairing_remove',
        title: `Eş Ayrıldı: ${female ? ringOf(female) : 'Dişi'} × ${male ? ringOf(male) : 'Erkek'}`
      })
    }
  }, [apply])

  const saveSettings = useCallback(async (settings) => {
    apply({ ...dbRef.current, settings })
    await api.settingsPut(settings)
  }, [apply])

  const handleRenameKlips = useCallback(async (oldCode, newCode) => {
    const cur = dbRef.current
    const sourceCode = trUpper(String(oldCode || '').trim())
    const targetCode = newCode ? trUpper(String(newCode).trim()) : ''
    if (!sourceCode) return

    // 1. Kuşları güncelle
    const updatedBirds = []
    const nextBirds = (cur.birds || []).map(b => {
      let changed = false
      const copy = { ...b }
      if (trUpper(b.code || '') === sourceCode) {
        copy.code = targetCode
        changed = true
      }
      if (trUpper(b.leftCode || '') === sourceCode) {
        copy.leftCode = targetCode
        changed = true
      }
      if (trUpper(b.rightCode || '') === sourceCode) {
        copy.rightCode = targetCode
        changed = true
      }
      if (changed) {
        copy.updatedAt = new Date().toISOString()
        updatedBirds.push(copy)
        return copy
      }
      return b
    })

    // 2. Ayarları güncelle
    const cleanList = (list) => (list || []).filter(c => trUpper(c) !== sourceCode)
    let nextSingle = cleanList(cur.settings?.singleCodes)
    let nextDual = cleanList(cur.settings?.dualCodes)
    let nextCodes = cleanList(cur.settings?.codes)
    let nextRight = cleanList(cur.settings?.rightCodes)
    let nextLeft = cleanList(cur.settings?.leftCodes)

    if (targetCode) {
      if (isDualCode(targetCode)) {
        if (!nextDual.some(c => trUpper(c) === targetCode)) nextDual.push(targetCode)
      } else {
        if (!nextSingle.some(c => trUpper(c) === targetCode)) nextSingle.push(targetCode)
      }
      if (!nextCodes.some(c => trUpper(c) === targetCode)) nextCodes.push(targetCode)
      if (!nextRight.some(c => trUpper(c) === targetCode)) nextRight.push(targetCode)
      if (!nextLeft.some(c => trUpper(c) === targetCode)) nextLeft.push(targetCode)
    }

    const nextCodeColors = { ...(cur.settings?.codeColors || {}) }
    if (nextCodeColors[oldCode] || nextCodeColors[sourceCode]) {
      const col = nextCodeColors[oldCode] || nextCodeColors[sourceCode]
      delete nextCodeColors[oldCode]
      delete nextCodeColors[sourceCode]
      if (targetCode) nextCodeColors[targetCode] = col
    }

    const nextSettings = {
      ...cur.settings,
      singleCodes: sortTr(nextSingle),
      dualCodes: sortTr(nextDual),
      codes: sortTr(nextCodes),
      rightCodes: sortTr(nextRight),
      leftCodes: sortTr(nextLeft),
      codeColors: nextCodeColors
    }

    apply({ ...cur, birds: nextBirds, settings: nextSettings })
    await api.settingsPut(nextSettings)
    for (const b of updatedBirds) {
      await api.birdPut(b)
    }

    if (targetCode) {
      notify(`🏷️ "${sourceCode}" klipsi "${targetCode}" olarak güncellendi (${updatedBirds.length} kuşta).`)
    } else {
      notify(`🗑️ "${sourceCode}" klipsi silindi (${updatedBirds.length} kuştan kaldırıldı).`)
    }
  }, [apply, notify])

  const changeCoop = useCallback((id) => {
    const next = id || ALL_COOPS
    setActiveCoopId(next)
    try { localStorage.setItem('guvercin:active_coop', next) } catch {}
    // Kümes değişince açık kuş/form başka kümese ait kalmasın.
    setOpenId(null)
    setEditing(null)
    const el = document.querySelector('.body')
    if (el) el.scrollTop = 0
  }, [])

  /**
   * Kümes silme: kuşlar hedef kümese taşınır, ardından kümes listesi yazılır.
   * Kuş kaydı silinmez; çiftleşme/kuluçka/tedavi kuştan türetildiği için
   * ayrıca güncellenmesi gerekmez.
   */
  const deleteCoop = useCallback(async (id, targetId) => {
    const cur = dbRef.current
    const list = coopList(cur)
    if (list.length <= 1) return
    const removed = list.find(c => c.id === id)
    const target = list.find(c => c.id === targetId) || list.find(c => c.id !== id)
    if (!removed || !target) return

    const moved = cur.birds.filter(b => birdCoopId(b, cur) === id)
    const birds = cur.birds.map(b =>
      birdCoopId(b, cur) === id ? { ...b, coopId: target.id } : b
    )
    const nextCoops = list
      .filter(c => c.id !== id)
      .map((c, i) => ({ ...c, order: i }))
    const nextSettings = { ...cur.settings, coops: nextCoops }

    apply({ ...cur, birds, settings: nextSettings })
    for (const bird of moved) {
      await api.birdPut({ ...bird, coopId: target.id })
    }
    await api.settingsPut(nextSettings)
    if (activeCoopId === id) changeCoop(target.id)
    recordActivity({
      type: 'general',
      icon: '🏠',
      title: `Kümes Silindi: ${removed.name}`,
      detail: `${moved.length} kuş ${target.name} kümesine taşındı`
    })
  }, [apply, activeCoopId, changeCoop])

  const syncKlipsCodesSettings = useCallback(async (codes) => {
    const cur = dbRef.current
    const sorted = sortTr([...new Set((codes || []).map(c => trUpper(String(c || '').trim())).filter(Boolean))])
    const singleCodes = sorted.filter(c => !isDualCode(c) && !isEmptySlotKlips(c))
    const dualCodes = sorted.filter(c => isDualCode(c))
    return saveSettings({
      ...cur.settings,
      singleCodes,
      dualCodes,
      rightCodes: sorted,
      leftCodes: sorted,
      codes: sorted
    })
  }, [saveSettings])

  const setRightCodes = syncKlipsCodesSettings
  const setLeftCodes = syncKlipsCodesSettings
  const setCodes = syncKlipsCodesSettings

  // Cins listesi KÜMES BAZINDADIR: her kümesin cinsleri kendi altında
  // saklanır, seçili kümesin listesi forma yansır. Klips renkleri ortak kalır.
  const setCinsi = useCallback(async (cinsi, coopId) => {
    const cur = dbRef.current
    const target = coopId || fallbackCoopId(coopList(cur))
    return saveSettings(withCoopCinsi(cur.settings, target, cinsi))
  }, [saveSettings])

  // İlaç / Tedavi / Dozaj işlemleri
  const upsertMedication = useCallback(async (med) => {
    const now = new Date().toISOString()
    const record = { ...med, id: med.id || uid(), updatedAt: now, createdAt: med.createdAt || now }
    const cur = dbRef.current
    const exists = cur.medications.some(m => m.id === record.id)
    const medications = exists
      ? cur.medications.map(m => (m.id === record.id ? record : m))
      : [...cur.medications, record]
    apply({ ...cur, medications })
    await api.medicationPut(record)
    recordActivity({
      type: 'med_add',
      title: `${record.name} İlacı Kaydedildi`,
      detail: record.dosage ? `Doz: ${record.dosage}` : (record.purpose || '')
    })
    return record
  }, [apply])

  const removeMedication = useCallback(async (id) => {
    const cur = dbRef.current
    const target = cur.medications.find(m => m.id === id)
    apply({ ...cur, medications: cur.medications.filter(m => m.id !== id) })
    await api.medicationDelete(id)
    if (target) {
      recordActivity({
        type: 'med_add',
        title: `${target.name} İlacı Silindi`
      })
    }
  }, [apply])

  // Takviye ve yem rehberi işlemleri
  const upsertSupplement = useCallback(async (sup) => {
    const now = new Date().toISOString()
    const record = { ...sup, id: sup.id || uid(), updatedAt: now, createdAt: sup.createdAt || now }
    const cur = dbRef.current
    const exists = (cur.supplements || []).some(s => s.id === record.id)
    const supplements = exists
      ? cur.supplements.map(s => (s.id === record.id ? record : s))
      : [...(cur.supplements || []), record]
    apply({ ...cur, supplements })
    await api.supplementPut(record)
    recordActivity({
      type: 'sup_add',
      title: `${record.name} ${record.kind === 'feed' ? 'Yemi' : 'Takviyesi'} Kaydedildi`,
      detail: record.purpose || ''
    })
    return record
  }, [apply])

  const removeSupplement = useCallback(async (id) => {
    const cur = dbRef.current
    const target = (cur.supplements || []).find(s => s.id === id)
    apply({ ...cur, supplements: (cur.supplements || []).filter(s => s.id !== id) })
    await api.supplementDelete(id)
    if (target) {
      recordActivity({
        type: 'sup_add',
        title: `${target.name} ${target.kind === 'feed' ? 'Yemi' : 'Takviyesi'} Silindi`
      })
    }
  }, [apply])

  // Kuluçka / Üretim işlemleri
  const upsertClutch = useCallback(async (clutch) => {
    // male/female = kuşun tam kopyası, tl = zaman çizelgesi (hepsi hesaplanır)
    const clean = withoutComputed(clutch, ['male', 'female', 'tl'])
    const now = new Date().toISOString()
    const record = { ...clean, id: clean.id || uid(), updatedAt: now, createdAt: clean.createdAt || now }
    const cur = dbRef.current
    const exists = (cur.clutches || []).some(c => c.id === record.id)
    const clutches = exists
      ? cur.clutches.map(c => (c.id === record.id ? record : c))
      : [...(cur.clutches || []), record]
    apply({ ...cur, clutches })
    await api.clutchPut(record)

    const female = (cur.birds || []).find(b => b.id === record.femaleId)
    const male = (cur.birds || []).find(b => b.id === record.maleId)
    const pairStr = `${female ? ringOf(female) : 'Dişi'} × ${male ? ringOf(male) : 'Erkek'}`
    let statusText = 'Kuluçkada Yatıyor'
    if (record.status === 'hatched') statusText = `Yavru Çıktı (${record.chickCount || 1} Adet)`
    else if (record.status === 'empty') statusText = 'Boş Çıktı / Kırıldı'
    else if (record.status === 'done') statusText = 'Tamamlandı'

    recordActivity({
      type: exists ? 'egg_status' : 'clutch_add',
      title: exists ? `Kuluçka Güncellendi: ${record.nest || pairStr}` : `Yeni Kuluçka: ${record.nest || pairStr}`,
      detail: `Durum: ${statusText}${record.notes ? ` · ${record.notes}` : ''}`
    })

    return record
  }, [apply])

  const removeClutch = useCallback(async (id) => {
    const cur = dbRef.current
    const target = (cur.clutches || []).find(c => c.id === id)
    apply({ ...cur, clutches: (cur.clutches || []).filter(c => c.id !== id) })
    await api.clutchDelete(id)
    if (target) {
      recordActivity({
        type: 'clutch_add',
        title: `Kuluçka Kaydı Silindi: ${target.nest || 'Yuva'}`
      })
    }
  }, [apply])

  // Aşı ve Tedavi Uygulaması işlemleri
  const upsertVaccination = useCallback(async (vac) => {
    const now = new Date().toISOString()
    const record = { ...vac, id: vac.id || uid(), updatedAt: now, createdAt: vac.createdAt || now }
    const cur = dbRef.current
    const exists = (cur.vaccinations || []).some(v => v.id === record.id)
    const vaccinations = exists
      ? cur.vaccinations.map(v => (v.id === record.id ? record : v))
      : [...(cur.vaccinations || []), record]
    apply({ ...cur, vaccinations })
    await api.vaccinationPut(record)

    recordActivity({
      type: 'vac_add',
      title: `${record.name} Aşısı / Uygulaması Kaydedildi`,
      detail: record.dosage ? `Doz: ${record.dosage}` : ''
    })

    return record
  }, [apply])

  const removeVaccination = useCallback(async (id) => {
    const cur = dbRef.current
    const target = (cur.vaccinations || []).find(v => v.id === id)
    apply({ ...cur, vaccinations: (cur.vaccinations || []).filter(v => v.id !== id) })
    await api.vaccinationDelete(id)
    if (target) {
      recordActivity({
        type: 'vac_add',
        title: `${target.name} Aşısı Silindi`
      })
    }
  }, [apply])

  // Hastalık ve Tedavi Takibi işlemleri
  const upsertTreatment = useCallback(async (treatment) => {
    // bird = kuşun tam kopyası, days = hesaplanan süre (kayda yazılmaz)
    const clean = withoutComputed(treatment, ['bird', 'days'])
    const now = new Date().toISOString()
    const record = { ...clean, id: clean.id || uid(), updatedAt: now, createdAt: clean.createdAt || now }
    const cur = dbRef.current
    const exists = (cur.treatments || []).some(t => t.id === record.id)
    const treatments = exists
      ? cur.treatments.map(t => (t.id === record.id ? record : t))
      : [...(cur.treatments || []), record]
    apply({ ...cur, treatments })
    await api.treatmentPut(record)

    const bird = (cur.birds || []).find(b => b.id === record.birdId)
    const bName = bird ? ringOf(bird) : 'Kuş'
    recordActivity({
      type: record.status === 'iyilesti' ? 'treat_cure' : 'treat_add',
      icon: record.status === 'iyilesti' ? '✅' : '🩺',
      title: record.status === 'iyilesti' ? `${bName} İyileşti (${record.illness})` : `${bName}: ${record.illness} Tedavisi Kaydedildi`,
      detail: `Durum: ${record.status} · İlaç: ${record.medicine || '—'}`
    })

    return record
  }, [apply])

  const removeTreatment = useCallback(async (id) => {
    const cur = dbRef.current
    const target = (cur.treatments || []).find(t => t.id === id)
    apply({ ...cur, treatments: (cur.treatments || []).filter(t => t.id !== id) })
    await api.treatmentDelete(id)
    if (target) {
      const bird = (cur.birds || []).find(b => b.id === target.birdId)
      recordActivity({
        type: 'treat_add',
        title: `${bird ? ringOf(bird) : 'Kuş'} İçin Tedavi Kaydı Silindi`,
        detail: target.illness
      })
    }
  }, [apply])

  // Cins listesi BİLEREK otomatik doldurulmaz. Her kuşçunun cins listesi
  // farklı; hazır liste yanlış kayıtlara yol açıyordu. Kullanıcı Ayarlar'da
  // kendi listesini elle yazar (alan boş gelir, ipucu metninde örnek görünür).

  // Ayar kaydedilince (veya başka cihazda değişince) tema anında uygulanır.
  useEffect(() => {
    applyTheme(db.settings?.theme || 'dumanli')
  }, [db.settings?.theme])

  // Özel künye kod renkleri güncellenince rozetlere anında yansır
  useEffect(() => {
    setGlobalCodeColors(db.settings?.codeColors || {})
  }, [db.settings?.codeColors])

  // ------------------------------------------------------------- kümesler
  // `coops` ayarlardan türetilir; eksik/boşsa tek varsayılan kümes döner.
  const coops = useMemo(() => coopList(db), [db.settings])

  // Kayıtlı tercih geçersizse (kümes silinmiş) ilk kümese düş.
  useEffect(() => {
    if (!coops.length) return
    if (activeCoopId === ALL_COOPS) return
    if (activeCoopId && coops.some(c => c.id === activeCoopId)) return
    setActiveCoopId(coops[0].id)
    try { localStorage.setItem('guvercin:active_coop', coops[0].id) } catch {}
  }, [coops, activeCoopId])

  /**
   * Kuşu açarken ait olduğu kümese geç.
   * Geçmiş, bildirim veya akrabalık bağlantısından başka kümesin kuşu
   * açılırsa kullanıcı yanlış kümeste kalmaz.
   */
  /**
   * Kuş profilini kapatır ve gezinme geçmişini sıfırlar.
   */
  const closeBird = useCallback(() => {
    setBirdHistory([])
    setOpenId(null)
  }, [])

  /**
   * Gezinme geçmişinden bir önceki kuşa döner.
   */
  const goBackBird = useCallback(() => {
    setBirdHistory(prev => {
      if (!prev || prev.length === 0) {
        setOpenId(null)
        return []
      }
      const next = [...prev]
      const prevId = next.pop()
      const prevBird = dbRef.current.birds.find(b => b.id === prevId)
      if (prevBird) {
        const coopId = birdCoopId(prevBird, dbRef.current)
        if (coopId && coopId !== activeCoopId) {
          setActiveCoopId(coopId)
          try { localStorage.setItem('guvercin:active_coop', coopId) } catch {}
        }
      }
      setOpenId(prevId)
      return next
    })
  }, [activeCoopId])

  /**
   * Kuşu açarken ait olduğu kümese geç ve geçmişe kaydet.
   * Geçmiş, bildirim veya akrabalık bağlantısından başka kümesin kuşu
   * açılırsa kullanıcı yanlış kümeste kalmaz.
   */
  const openBird = useCallback((id) => {
    const bird = dbRef.current.birds.find(b => b.id === id)
    if (bird) {
      const coopId = birdCoopId(bird, dbRef.current)
      if (coopId && coopId !== activeCoopId) {
        setActiveCoopId(coopId)
        try { localStorage.setItem('guvercin:active_coop', coopId) } catch {}
      }
    }
    setOpenId(currId => {
      if (currId && currId !== id) {
        setBirdHistory(prev => {
          if (prev.length > 0 && prev[prev.length - 1] === currId) return prev
          return [...prev, currId]
        })
      }
      return id
    })
    setView('list')
  }, [activeCoopId])

  const prevBirdId = birdHistory.length > 0 ? birdHistory[birdHistory.length - 1] : null
  const prevBird = useMemo(
    () => (prevBirdId ? db.birds.find(b => b.id === prevBirdId) || null : null),
    [db.birds, prevBirdId]
  )

  const activeCoop = useMemo(
    () => coops.find(c => c.id === activeCoopId) || null,
    [coops, activeCoopId]
  )

  // Ekranlara giden görünüm: seçili kümesin kuşları ve türetilmiş kayıtları.
  const viewDb = useMemo(
    () => scopeDb(db, activeCoopId || ALL_COOPS),
    [db, activeCoopId]
  )

  const stats = useMemo(
    () => coopStats(db, activeCoopId || ALL_COOPS),
    [db, activeCoopId]
  )

  // Seçici rozetlerinde kümes başına canlı kuş sayısı.
  const coopCounts = useMemo(() => {
    const out = { [ALL_COOPS]: coopStats(db, ALL_COOPS).total }
    for (const coop of coops) out[coop.id] = coopStats(db, coop.id).total
    return out
  }, [db, coops])

  const activeSickCount = useMemo(() => {
    return (viewDb.treatments || []).filter(t => t.status === 'aktif' || t.status === 'karantina').length
  }, [viewDb.treatments])

  // ------------------------------------------------------------------ ekranlar
  if (!configured) return <SetupScreen />

  if (!auth.ready) {
    return <div className="app"><div className="body">Yükleniyor…</div></div>
  }

  if (!auth.signedIn) {
    return (
      <AuthScreen
        onNotify={notify}
        onDone={() => { /* veri akışı onAuth dinleyicisiyle başlar */ }}
      />
    )
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand-row">
          <div className="coop-picker-slot">
            <CoopPicker
              coops={coops}
              value={activeCoopId || ALL_COOPS}
              counts={coopCounts}
              onChange={changeCoop}
              onManage={() => {
                try {
                  const saved = JSON.parse(localStorage.getItem('settings_open_cards') || '[]')
                  localStorage.setItem('settings_open_cards', JSON.stringify([...new Set([...saved, 'coops'])]))
                } catch {}
                setView('backup')
                setOpenId(null)
              }}
            />
          </div>
          <div
            className="brand-wrap"
            onClick={() => setShowVersionModal(true)}
            style={{ cursor: 'pointer' }}
            title={`Sürüm Bilgisi ve Geliştirme Geçmişi (v${APP_VERSION})`}
          >
            <span className="brand-icon">🕊️</span>
            <span className="brand">{dispTr('GÜVERCİN SOY TAKİP')}</span>
            <span className="brand-pill">v{APP_VERSION}</span>
          </div>
          <div className="brand-actions">
            {auth.email && (
              <span className="auth-email-pill desktop-only" title={`Oturum: ${auth.email}`}>
                <span className="auth-icon">👤</span>
                <span className="auth-email-text">{auth.email}</span>
              </span>
            )}
            <button
              type="button"
              className="logout-pill-btn desktop-only"
              onClick={() => setShowLogoutModal(true)}
              title="Oturumu kapat (Çıkış)"
            >
              <span>🚪</span>
              <span className="logout-pill-label">{dispTr('ÇIKIŞ')}</span>
            </button>
            <button
              type="button"
              className="history-pill-btn desktop-only"
              onClick={() => setShowActivityLog(true)}
              title="İşlem Geçmişi & Log Kayıtları"
            >
              <span>📋</span>
              <span>{dispTr('GEÇMİŞ')}</span>
            </button>
          </div>
        </div>
        <div className="topbar-tabs desktop-only">
          <nav className="nav">
            <button className={view === 'list' ? 'on' : ''} onClick={() => { setView('list'); closeBird() }}>{dispTr('Kuşlar')}</button>
            <button className={view === 'incubation' ? 'on' : ''} onClick={() => { setView('incubation'); closeBird() }}>{dispTr('Kuluçka & Üretim')}</button>
            <button className={view === 'treatments' ? 'on' : ''} onClick={() => { setView('treatments'); closeBird() }}>
              {dispTr('Hastalık Panosu')}
              {activeSickCount > 0 && <span className="tab-badge-pill">{activeSickCount}</span>}
            </button>
            <button className={view === 'medications' ? 'on' : ''} onClick={() => { setView('medications'); closeBird() }}>{dispTr('İlaçlar & Aşılar')}</button>
            <button className={view === 'coop3d' ? 'on' : ''} onClick={() => { setView('coop3d'); closeBird() }}>{dispTr('Kümes 3D')}</button>
            <button className={view === 'backup' ? 'on' : ''} onClick={() => { setView('backup'); closeBird() }}>{dispTr('Yedekleme / Ayarlar')}</button>
          </nav>
        </div>
      </header>

      <div className={'body view-' + view}>
        {view === 'list' && !openId && (
          <BirdList
            db={viewDb}
            allDb={db}
            stats={stats}
            activeCoop={activeCoop}
            onOpen={openBird}
            onNew={(initial = {}) => setEditing({ coopId: activeCoop?.id || coops[0]?.id || '', ...initial })}
            onBirdReturned={handleBirdReturned}
            onBirdDefinitiveKacti={handleBirdDefinitiveKacti}
          />
        )}

        {view === 'list' && openId && (
          <BirdDetail
            key={openId}
            bird={db.birds.find(b => b.id === openId)}
            db={viewDb}
            allDb={db}
            activeCoop={activeCoop}
            coops={coops}
            onBack={closeBird}
            onPrevBird={birdHistory.length > 0 ? goBackBird : null}
            prevBird={prevBird}
            onOpenBird={openBird}
            onUpsertPairing={upsertPairing}
            onRemovePairing={removePairing}
            onUpsertTreatment={upsertTreatment}
            onRemoveTreatment={removeTreatment}
            onBirdReturned={handleBirdReturned}
            onBirdDefinitiveKacti={handleBirdDefinitiveKacti}
            onEdit={b => setEditing(b)}
            onDelete={async id => {
              closeBird()
              try {
                await removeBird(id)
                notify('Kuş silindi')
              } catch (err) {
                console.error('Silme hatası:', err)
                notify('Kuş silinirken hata oluştu: ' + (err.message || err), 'err')
              }
            }}
            onUpsert={upsertBird}
            onNotify={notify}
          />
        )}

        {view === 'incubation' && (
          <Incubation
            db={viewDb}
            allDb={db}
            activeCoop={activeCoop}
            onUpsertClutch={upsertClutch}
            onRemoveClutch={removeClutch}
            onUpsertPairing={upsertPairing}
            onNewChick={({ sireId, damId, birthDate, nest }) => {
              const sire = dbRef.current.birds.find(b => b.id === sireId)
              const dam = dbRef.current.birds.find(b => b.id === damId)
              const parent = sire || dam
              const coopId = parent ? birdCoopId(parent, dbRef.current) : (activeCoop?.id || '')
              const cinsi = dam?.cinsi || sire?.cinsi || ''
              const line = dam?.line || sire?.line || ''
              setEditing({
                sireId,
                damId,
                birthDate,
                status: 'yavru',
                sex: '?',
                coopId,
                cinsi,
                line: line || 'BİZİM YAVRU',
                nestHint: nest || ''
              })
              setView('list')
              setOpenId(null)
            }}
            onOpenBird={openBird}
            onNotify={notify}
          />
        )}

        {view === 'treatments' && (
          <TreatmentBoard
            db={viewDb}
            onUpsertTreatment={upsertTreatment}
            onRemoveTreatment={removeTreatment}
            onOpenBird={openBird}
            onNotify={notify}
          />
        )}

        {view === 'medications' && (
          <Medications
            db={viewDb}
            onUpsertMedication={upsertMedication}
            onRemoveMedication={removeMedication}
            onUpsertVaccination={upsertVaccination}
            onRemoveVaccination={removeVaccination}
            onUpsertSupplement={upsertSupplement}
            onRemoveSupplement={removeSupplement}
            onSaveSettings={saveSettings}
            onNotify={notify}
            onOpenBird={openBird}
          />
        )}

        {view === 'backup' && (
          <Backup
            db={db}
            account={auth}
            activeCoopId={activeCoopId || ALL_COOPS}
            onSaveSettings={saveSettings}
            onRenameKlips={handleRenameKlips}
            onNotify={notify}
            onSignOut={() => setShowLogoutModal(true)}
            onOpenActivityLog={() => setShowActivityLog(true)}
            activitiesCount={activities.length}
            onResetLoftChecks={resetAllLoftChecks}
            onOpenUpdate={upd => setPendingUpdate(upd)}
            onDeleteCoop={deleteCoop}
          />
        )}

        {view === 'coop3d' && (
          <Coop3DPlanner
            db={db}
            coops={coops}
            onSaveSettings={saveSettings}
            onNotify={notify}
          />
        )}
      </div>

      {editing && (
        <BirdForm
          bird={editing}
          db={db}
          activeCoopId={activeCoopId || ALL_COOPS}
          coops={coops}
          onRightCodesChange={setRightCodes}
          onLeftCodesChange={setLeftCodes}
          onCodesChange={setCodes}
          onCinsiChange={setCinsi}
          onCancel={() => setEditing(null)}
          onSave={async (b, mateId, opts = {}) => {
            const previous = dbRef.current.birds.find(x => x.id === b.id)
            const saved = await upsertBird(b)
            setEditing(null)
            notify('Kaydedildi: ' + (b.name || ringOf(saved)))

            // Eğer kümes değiştiyse ve "Ailesi de taşınsın" seçiliyse
            if (opts?.moveFamilyWithCoop && previous && previous.coopId !== saved.coopId) {
              const cur = dbRef.current
              const mId = currentMateIdOf(cur.pairings, saved)
              const mate = mId ? cur.birds.find(x => x.id === mId) : null
              const isTargetCifthane = isCifthaneCoop((coops && coops.length ? coops : (cur.settings?.coops || [])).find(c => c.id === saved.coopId))

              if (mate) {
                await upsertBird({
                  ...mate,
                  coopId: saved.coopId,
                  ...(isTargetCifthane && saved.cifthaneNo ? { cifthaneNo: saved.cifthaneNo } : {}),
                  ...(!isTargetCifthane ? { cifthaneNo: '' } : {})
                })
              }
              // Yavruları taşı
              const chicks = cur.birds.filter(ch => {
                if (ch.id === saved.id || ch.id === mId) return false
                if (isGone(ch)) return false
                if (ch.status !== 'yavru') return false
                if (ch.coopId !== previous.coopId) return false
                const isCoupleChick = mId
                  ? ((ch.sireId === saved.id && ch.damId === mId) || (ch.damId === saved.id && ch.sireId === mId))
                  : (ch.sireId === saved.id || ch.damId === saved.id)
                const isFoster = (ch.fosterParentId === saved.id || (mId && ch.fosterParentId === mId))
                if (isCoupleChick && ch.fosterParentId && ch.fosterParentId !== saved.id && ch.fosterParentId !== mId) return false
                return isCoupleChick || isFoster
              })
              for (const ch of chicks) {
                await upsertBird({
                  ...ch,
                  coopId: saved.coopId,
                  ...(isTargetCifthane && saved.cifthaneNo ? { cifthaneNo: saved.cifthaneNo } : {}),
                  ...(!isTargetCifthane ? { cifthaneNo: '' } : {})
                })
              }
              if (mate || chicks.length > 0) {
                const parts = []
                if (mate) parts.push('eşi')
                if (chicks.length) parts.push(`${chicks.length} yavrusu`)
                notify(`✅ Kuşla birlikte ${parts.join(' ve ')} da yeni kümese taşındı!`)
              }
            }

            if ((opts?.syncMateKlips || opts?.syncChicksKlips) && saved.rightCode) {
              const cur = dbRef.current
              const updatedParts = []
              if (opts.syncMateKlips) {
                const targetMateId = mateId || currentMateIdOf(cur.pairings, saved)
                const mateObj = targetMateId ? cur.birds.find(x => x.id === targetMateId && !isGone(x)) : null
                if (mateObj) {
                  const autoTag = mateObj.sex === 'F' ? 'ANNE' : mateObj.sex === 'M' ? 'BABA' : ''
                  await upsertBird(normalizeBird({
                    ...mateObj,
                    code: '',
                    number: '',
                    rightCode: saved.rightCode,
                    rightNumber: mateObj.rightNumber || autoTag || mateObj.number || '',
                    listFoot: mateObj.listFoot || 'right'
                  }))
                  updatedParts.push('eşi')
                }
              }
              if (opts.syncChicksKlips) {
                const yavruChicks = cur.birds.filter(ch =>
                  !isGone(ch) &&
                  ch.status === 'yavru' &&
                  (ch.sireId === saved.id || ch.damId === saved.id)
                )
                for (const ch of yavruChicks) {
                  await upsertBird(normalizeBird({
                    ...ch,
                    code: '',
                    number: '',
                    leftCode: saved.rightCode,
                    leftNumber: ch.leftNumber || ch.number || '',
                    listFoot: ch.listFoot === 'right' ? 'right' : 'left'
                  }))
                }
                if (yavruChicks.length > 0) {
                  updatedParts.push(`${yavruChicks.length} yavrusu`)
                }
              }
              if (updatedParts.length > 0) {
                notify(`✅ ${updatedParts.join(' ve ')} klips rengi "${saved.rightCode}" olarak güncellendi!`)
              }
            }

            if (mateId) {
              const mate = dbRef.current.birds.find(x => x.id === mateId)
              if (mate) {
                let maleId = ''
                let femaleId = ''
                if (saved.sex === 'M') { maleId = saved.id; femaleId = mate.id }
                else if (saved.sex === 'F') { maleId = mate.id; femaleId = saved.id }
                else if (mate.sex === 'M') { maleId = mate.id; femaleId = saved.id }
                else if (mate.sex === 'F') { maleId = saved.id; femaleId = mate.id }
                else { maleId = saved.id; femaleId = mate.id }

                // Kuş zaten bu eşle MEVCUT eş durumundaysa tekrar işlem yapmaya gerek yok
                const existing = dbRef.current.pairings.find(p => p.maleId === maleId && p.femaleId === femaleId)
                if (!existing || existing.durum !== 'simdi') {
                  await upsertPairing({
                    ...(existing || {}),
                    maleId,
                    femaleId,
                    durum: 'simdi'
                  })
                  notify('Eş bağlandı: ' + ringOf(mate))
                }

                // Yalnızca Çifthane DIŞINDAKİ kümeslerde: Kuşa yuvalık no atandıysa yeni eşi de bu yuvaya senkronize et
                const activeCoopObj = (coops && coops.length ? coops : (dbRef.current.settings?.coops || [])).find(c => c.id === saved.coopId)
                if (!isCifthaneCoop(activeCoopObj) && (saved.nestNo || saved.nestNo2)) {
                  const mateNest = String(mate.nestNo || '').trim()
                  const mateNest2 = String(mate.nestNo2 || '').trim()
                  if ((saved.nestNo && mateNest !== saved.nestNo) || (saved.nestNo2 && mateNest2 !== saved.nestNo2)) {
                    await upsertBird({
                      ...mate,
                      ...(saved.nestNo ? { nestNo: saved.nestNo } : {}),
                      ...(saved.nestNo2 ? { nestNo2: saved.nestNo2 } : {})
                    })
                  }
                }
              }
            }

            setOpenId(saved.id)
            setView('list')
          }}
        />
      )}

      {showActivityLog && (
        <ActivityLogModal
          activities={activities}
          onOpenBird={id => {
            setShowActivityLog(false)
            openBird(id)
          }}
          onClose={() => setShowActivityLog(false)}
          onClear={() => {
            clearActivities()
            notify('İşlem logları temizlendi')
          }}
        />
      )}

      <nav className="bottom-nav mobile-only" ref={bottomNavRef}>
        <button className={view === 'list' ? 'on' : ''} onClick={() => { setView('list'); closeBird() }}>
          <span className="bnav-icon">🕊️</span>
          <span className="bnav-label">{dispTr('Kuşlar')}</span>
        </button>
        <button className={view === 'incubation' ? 'on' : ''} onClick={() => { setView('incubation'); closeBird() }}>
          <span className="bnav-icon">🥚</span>
          <span className="bnav-label">{dispTr('Kuluçka')}</span>
        </button>
        <button className={view === 'treatments' ? 'on' : ''} onClick={() => { setView('treatments'); closeBird() }}>
          <span className="bnav-icon" style={{ position: 'relative' }}>
            🩺
            {activeSickCount > 0 && <span className="bnav-badge">{activeSickCount}</span>}
          </span>
          <span className="bnav-label">{dispTr('Hastalık')}</span>
        </button>
        <button className={view === 'medications' ? 'on' : ''} onClick={() => { setView('medications'); closeBird() }}>
          <span className="bnav-icon">💊</span>
          <span className="bnav-label">{dispTr('İlaç & Aşı')}</span>
        </button>
        <button className={view === 'coop3d' ? 'on' : ''} onClick={() => { setView('coop3d'); closeBird() }}>
          <span className="bnav-icon">📐</span>
          <span className="bnav-label">{dispTr('Kümes 3D')}</span>
        </button>
        <button className={view === 'backup' ? 'on' : ''} onClick={() => { setView('backup'); closeBird() }}>
          <span className="bnav-icon">⚙️</span>
          <span className="bnav-label">{dispTr('Ayarlar')}</span>
        </button>
      </nav>

      {toast && (
        <div className={`toast ${toast.kind}`}>
          {!/^[✅⚠️🕊️🐣🚨]/.test(toast.text) && (
            <span style={{ marginRight: 8, fontSize: 16 }}>
              {toast.kind === 'err' ? '⚠️' : '✅'}
            </span>
          )}
          <span>{dispTr(toast.text)}</span>
        </div>
      )}

      {showExitModal && (
        <div
          className="picker-backdrop overlay exit-modal-overlay"
          style={{
            zIndex: 10000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20
          }}
          onClick={() => setShowExitModal(false)}
        >
          <div
            className="panel"
            style={{
              maxWidth: 340,
              width: '100%',
              margin: '0 auto',
              background: 'var(--panel)',
              border: '1px solid var(--line)',
              borderRadius: 16,
              boxShadow: '0 20px 40px rgba(0,0,0,0.5)',
              padding: '24px 20px 18px',
              textAlign: 'center'
            }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ fontSize: 44, lineHeight: 1, marginBottom: 12 }}>🕊️</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text)', marginBottom: 8 }}>
              Uygulamadan Çıkılsın mı?
            </div>
            <p style={{ fontSize: 13.5, color: 'var(--muted)', margin: '0 0 20px', lineHeight: 1.45 }}>
              Güvercin Soy Takip uygulamasından çıkmak istediğinize emin misiniz?
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button
                type="button"
                className="btn"
                onClick={() => setShowExitModal(false)}
                style={{ padding: '10px 16px', fontWeight: 600, fontSize: 13.5, borderRadius: 10 }}
              >
                Vazgeç
              </button>
              <button
                type="button"
                className="btn danger"
                onClick={() => CapApp.exitApp()}
                style={{
                  background: '#ef4444',
                  borderColor: '#ef4444',
                  color: '#fff',
                  padding: '10px 16px',
                  fontWeight: 700,
                  fontSize: 13.5,
                  borderRadius: 10
                }}
              >
                Çıkış Yap
              </button>
            </div>
          </div>
        </div>
      )}

      {showLogoutModal && (
        <div
          className="overlay logout-modal-overlay"
          style={{
            zIndex: 10001,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20
          }}
          onMouseDown={e => { if (e.target === e.currentTarget) setShowLogoutModal(false) }}
        >
          <div
            className="panel"
            style={{
              maxWidth: 360,
              width: '100%',
              background: 'var(--panel)',
              border: '1px solid var(--line)',
              borderRadius: 16,
              boxShadow: '0 20px 40px rgba(0,0,0,0.5)',
              padding: '24px 20px 18px',
              textAlign: 'center'
            }}
            onMouseDown={e => e.stopPropagation()}
          >
            <div style={{ fontSize: 40, lineHeight: 1, marginBottom: 12 }}>🚪</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text)', marginBottom: 8 }}>
              Çıkış Yapılsın mı?
            </div>
            <p style={{ fontSize: 13.5, color: 'var(--muted)', margin: '0 0 20px', lineHeight: 1.5 }}>
              <b style={{ textTransform: 'none' }}>{auth.email}</b> hesabından çıkmak
              istediğinize emin misiniz? Kayıtlarınız bulutta güvende kalır; aynı
              hesapla tekrar giriş yapabilirsiniz.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button
                type="button"
                className="btn"
                onClick={() => setShowLogoutModal(false)}
                style={{ padding: '10px 16px', fontWeight: 600, fontSize: 13.5, borderRadius: 10 }}
              >
                Vazgeç
              </button>
              <button
                type="button"
                className="btn danger"
                onClick={async () => {
                  setShowLogoutModal(false)
                  await api.signOut()
                  notify('Çıkış yapıldı')
                }}
                style={{
                  background: '#ef4444',
                  borderColor: '#ef4444',
                  color: '#fff',
                  padding: '10px 16px',
                  fontWeight: 700,
                  fontSize: 13.5,
                  borderRadius: 10
                }}
              >
                Çıkış Yap
              </button>
            </div>
          </div>
        </div>
      )}

      {pendingUpdate && (
        <UpdateModal
          update={pendingUpdate}
          onClose={() => {
            if (pendingUpdate?.buildTime) rememberDismissedUpdate(pendingUpdate.buildTime)
            setPendingUpdate(null)
          }}
        />
      )}

      {showVersionModal && (
        <VersionHistoryModal
          onClose={() => setShowVersionModal(false)}
          onOpenUpdate={upd => setPendingUpdate(upd)}
          onNotify={notify}
        />
      )}

      <PhotoViewer />
    </div>
  )
}