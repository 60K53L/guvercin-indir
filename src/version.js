export const APP_VERSION = '1.0.122'
export const BUILD_TIME = '20261230-1256'

/**
 * Herkese açık indirme bağlantıları.
 *
 * Firebase Hosting (Spark / ücretsiz plan) çalıştırılabilir dosya (APK)
 * barındırmadığı için APK, herkese açık bir GitHub deposunun sürüm ekinde
 * tutulur. "releases/latest/download/guvercin.apk" bağlantısı sabittir ve
 * her yeni sürümde en güncel APK'yı verir.
 */
export const APK_DOWNLOAD_URL =
  'https://github.com/60K53L/guvercin-indir/releases/latest/download/guvercin.apk'

/**
 * Sürüme göre değişiklik listesi (sürüm anahtarlı sözlük).
 *
 * ÖNEMLİ: Bu NESNE kümülatif bir liste DEĞİLDİR. "Bu güncellemede neler var"
 * penceresi yalnızca ilgili sürümün maddelerini gösterir. Eskiden tek bir
 * dizi tutuluyor ve yayın betiği TÜM diziyi version.json'a yazıyordu; bu
 * yüzden pencere her sürümde geçmişi de gösterip 10+ maddelik uzun liste
 * oluyordu.
 *
 * Yeni sürüm çıkarırken: APP_VERSION'ı artır ve buraya 'X.Y.Z' anahtarıyla
 * SADECE o sürümün yeniliklerini ekle.
 */
export const CHANGELOG = {
  '1.0.122': [
    "KLİPS NUMARA ÖNERİSİ VE EŞ SEÇME EKRANINDAKİ YAZMA GECİKMELERİ MEMOİZE EDİLDİ"
  ],
  '1.0.121': [
    "KUŞ DÜZENLEME FORMUNDA YAZI YAZARKEN OLUŞAN AKRABALIK VE ADAY LİSTESİ YENİDEN HESAPLAMA GECİKMESİ GİDERİLDİ"
  ],
  '1.0.120': [
    "SAĞ/SOL KLİPS RENGİ BULUCUDA TÜM RENKLER İÇİN TAM KLİPS EŞLEŞMESİ SAĞLANDI"
  ],
  '1.0.119': [
    "KÜNYELER FİLTRESİNDE ALT DİZE EŞLEŞMESİ KALDIRILDI (SADECE TAM KÜNYE EŞLEŞİR)"
  ],
  '1.0.118': [
    "SİMÜLATÖR KOSTÜM VE RENK TİPİ VARSAYILANI SEÇİNİZ YAPILDI"
  ],
  '1.0.117': [
    "SİMÜLATÖRDE DİŞİ VE ERKEK İÇİN KÜMES BAZINDA SEÇİM TİKLERİ"
  ],
  '1.0.116': [
    "KLİPS RENGİNİN KOSTÜMÜ BOZMASI GİDERİLDİ VE SİMÜLATÖRE DİĞER KÜMESLERDEN EŞ SEÇİMİ EKLENDİ"
  ],
  '1.0.115': [
    "SİMÜLATÖRE SOY, KARDEŞ VE ÖNCEKİ YAVRU TİK SEÇENEKLERİ EKLENDİ"
  ],
  '1.0.114': [
    "CANLI KÜMES YAVRU ORANLARI VE TÜM IRKLAR İÇİN EŞLEŞTİRME SİMÜLATÖRÜ"
  ],
  '1.0.113': [
    "4-FİLAMENT PLANLAYİCİ VE SAYACLARDA LİSTEDE OLAN (İNSETTİNGS) KLİPSLER BASİLACAK SAYİLMADİ"
  ],
  '1.0.112': [
    "CİNSLER VE ILAC KATEGORİLERİ BOLMELERİ AC/KAPAT (VARSAYİLAN KAPALİ) YAPİLDİ"
  ],
  '1.0.111': [
    "AYARLAR VE KUS EKLE KLİPS EKLEME/SİLME/ADLANDİRMA İSLEMLERİ ANİNDA VERİTABANİNA KAYDEDİLİYOR",
    "FARKLİ KUMES KONTROLUNDE ANNE-BABA-YAVRU SOY BAGİ TEK AİLE SAYİLDİ"
  ],
  '1.0.110': [
    "SADELESTİRME PLANİ İCİNE FARKLİ KUMESTE AYNİ RENK SERBEST TİKİ EKLENDİ"
  ],
  '1.0.109': [
    "MOBİL KLİPS KARTİ 102PX VE Y/E KİSALTMALARİYLA TUM ETİKETLER GORUNUR YAPİLDİ"
  ],
  '1.0.108': [
    "KUS LİSTESİ KLİPS KARTLARİ SABİT BOYUT VE FİTFONTSİZE DİNAMİK SİGDİRMA"
  ],
  '1.0.107': [
    "SADELESTİRME PLANİ SATİRLARİNA GORUNUR NEDEN ACİKLAMASİ VE DEGİSİRSE IYİ OLUR BOLUMU EKLENDİ"
  ],
  '1.0.106': [
    "SADELESTİRME PLANİ TABAN ONEM SİRASİ (SARI>BEYAZ>TURUNCU, KIRMIZI>SIYAH>MOR)"
  ],
  '1.0.105': [
    "SADELESTİRME PLANİ ALTİNA KUMES İCİ TEK TABAN ONERİLERİ EKLENDİ"
  ],
  '1.0.104': [
    "SADELESTİRME PLANİ İCİNE KUMES SECİM TİKLERİ EKLENDİ"
  ],
  '1.0.103': [
    "KLİPS KOMBİNASYONLARİ + EKLE BUTONU ANİNDA VERİTABANİNA KAYDEDİLİYOR",
    "KLİPSCOMBİNATİONSCARD İCİNE SADELESTİRME PLANİ BUTONU EKLENDİ",
    "CIKOLATA İRKİ SARİ GRUBU KURALLARİNA EKLENDİ"
  ],
  '1.0.102': [
    "YENİ EKLENEN KUSLARİN ASİ DURUMU VARSAYİLAN OLARAK ASİSİZ BASLATİLDİ"
  ],
  '1.0.101': [
    "CAPRAZ RENK ONCELİGİ VE DİGER İRK CAKİSMA KONTROLU EKLENDİ",
    "SUTLU KAHVERENGI RENGİ KARAMEL OLARAK GUNCELLENDİ VE UST RENKLERE DAHİL EDİLDİ"
  ],
  '1.0.100': [
    "KALİCİ 3+3 TABAN KURALİ (SARI/TURUNCU/BEYAZ - KIRMIZI/SIYAH/MOR) VE TERS YON ONCELİK KONTROLU"
  ],
  '1.0.99': [
    "3D YUVALİK KARTİ KUS GORSELLERİ ARKASINA KONTRAST KAPSUL EKLENDİ"
  ],
  '1.0.98': [
    "3D KUMES YUVALİK KARTİ DİKEY GENİSLETİLİP TUM KUSLARİN CİNS GORSELLERİ EKLENDİ"
  ],
  '1.0.97': [
    "ROOFPLAN3D KUMES YERLESİMİ GERCEK OLCULERE GORE CAKİSMASİZ DUZELTİLDİ"
  ],
  '1.0.96': [
    "3D KUMES YUVALİK KLİPS ETİKETİNE CİNS RESMİ EKLENDİ"
  ],
  '1.0.95': [
    "İSEMPTYSLOTKLİPS BUYUK HARF TRSEARCH ESLESMESİ DUZELTİLDİ"
  ],
  '1.0.94': [
    "BOS SLOT HEM KUS FORMUNDA (TEK/CİFT MOD) HEM LİSTE FİLTRESİNDE HER ZAMAN GORUNSUN"
  ],
  '1.0.93': [
    "CMYK 4 RENKLİ BOS SLOT KLİPSİ VE LİSTEDE EN ALT SİRALAMA"
  ],
  '1.0.92': [
    "KLİPS CAKİSMALARİNDA TAHTA KUMES VE MİSRİ CİNSİ KUSLAR FİLTRE DİSİ BİRAKİLDİ"
  ],
  '1.0.91': [
    "TABAN FİLTRESİ SONRADAN EKLENEN TABAN RENKLERİNİN KOMBİNASYONLARİNİ DA GOSTERSİN"
  ],
  '1.0.90': [
    "GÜVENLİK, PERFORMANS VE ALTYAPI İYİLEŞTİRMELERİ"
  ],
  '1.0.89': [
    "KLİPS KOMBİNASYONLARİNDA HARİC BİRAKİLACAK RENK SECİMİ"
  ],
  '1.0.88': [
    "AYARLAR BOLUMUNE KLİPS RENK KOMBİNASYONLARİ VE 4-FİLAMENT BASKİ PLANLAYİCİ EKLENDİ"
  ],
  '1.0.87': [
    "LİSTE/EKRAN FİLTRELERİNİN GERİ DONUSTE KORUNMASİ VE CİNSİYETİ BELLİ DEGİL FİLTRESİ"
  ],
  '1.0.86': [
    "3 RENKLİ KLİPSLER SİRALAMADA KLİPSSİZ VE GİDENLERİN USTUNDE EN ALTTA LİSTELENSİN"
  ],
  '1.0.85': [
    "BİRDFORM ACİLİRKEN NORM REFERENCEERROR HATASİ GİDERİLDİ"
  ],
  '1.0.84': [
    "BABA/ANNE SAG AYAK KLİPS RENGİ DEGİSTİGİNDE ESİ VE YAVRULARİ DA GUNCELLEME SECENEGİ"
  ],
  '1.0.83': [
    "TERS RENK KLİPS ONAYLİ UYARİ VE KUS FORMUNDAN EKLENEN KLİPSLERİN AYARLARA KAYDİ"
  ],
  '1.0.82': [
    "YETİSKİN KUSLARDA OTOMATİK YUVALİK İSİMLERİ ENGELLENSİN VE TEMİZLENSİN",
    "SAG AYAKTA GC YERİNE ANNE/BABA SECİMİ VE OTOMATİK ETİKETLEME"
  ],
  '1.0.81': [
    "SATİLAN VEYA KACAN KUSLARİN KLİPSİ AKTİF KUSLARİ ENGELLEMESİN"
  ],
  '1.0.80': [
    "ÇATI PLANINDA KAPILARIN KAYBOLMA SORUNU GİDERİLDİ, KÜMES KONUMLARINI TOPLU KİLİTLEME VE KÜMES İÇİNİ AÇ BUTONU KONUMU DÜZENLENDİ"
  ],
  '1.0.79': [
    "ÇATI PLANINDA KÜMESLERİN ÇATI SINIRINI AŞMASI ENGELLENDİ VE 4 YÖNLÜ KAPI DÖNDÜRME DÜZELTİLDİ"
  ],
  '1.0.78': [
    "ÇATI PLANINDA 4 YÖNE (0/90/180/270°) DÖNDÜRME VE HIZLI HİZALAMA (SAĞA/SOLA/ARKAYA/ÖNE YASLA, ORTALA) BUTONLARI EKLENDİ"
  ],
  '1.0.77': [
    "ÇATI PLANINDA KÜMESLERİN GERÇEK KAPI KONUMU GÖRÜNÜR YAPILDI VE ÇAKIŞMA UYARISI SAYFA KAYDIRMAYAN POP-UP HALİNE GETİRİLDİ"
  ],
  '1.0.76': [
    "ÇATI GENEL PLANINDA SÜRÜKLEME YÖNÜ DÜZELTİLDİ VE TERS FARE SEÇENEĞİ EKLENDİ"
  ],
  '1.0.75': [
    "KÜMES 3D AÇILIŞINA TEPEDEN ÇATI GENEL PLANI (KÜMES DİZİLİMİ VE BOŞ ALAN EKLEME) EKLENDİ",
    "İÇERİ GİR BUTONU BASILINCA DIŞARI ÇIK OLARAK ÇALIŞIR HALE GETİRİLDİ"
  ],
  '1.0.74': [
    "KÜMES 3D'DE MOBİL ZOOM (2 PARMAK + +/- BUTONLARI), %600 YAKINLAŞTIRMA VE İÇERİ GİR BAKIŞI EKLENDİ",
    "ELLE GÜNCELLEMELERİ DENETLE DEDİĞİNDE DAHA ÖNCE KAPATILAN OTA GÜNCELLEMESİNİN TEKRAR BULUNMASI SAĞLANDI"
  ],
  '1.0.73': [
    "KÜMES 3D'DE 4 DUVARA TEK TIKLA BLOK EKLEME VE DUVARLAR ARASI SÜRÜKLEYEREK TAŞIMA EKLENDİ"
  ],
  '1.0.72': [
    "KÜMES 3D'DE SON KALAN YUVALIK BLOĞUNU DA SİLEBİLME EKLENDİ"
  ],
  '1.0.71': [
    "KÜMES 3D YERLEŞİM PLANLAYICI EKLENDİ (ÖLÇÜLÜ 3D SAHNE, YUVALIK VE KAPI SÜRÜKLEME/KİLİTLEME, KESİM ÖZETİ)",
    "KÜMES 3D'DE KUŞLARI BAĞLA TİKİ İLE YUVADAKİ KLİPS RENGİ VE YAVRU GÖSTERİMİ EKLENDİ"
  ],
  '1.0.70': [
    "EVLATLİK PROFİLİNDE BAKİCİ KUSUN ADİ YERİNE KLİPS RENGİ/KUNYESİ GOSTERİLSİN"
  ],
  '1.0.69': [
    "KUMES BAZLİ YUVALİK/CİFTHANE AYRİMİ VE CAKİSAN BAKİCİ BAGİNİN ENGELLENMESİ",
    "YENİ YAVRU KAYDİNDA ASİLAR ASİSİZ BASLASİN VE BACKUP.JSX TRSEARCH İMPORTU",
    "DAMİZLİK VE ESLİ KUSLARA 2 DOZ ASİ ZORUNLULUGU, YAVRU ASİSİ SERBEST BİRAKİLDİ",
    "CHORE(RELEASE): 1.0.68 OTA YAYİNİ TAMAMLANDİ"
  ],
  '1.0.68': [
    "SİLİNMİŞ, ÖLMÜŞ VEYA KAÇMIŞ YAVRULARIN DAMIZLIKLARIN ALTINDA EVLATLIK GÖRÜNMESİNE YOL AÇAN HATA DÜZELTİLDİ",
    "KÜMES ADINA VEYA UÇAN DURUMUNA GÖRE BAKICILIK KISITLAMALARI KALDIRILDI, TÜM KUŞLARIN BAKICILIK YAPABİLMESİ SAĞLANDI",
    "ÖZ ANNE VE BABALARIN KENDİ YAVRULARINA SAHTE EVLATLIK ROZETİ ALMASI ENGELLENDİ",
    "ÇİFTHANE DIŞINDAKİ KÜMESLERDE OTOMATİK EŞLEŞTİRME KALDIRILDI, SAHTE BAKICI BAĞLARI ENGELLENDİ",
    "KUŞ SİLİNDİĞİNDE ARDINDAN KALAN YETİM BAKICI BAĞLARI VE EVLATLIK REFERANSLARI İÇİN OTOMATİK TEMİZLEME (SELF-HEALING) EKLENDİ"
  ],
  '1.0.65': [
    "GÜVERCİN PROFİL KARTLARINA VE FORMUNA 2 DOZ AŞI TAKİP SİSTEMİ EKLENDİ",
    "MEVCUT YETİŞKİN KUŞLARIN AŞILARI YAPILDI KABUL EDİLDİ; 12.11 VE 24.11 GİRİŞLİ YAVRULARA 1. DOZ AŞI OTOMATİK EŞLENDİ",
    "2 DOZ AŞISI TAMAMLANAN YETİŞKİN KUŞLARDA AŞININ YANLIŞLIKLA GERİ ALINMASINI ENGELLEYEN KİLİT KORUMASI EKLENDİ",
    "GRİ KLİPSLİ VE TÜM YAVRU KUŞLARDA AŞI DOZLARI KİLİTTEN MUAF TUTULDU, SERBEST YÖNETİM VE ANLIK TEPKİ (0 MS) SAĞLANDI",
    "YENİ KUŞ GİRİŞİNDE KLİPS SEÇİLDİĞİNDE İLK NUMARANIN OTOMATİK 01 OLARAK BAŞLAMASI SAĞLANDI",
    "AŞI GÜNCELLEMELERİNDE YUVALIK VE ÇİFTHANE NUMARASININ SİLİNMESİ ÖNLENDİ, EŞ VE EBEVEYNDEN OTOMATİK KURTARMA (SELF-HEALING) EKLENDİ",
    "APP.JSX BİLEŞENİNDE RESOLVEBIRDCOOPID EKSİK IMPORT HATASI GİDERİLDİ"
  ],
  '1.0.63': [
    "AYARLAR > KLİPS RENGİ BÖLÜMÜNE DÜZ RENKLERDEN YENİ ÇİFT RENK KOMBİNASYONU ÜRETİCİSİ VE TEK TIKLA EKLEME DESTEĞİ EKLENDİ (BEJ VE NEON HARİÇ, SADECE DÜZ YEŞİL BAZLI)",
    "MEVCUT ÇİFT RENKLER VE TERS SIRALI KOMBİNASYONLAR ÖNERİLERDEN VE LİSTELERDEN OTOMATİK OLARAK ELENDİ",
    "FARKLI KÜMESLERDEKİ KUŞLARDA AYNI ÇİFT RENK KOMBİNASYONUNUN TERS SIRAYLA KULLANILABİLMESİNE İZİN VERİLDİ",
    "KAHVERENGİ ÇİFT RENKLİ KLİPSLERDE ROZETLERİN DÜZ RENK GÖRÜNMESİNE YOL AÇAN TEKİL RENK ÇAKIŞMASI DÜZELTİLDİ",
    "KLİPS ADLARININ KARTLARDA VE ÖNERİLERDE KIRPILMASI (ÜÇ NOKTA) GİDERİLDİ, TAM İSİMLER FERAH GENİŞLİKTE GÖRÜNÜR HALE GETİRİLDİ"
  ],
  '1.0.62': [
    "YAVRULUKTAN ÇIKAN KUŞA DİŞİ VEYA ERKEK CİNSİYET SEÇİLDİĞİNDE YUVALIK VE ÇİFTHANE NUMARASI OTOMATİK KALDIRILIR, DURUMU BOŞTA YAPILIR",
    "YUVAYA YAVRU BAĞLAMA KURALI GÜÇLENDİRİLDİ: SADECE AYNI KÜMESTE OLAN VE MEVCUT EŞLE ORTAK OLAN GERÇEK YAVRULAR ETKİLENİR; FARKLI KÜMESTEKİ VEYA ESKİ EŞLERDEN OLAN YETİŞKİN YAVRULAR ASLA YUVAYA BAĞLANMAZ"
  ],
  '1.0.61': [
    "KÜMES DEĞİŞTİRİLİRKEN VEYA ÇİFTHANEYE TAŞINIRKEN 'AİLESİ DE BİRLİKTE TAŞINSIN' ONAYI VE HEDEF ÇİFTHANE NUMARASI GİRİŞİ EKLENDİ"
  ],
  '1.0.60': [
    "ÇİFTHANE KÜMESİNDE ÇİFTHANE NUMARASINA GÖRE ÖZEL KAFES KUTULARI GRUPLAMASI VE SIRALAMASI SAĞLANDI",
    "EVLATLIK YAVRULARIN BAKICI ÇİFTİN ÇİFTHANESİNDE VE ALTINDA LİSTELENMESİ SAĞLANDI, MÜKERRER BOŞ GRUPLAR KALDIRILDI",
    "KUŞ FORMUNDA ÇİFTHANE NO VE YUVA NO ALANLARI KÜMESE GÖRE AYRIŞTIRILDI",
    "DAMIZLIK VE DİĞER KÜMESLER İÇİN 2. YUVA NO (YENİ KULUÇKA / YEDEK FOLLUK) DESTEĞİ EKLENDİ",
    "BİR KUŞA YUVALIK NUMARASI ATANDIĞINDA HAZIRDAKİ EŞİ VE DURUMU YAVRU OLAN YAVRULARI OTOMATİK OLARAK O YUVAYA TAŞINIR",
    "ANNE KUŞA 2. YUVA GİRİLDİĞİNDE EŞİNE DE KOPYALANIR, BÜYÜMEKTE OLAN MEVCUT YAVRULAR 1. YUVADA KORUNUR"
  ],
  '1.0.58': [
    "YENİ YAVRU VE KUŞ GİRİŞİ YAPILDIĞINDA MEVCUDİYET KONTROLÜ OTOMATİK OLARAK YAPILMIŞ SAYILIYOR",
    "YAVRU GİRİŞİNDE ANNE VE BABA SEÇİLİRKEN YAVRUNUN KLİPS RENGİYLE TAM EŞLEŞEN KUŞLAR EN BAŞTA ÇIKIYOR",
    "ANNE SEÇİLDİĞİNDE BABA LİSTESİNDE ANNENİN MEVCUT EŞİ EN TEPEDE ÖNERİLİYOR",
    "UYGULAMA BAŞLIĞINDAKİ ROZETE TIKLAMADAN GÖRÜLEBİLEN ANLIK SÜRÜM NUMARASI EKLENDİ",
    "SAYA DIŞINDAKİ IRKLAR (TİP, BANGO, MISRİ VB.) İÇİN AYNI RENKTE KLİPS SEÇİLEBİLMESİNE İZİN VERİLDİ"
  ],
  '1.0.56': [
    "GÜVERCİN KARTINDAKİ 'MEVCUT EŞ' SATIRI KALDIRILDI"
  ],
  '1.0.55': [
    "GÜVERCİN KARTININ TEPESİNDEKİ BAŞLIK SADECE KLİPS VE KÜNYE ROZETİ OLARAK AYARLANDI; ARKA PLANINA GERÇEK KLİPS VE SOY RENKLERİ İŞLENDİ"
  ],
  '1.0.54': [
    "BİLGİLER TABLOSUNDA 'AYIRICI İŞARET' SATIRI MEVCUT EŞ İLE KÜMES ARASINA TAŞINDI",
    "ANNE VE BABA BİLGİSİ SEÇİLİ TÜM KUŞLARIN HAT/SOY ALANI 'BİZİM YAVRU' OLARAK GÜNCELLENDİ"
  ],
  '1.0.53': [
    "AYARLAR MENÜSÜNDEKİ TÜRKÇE KARAKTER VE EMOJİ KODLAMA SORUNU (MOJIBAKE) TAMAMEN DÜZELTİLDİ",
    "GÜVERCİN PROFİL KARTINDA EN BAŞA BÜYÜK VE BELİRGİN AD BİLGİSİ EKLENDİ",
    "BİLGİLER TABLOSU YENİDEN SIRALANDI: EN BAŞTA AD, ALTINDA CİNSİYET, ALTINDA CİNSİ, ALTINDA TIKLANABİLİR MEVCUT EŞ BİLGİSİ, ALTINDA KÜMES VE DURUM DÜZENİ UYGULANDI",
    "KİMLİK KARTINDAKİ GEREKSİZ 'LİSTEDE SAĞ AYAK RENGİYLE GRUPLANIYOR' AÇIKLAMA SATIRI KALDIRILDI",
    "YAVRU KUŞ FORMUNDAKİ GEREKSİZ AÇIKLAMA KUTUSU KALDIRILDI",
    "YAVRU CİNSİYETİ SEÇİLEN KUŞLARIN PROFİL VE LİSTE KARTLARINDA CİNSİYETİN '—' YERİNE YEŞİL 'YAVRU' ROZETİ OLARAK GÖRÜNMESİ SAĞLANDI",
    "YENİ YAVRU EKLENİRKEN HAT / SOY ALANININ OTOMATİK OLARAK 'BİZİM YAVRU' GELMESİ SAĞLANDI"
  ],
  '1.0.51': [
    "YENİ KUŞ EKLERKEN TEPEDEKİ KÜMES SEÇİM ALANI KALDIRILDI; KUŞLAR OTOMATİK OLARAK ÖNCEDEN SEÇİLMİŞ AKTİF KÜMESE EKLENİYOR"
  ],
  '1.0.50': [
    "SEÇİLEN KLİPS RENGİNE AİT GC DAMIZLIK ANNE VE BABA KUŞLAR LİSTENİN EN TEPESİNE GETİRİLİYOR; RENK VE KOD EŞLEŞTİRMELERİ GÜÇLENDİRİLDİ",
    "SEÇİCİ KARTLARINDA KLİPS VE KÜNYE RENKLERİ ÖNCELİKLİ HALE GETİRİLDİ; RENKLERİN BEYAZ GÖRÜNMESİ SORUNU DÜZELTİLDİ",
    "YAVRU KAYDINDA CİNSİYET ALANINA 'YAVRU' SEÇENEĞİ VE LİSTEYE '+ YENİ YAVRU' BUTONU EKLENDİ; DURUM KONTROLÜ OTOMATİKLEŞTİRİLDİ",
    "AYARLARDAKİ KLİPS LİSTESİ İLE KUŞLARIN ÜZERİNDEKİ TÜM KLİPS RENKLERİ (BEJ VB.) TAM EŞİTLENDİ"
  ],
  '1.0.48': [
    "YAVRU GİRİŞİNDE SEÇİLEN KLİPS RENGİNE AİT ANNE VE BABA KUŞLAR (GC DAMIZLIKLAR) ADAY LİSTESİNİN EN TEPESİNE GETİRİLİYOR",
    "MOBİLDE KUŞ DÜZENLEME FORMU AÇIKKEN (HAT/SOY, AD, NOTLAR VB.) KLAVYE AÇILDIĞINDA EKRAN YUKARI KAYDIRILARAK İLGİLİ SATIRIN GÖRÜNÜR KALMASI SAĞLANDI"
  ],
  '1.0.47': [
    "İŞLEM GEÇMİŞİ VE LOG KAYITLARI TÜM CİHAZLARLA (MOBİL & WEB) GERÇEK ZAMANLI EŞİTLENDİ; BAŞKA CİHAZDA YAPILAN TÜM DEĞİŞİKLİKLER KRONOLOJİK OLARAK ANINDA GÖRÜNTÜLENİYOR",
    "MOBİL UYGULAMA ARKA PLANDAN AÇILDIĞINDA OTOMATİK AKTİFLİK VE SON GÖRÜLME GÜNCELLEMESİ EKLENDİ; OTURUM GİRİŞLERİ LOG GEÇMİŞİNE İŞLENİYOR"
  ],
  '1.0.45': [
    "YAVRU ÇIKIŞ GÜNÜNDEN GERİYE DÖNÜK OTOMATİK YUMURTA TARİHİ HESAPLAMA EKLENDİ; 1. VEYA 2. YAVRU ÇIKTI SEÇİLDİĞİNDE 18 GÜNLÜK KULUÇKA VE 1. YUMURTA TARİHLERİ OTOMATİK DOLDURULUYOR",
    "YAVRU KUŞ KAYDINDA CİNSİYET, CİNSİ VE KLİPS NUMARASI ZORUNLULUĞU KALDIRILDI; FOLLUK VE YUVALIK NUMARASI İSTEĞE BAĞLI HALE GETİRİLEREK TEK TIKLA HIZLI YAVRU KAYDI SAĞLANDI"
  ],
  '1.0.44': [
    "ANNE/BABA SEÇİCİSİNE KÜMES FİLTRESİ EKLENDİ: UÇAN SAYA GİBİ BİR KÜMESTE KAYIT YAPARKEN BAŞKA KÜMESLERDEKİ ERKEK VE DİŞİ KUŞLAR DA SEÇİLEBİLİYOR",
    "KUŞ LİSTESİNDEKİ ALT SATIR BİLGİLERİ (AD, AYIRICI İŞARET, HAT/SOY, NOTLAR) FARKLI RENKLERLE GÖSTERİLİYOR; TEMALARA UYUMLU, YAZILAR KAYBOLMUYOR"
  ],
  '1.0.43': [
    "EŞ ATAMA PENCERESİNDE TÜM KÜMESLERDE HALİHAZIRDA EŞİ OLAN KUŞLARIN LİSTELENMESİ ENGELLENDİ; EŞLİ DİŞİ VE ERKEK KUŞLAR ADAY LİSTESİNDEN KALDIRILDI"
  ],
  '1.0.42': [
    "EŞLİ KUŞLAR BUTONUNA ÇİFT ADEDİ EKLENDİ; ÜST SATIRDA TOPLAM EŞLİ KUŞ SAYISI, ALT SATIRDA (X ÇİFT) OLARAK AYRI YAZILIYOR"
  ],
  '1.0.41': [
    "SOY AĞACI (PEDİGRE) GÖRÜNÜMÜ ORANTILANDI; KUŞ, 1. NESİL VE 2. NESİL GENİŞLİKLERİ DENGELENDİ, ANNE VE BABA BİLGİLERİ DAHA OKUNAKLI VE BELİRGİN HALE GETİRİLDİ",
    "KUŞLAR ARASI GEZİNME GEÇMİŞİ VE SABİT GERİ BUTONU EKLENDİ; YAVRU YA DA SOY AĞACINDA GEZİNİRKEN LİSTEYE DÖNMEDEN BİR ÖNCEKİ KUŞA ADIYLA TEK TIKLA DÖNÜLEBİLİYOR"
  ],
  '1.0.40-prev': [
    "DÜZ BEYAZ MISRİ VE MAVİ KANAT MISRİ IRK GÖRSELLERİ EKLENDİ; MISRİ AİLESİ VARYASYONLARI TAMAMLANDI"
  ],
  '1.0.39': [
    "ÜYE KAYIT DEFTERİ CİHAZ BAZLI HALE GETİRİLDİ; AYNI HESAP FARKLI CİHAZ/PLATFORMLARDA AYRI KAYIT OLARAK GÖRÜNÜYOR"
  ],
  '1.0.37': [
    "ÜYE KAYIT VE SÜRÜM TAKİBİ EKLENDİ; YÖNETİM PANELİNDEN YENİ ÜYELER, E-POSTA, UYGULAMA SÜRÜMÜ VE PLATFORM BİLGİSİ GÖRÜNTÜLENEBİLİYOR"
  ],
  '1.0.36': [
    "İLAÇ & AŞI SEKMESİNE TAKVİYELER & YEMLER ALT SEKMESİ EKLENDİ; TAKVİYE VE YEM KAYITLARI AYRI TUTULUYOR, ARANABİLİYOR VE KARTLARDAN DÜZENLENEBİLİYOR",
    "ANNE/BABA SEÇİM PENCERESİNİN ALTINA KAÇTI / SATILDI / ÖLDÜ SEÇENEKLERİ EKLENDİ; SEÇİLİNCE EBEVEYN BİLGİSİ ELLE YAZILABİLİYOR VE KAYITTA \"KAÇTI - AÇIK SARI BOZALI\" GİBİ GÖSTERİLİYOR"
  ],
  '1.0.35': [
    "KUŞ FORMUNDA CİNSİYET SEÇİM LİSTESİ KOYU ARKA PLAN İLE GÖSTERİLİYOR; YENİ CİNS EKLEME PENCERESİNDE YAZI ALANINA TIKLAYINCA PENCERE KAPANMIYOR",
    "SOL VE SAĞ AYAK KLİPS KARTLARI HER İKİ AYAKTA AYNI GENİŞLİKTE VE HİZALI GÖSTERİLİYOR; UZUN KLİPS ADLARI KARTA SIĞACAK ŞEKİLDE OTOMATİK KÜÇÜLÜYOR"
  ],
  '1.0.34': [
    "KUŞ FORMUNDA CİNSİYET SEÇİM LİSTESİ KOYU TEMA İLE GÖSTERİLİYOR; CİNSİ SEÇİM PENCERESİNDE YENİ CİNS YAZARKEN PENCERE KAPANMIYOR"
  ],
  '1.0.33': [
    "YAVRULAR TABLOSU SÜTUNLARI EKRANDAN ÖLÇÜLÜR; ARALARINDAKİ BOŞLUKLAR BİREBİR EŞİT OLUR VE ARTA KALAN ALAN SONDA TOPLANIR",
    "YAVRULAR VE TORUNLAR TABLOLARI AYNI SÜTUN GENİŞLİKLERİNİ PAYLAŞIR; SÜTUN BAŞLIKLARI SATIRLARLA KAYMAZ",
    "YAVRULAR TABLOSUNDA CİNSİYET VE KÜMES ÇERÇEVELERİ EŞİT BOYUTLU; YAZILAR ÇERÇEVE İÇİNDE VE SÜTUN BAŞLIĞININ ALTINDA ORTALANIYOR",
    "YAVRULAR TABLOSU SÜTUNLARI İÇERİĞE GÖRE SABİT PİX GENİŞLİĞE AYARLANDI; ARTA KALAN BOŞLUK SON SÜTUNDA TOPLANIYOR, YAVRULAR VE TORUNLAR TABLOLARI AYNI HIZAYI KORUYOR",
    "YAVRULAR TABLOSUNDA KÜNYE KARTLARI 200 PİX GENİŞLİĞE ÇIKARILDI; UZUN KÜNYE ADLARI GERÇEK METİN ÖLÇÜMÜYLE KARTA SIĞACAK ŞEKİLDE OTOMATİK KÜÇÜLTÜLÜYOR"
  ],
  '1.0.32': [
    "YAVRULAR TABLOSUNDA KÜNYE–AD–BABASI–CİNSİYET SÜTUNLARI SOLA YAKLAŞTIRILDI; GEREKSİZ BOŞLUKLAR AZALTILDI, KÜNYE KARTLARI EŞİT GENİŞLİKTE VE METİN OTOMATİK BOYUTLANDIRILIYOR"
  ],
  '1.0.31': [
    "KUŞ LİSTESİ SONUÇ SAYISINDA ÖLEN/KAÇTI/SATILDI KUŞLAR SAYILMIYOR; TOPLAM SADECE MEVCUT KUŞLARI KAPSIYOR",
    "ÖLEN / KAÇTI / SATILDI GRUBUNUN ALTINA \"BURADAKİ KUŞLAR TOPLAM HESABA DAHİL DEĞİLDİR\" BİLGİ NOTU EKLENDİ",
    "YAVRULAR TABLOSUNDAKİ KÜNYE KARTLARI AYNI BOYUTTA VE METİN ORTALI GÖSTERİLİYOR"
  ],
  '1.0.30': [
    "OTA GÜNCELLEME PENCERESİNDE YENİLİK LİSTESİ VARSAYILAN OLARAK İLK 2 MADDEYLE SINIRLANDI; KALAN MADDELER AŞAĞI OK (▼) İLE AÇILIP KAPANABİLİYOR"
  ],
  '1.0.29': [
    "DOĞRUDAN YAVRULAR VE TORUNLAR AYRI KARTLARDA GÖSTERİLİYOR; TORUNLAR BÖLÜMÜ ALT KART OLARAK AYRILDI",
    "YAVRULAR TABLOSUNA AYRI KÜMES SÜTUNU EKLENDİ; KUŞUN BULUNDUĞU KÜMES ROZET OLARAK ORADA GÖSTERİLİYOR, AD HÜCRESİNDEN KÜMES ROZETİ KALDIRILDI",
    "YAVRULAR TABLOSUNA BABASI SÜTUNU EKLENDİ; BABANIN MEVCUT KÜNYESİ VE VARSA ADI TEK PARÇA GÖSTERİLİYOR (ÖR. BEYAZ KLİPS-GC BABAÇ)",
    "YAVRULAR LİSTESİ BABALARIN YAVRU SAYISINA GÖRE SIRALANIYOR; EN ÇOK YAVRUSU OLAN BABA ÖNCE GELİYOR",
    "GENİŞ WEBAPP TABLOSUNDA KÜNYE–AD ARASI DARALTILDI; AD VE CİNSİYET SÜTUNLARI HİZALI KALDI",
    "YAVRULAR EKRANINDA KÜMES VE BABASI BİLGİLERİ MOBİL KARTLARDA AYRI SATIR OLARAK EKLENDİ"
  ],
  '1.0.28': [
    "CİNS (IRK) LİSTESİ ARTIK KÜMES BAZINDA TUTULUYOR; BİR KÜMESTE EKLENEN CİNSLER DİĞER KÜMESLERİN FORM VE FİLTRELERİNDE GÖRÜNMÜYOR",
    "KÜMES AYARLARINDA HER KÜMES İÇİN AYRI CİNS LİSTESİ DÜZENLENEBİLİYOR; KLİPS RENKLERİ ORTAK KALMAYA DEVAM EDİYOR",
    "AYNI KLİPS (ÖR. SİYAH-SARI) ARTIK FARKLI KÜMESLERDE FARKLI KUŞLARA TAKILABİLİYOR; TEKİLLİK KONTROLÜ KÜMES BAZINDA YAPILIYOR",
    "DURUM ADI \"UÇAN KÜMESİ\" YERİNE \"UÇAN KUŞ\" OLARAK GÖSTERİLİYOR; KAYITLI DEĞER VE ESKİ KAYITLAR DEĞİŞMEDİ",
    "EŞLİ KUŞLAR EKRANI EŞİ BAŞKA KÜMEDE OLAN KUŞU \"SİLİNMİŞ\" GİBİ GÖSTERMİYOR; KÜMES ROZETİYLE BİRLİKTE GERÇEK KUŞ OLARAK LİSTELENİYOR",
    "EŞLİ KUŞLAR EKRANINA SAYIM DÖKÜMÜ EKLENDİ: EŞLİ KUŞ, AYNI KÜMESDE ÇİFT, EŞİ BAŞKA KÜMEDE, KOPUK KAYIT VE EŞSİZ KUŞ SAYILARI AYRI AYRI GÖSTERİLİYOR",
    "KUŞU GERÇEKTEN SİLİNMİŞ ÇİFTLEŞME KAYITLARI AYRI BÖLÜMDE, EKSİK TARAFIN KİMLİĞİYLE LİSTELENİYOR; EŞİ OLMAYAN KUŞLARIN TAM LISTESI DE GÖSTERİLİYOR",
    "YAVRULAR EKRANI ORTAK: BAŞKA KÜMESE TAŞINAN YAVRU ANNE/BABANIN YAVRULAR VE EŞLİ KUŞLAR LİSTESİNDE KALIYOR; YANINDA KÜMES ROZETİ GÖSTERİLİYOR",
    "EŞLİ KUŞLAR PENCERESİNDEKİ AÇIKLAMA, SAYIM VE BÖLÜM BAŞLIKLARI ORTALANDI; KAPAT DÜĞMESİ TAM GENİŞLİK VE ORTALI HALE GETİRİLDİ"
  ],
  '1.0.27': [
    "KÜMES DEĞİŞTİRİLDİĞİNDE EŞ, YAVRU VE EBEVEYNLERLE SOY BAĞI KORUNUYOR; DİĞER KÜMESTEKİ AKRABALAR KUŞ DETAYINDA KÜMES ROZETİYLE GÖRÜNÜYOR",
    "ESKİ KÜMESTE KALAN YAVRULARIN BABA/ANNE BİLGİSİ ARTIK \"BİLİNMİYOR\" GÖRÜNMÜYOR; SOY AĞACI, KARDEŞLER VE AKRABALAR TAM VERİDEN HESAPLANIYOR",
    "KUŞ FORMUNDA BAŞKA KÜMESTEKİ MEVCUT ANNE/BABA SEÇİLİ KALIYOR; \"BAŞKA KÜMES\" ETİKETİ VE UYARI GÖSTERİLİYOR, KAYDETMEDE BAĞ KOPMUYOR",
    "EŞLİ KUŞ SAYACI, EŞİ BAŞKA KÜMESTE OLAN KUŞU DA EŞLİ SAYIYOR"
  ],
  '1.0.26': [
    "ÇOKLU KÜMES DESTEĞİ: AYNI HESAPTA 3 AYRI KÜMES TANIMLANABİLİYOR; ÜST ÇUBUKTAN KÜMES SEÇİLEREK YALNIZCA O KÜMESİN KUŞLARI VE KAYITLARI GÖSTERİLİYOR",
    "KÜMES AYARLARI KARTI: KÜMES EKLEME, ADLANDIRMA, RENK SEÇME, SIRALAMA VE SİLME; SİLİNEN KÜMESİN KUŞLARI SEÇİLEN HEDEF KÜMESE TAŞINIYOR",
    "SON SEÇİLEN KÜMES HATIRLANIYOR; \"TÜM KÜMESLER\" GÖRÜNÜMÜ İSTEĞE BAĞLI VE VARSAYILAN DEĞİL",
    "KUŞ KİMLİK KARTINDA KÜMES DEĞİŞTİRİLİRKEN ONAY PENCERESİ GÖSTERİLİYOR; EŞLEŞME, KULUÇKA, TEDAVİ VE AŞI KAYITLARININ NASIL ETKİLENECEĞİ AÇIKLANIYOR",
    "KUŞ FORMUNDA KÜMES ALANI, KÜMESE GÖRE EŞ/EBEVEYN SEÇİCİLERİ VE FARKLI KÜMESTEN EŞ SEÇİMİNDE UYARI EKLENDİ",
    "KUŞ LİSTESİNDE AKTİF KÜMES BANDI VE SONUÇ SAYISI GÖSTERİLİYOR; DİĞER KÜMESLERİN KUŞLARI LİSTELERDE VE SEÇİCİLERDE GÖRÜNMÜYOR"
  ],
  '1.0.25': [
    "ESKİ EŞLER LİSTESİNDE OLUŞAN MÜKERRER KAYITLAR VE SAHTE EŞLEŞMELER TEMİZLENDİ; TÜM YAVRULAR KORUNARAK TEKİLLEŞTİRİLDİ",
    "KUŞ DÜZENLENDİĞİNDE MEVCUT EŞİN TEKRAR ESKİ EŞLERE DÜŞMESİ VE ÇİFTLEŞME KOPYALARI OLUŞMASI ENGELLENDİ",
    "YENİ YAVRU KAYDEDİLİRKEN ANNE VE BABANIN HALİHAZIRDAKİ MEVCUT EVLİLİĞİNİN BOZULMASI ÖNLENDİ",
    "ESKİ EŞ EKLEME SEÇİCİSİNDE KUŞUN HALİHAZIRDAKİ MEVCUT EŞİNİN LİSTELENMESİ ENGELLENDİ",
    "ESKİ EŞ VE EŞLEŞME PENCERELERİ MODAL VE BUTON DÜZENİ STANDARTLARA UYGUN OLARAK YENİLENDİ"
  ],
  '1.0.24': [
    "DURUM FİLTRESİNDE KAÇTI, ÖLÜ VE SATILDI SEÇENEKLERİ EN ALTA TAŞINDI; AKTİF DURUMLAR LİSTEDE ÖNCELİKLİ SIRALANIYOR",
    "KULUÇKA KARTLARINDA POPUP KALDIRILDI; DETAYLAR KUŞLAR SEKMESİNDEKİ GİBİ DOĞRUDAN AŞAĞI AÇILAN AKORDİYON KART ŞEKLİNDE AÇILIYOR",
    "KULUÇKA KARTINDA ANNE VE BABA BİLGİLERİ YAN YANA TEK SATIRI PAYLAŞACAK VE YAZILARI DİKEY/YATAY TAM ORTALANACAK ŞEKİLDE DÜZENLENDİ",
    "KULUÇKA HIZLI SONUÇ BUTONLARI (1 YAVRU ÇIKTI, 2 YAVRU ÇIKTI, BOŞ ÇIKTI, KIRILDI) TEK SATIRDA EŞİT 4 SÜTUN OLARAK HİZALANDI",
    "GENİŞ KÜNYE VE KLİPSLERİN KARTLARDAN TAŞMASINI ENGELLEYEN OTOMATİK BOYUTLANDIRMA VE STANDART 6PX ROZET YAPISI UYGULANDI"
  ],
  '1.0.23': [
    "KART ROZETLERİ (CİNSİYET, CİNSİ, KÜNYE NUMARASI, DURUM) STANDART 6PX RADİUS VE 22PX YÜKSEKLİĞE EŞİTLENDİ (ROZET KÖŞE STANDARDI)",
    "BEYAZ SARILARDAN GİBİ UZUN IRK İSİMLERİ İÇİN DİNAMİK YAZI BOYUTLANDIRMA VE SIKIŞTIRMA KURALI UYGULANARAK METİN KESİLMESİ ENGELLENDİ",
    "KULLANICININ PAÇALI VE DİK DURUŞLU KOSTÜM GÜVERCİNİ REFERANS ÇİZİMİNDEN SAF VEKTÖREL (SVG) IRK SİLUETLERİ ÜRETİLDİ VE ENTEGRE EDİLDİ",
    "KIRMIZI KOMPLE IRKININ RENGİ ÇAKAL İLE AYNI SICAK KESTANE KAHVESİ VE BEYAZ ÖNLÜKLÜ OLARAK AYARLANDI",
    "FİLTRE VE SEÇİCİ PENCERELERİNDE TÜM SEÇENEK BUTONLARI VE VAZGEÇ/İPTAL BUTONU SATIRI ORTALAYACAK ŞEKİLDE DÜZENLENDİ; BAŞLIK METİNLERİ × BUTONUNA BİNMEYECEK ŞEKİLDE KORUNDU"
  ],
  '1.0.22': [
    "KLİPS RENK GRUBU AÇILDIĞINDA ALT LİSTEDE TEKRARLANAN KART BİLGİLERİ KALDIRILDI: ÜST SATIRDA KÜNYE NUMARASI, CİNSİYET, CİNSİ VE DURUM; ALT SATIRDA İSİM, TEDAVİ, FEDERASYON, RENK VE HAT BİLGİLERİ (SATIR TAŞMASI YOK)",
    "CİNSİ (IRK) UZUN OLDUĞUNDA FONT KÜÇÜLTÜLEREK TEK SATIRDA KALIYOR; KIRMIZI KOMPLE GİBİ UZUN İSIMLER KISALTILMIYOR",
    "KÜNYE NUMARASININ KÜÇÜK ÇERÇEVESİ KLİPS KARTININ RENGİNDE BOYANIYOR; KOYU RENKLİ KARTLARIN DIŞINA ÇOK HAFİF PARLAK BEYAZ ÇİZGİ EKLENDİ (ANA KART KURALI GİBİ)",
    "KUŞ KİMLİK FORMUNDA CİNSİYET VE CİNSİ ETİKETLERİ KENDİ KUTULARININ ORTASINDA; CİNSİYET REHBERİ SAYFA ORTASINDA; DİĞER FİLTRE ETİKETLERİ DE KUTULARININ ORTASINA HİZLANDI"
  ],
  '1.0.21': [
    "TÜM EKRANLARDA NOKTALI İ YERİNE KÜÇÜK i: GİRİŞ, KUŞ LİSTESİ, KUŞ DETAYI, KUŞ FORMU, KULUÇKA, HASTALIK PANOSU, İLAÇLAR, AYARLAR VE TÜM PENCERELER (TAKİP → TAKiP, DİŞİ → DiŞi, KLİPS → KLiPS)",
    "ÜST ŞERİT, ALT MENÜ VE BİLDİRİM METİNLERİ DE AYNI ŞEKİLDE KÜÇÜK i İLE GÖRÜNÜYOR",
    "KUŞ LİSTESİ KLİPS RENK GRUBU KARTLARINDA SAYI VE CİNSİYET ROZETLERİ (8 KUŞ, 3D, 3E, 2?) RENKLİ KLİPS KARTININ HEMEN SAĞINA YASLANDI; KARTI AÇAN OK SAĞDA TEK BAŞINA",
    "VERİ KATMANI, KAYITLI DEĞERLER VE 7 LOGİN REGEX'İ DEĞİŞMEDİ; YEDEKLER BOZULMAZ"
  ],
  '1.0.20': [
    "SÜRÜM BİLGİSİ PENCERESİNDEKİ NUMARA ARTIK HER YAYINDA BİR ARTIYOR (YENİ MADDE OLDUĞUNDA); YAYIN BETİĞİ SÜRÜMÜ VE DEĞİŞİKLİK LİSTESİNİ BİRLİKTE GÜNCELLİYOR"
  ],
  '1.0.19': [
    "ROZET GENİŞLİĞİ 142PX OLARAK BELİRLENDİ: 360PX GENİŞLİĞİNDEKİ TELEFONLARDA SAĞ TARAF TAŞIYORDU; SAĞDAKİ ÖĞELER KÜÇÜLTÜLÜP OKA YASLANDI",
    "MARKA KARTı (GUVERCiN SOY TAKiP BETA) TELEFONDA TEK SATIRIN TAMAMINI KAPLIYOR; YAZı BÜYÜTÜLDÜ",
    "KART RENKLERi VE YAZILARI EŞiT GENiŞLİKTE (150px): DAHA SİMETRİK GÖRÜNÜM",
    "KUŞ LiSTESiNDE KART RENGi VE YAZISI ÖNCELiKLi: ROZET iÇERiĞiNE GÖRE BÜYÜR, SAYI VE CiNSiYET ROZETLERi SAĞDA OKA YASLANIR",
    "Klips renk grubu başlıkları ve özet satırı telefonda tek satıra sığdırıldı; yazılar küçültüldü ve kesilme (ellipsis) kaldırıldı — üç yazı da tam görünür",
    "\"Klips Rengiyle Bul\" ve \"Kontrolü Eksik\" butonlarından emojiler kaldırıldı",
    "KLİPS RENK GRUPLARI başlığı emojisi kaldırıldı, ortalandı ve altındaki grupları içine alan çizgili bir kart oldu; grup sayısı ve \"Tümünü Genişlet\" alt satırı paylaşıyor",
    "KLİPS RENK GRUPLARI başlığı büyütüldü; grup sayısı ve \"Tümünü Genişlet\" alt satırı eşit (50/50) paylaşıyor",
    "Güncelleme bildirimi artık yalnızca o yayının YENİ maddelerini gösteriyor; eski notlar tekrar listelenmiyor",
    "Eşleştirme & İslah Simülatörü kartı webapp ve APK ekranlarında tam ortalandı (başlık, açıklama ve aç/kapat butonu dengeli merkez yerleşime kavuşturuldu)",
    "Sağlık & Tedavi filtre butonları (🚨 Aktif Tedavide, 🟡 Karantina, ✅ İyileşenler, Tümü) APK ve mobilde tam 2+2 eşit genişlikte, ortalı ve hizalı hale getirildi",
    "Follukta Yavru Cinsiyeti Ayırt Etme Rehberi (Kafa/Gaga morfolojisi, tehdit refleksi ve paça kalınlığı göstergeleri)",
    "Kostüm, Renk ve Kapak Altı Islah Analizi (Çakal, Limoni, Kırmızı/Sarı Komple ve Beyaz ırklarında eşleştirme ve kapak altı risk hesaplama)",
    "Her ayak artık KENDİ künye numarasını taşıyor: sol ayağa ayrı, sağ ayağa ayrı numara (2 hane). Eski tek numara kaybolmaz, kodu olan ayağa taşınır",
    "Kuş listesinde ve profilinde künye iki satır: üstte sol ayak rengi ve numarası, altta sağ ayak rengi ve numarası",
    "Kuş kaydında numara kutusu renk seçicisinin yanına taşındı (Sol Ayak / Sağ Ayak satırları); Ad ve Cinsiyet tek satırda yan yana; \"Sonraki: 05\" önerisi ve \"bu renkte kayıtlı\" uyarısı artık ayağa göre çalışıyor",
    "Profilden \"listede göster\" tikiyle kuşun hangi ayak rengiyle gruplanacağı seçilebiliyor; tik konmazsa sol ayak öncelikli (eski davranış)",
    "Aynı ayak + aynı renk + aynı numara aynı cinsiyette kullanılırsa uyarı verip kaydı engelliyor",
    "Fotoğraf ekleme penceresi artık ekranın ortasında (üstte yapışmıyor), \"Kamerayla Çek\" gerçekten kamerayı açıyor: buton galeri seçicisini açıyordu"
  ],
  '1.0.18': [
    "Arama Türkçe harfleri katlıyor: \"mavi\" yazınca \"MAVI BONCUK\" gibi noktasız yazılmış kayıtlar bulunamıyordu (Kuşlar, Künye Kodları, İlaç kategorileri, Hastalık Panosu)",
    "Büyük harf çevirmesi trUpper üzerinden: \"AKTIF TEDAVİ\" → AKTİF TEDAVİ, \"İYİLEŞTI\" → İYİLEŞTİ, \"LACIVERT\" → LACİVERT. Hastalık yazarken hızlı seçim rozetleri artık vurgulanıyor",
    "Yedekten geri yükleme artık tedavileri de işliyor: eskiden yedekteki tedaviler yüklenmiyor, buluttaki (silinen kuşa ait) tedaviler hayalet kayıt olarak kalıyordu",
    "Kuş silinince fotoğrafları da siliniyor; Firestore'da sahibi kalmayan belgeler yığılmıyordu",
    "İşlem Geçmişi temizliği artık kalıcı: temizlemeden sonra liste veriden yeniden doldurulmuyordu",
    "Lacivert teması seçimi sayfa yenilenince kaybolmuyordu (Dumanlıya düşüyordu)",
    "Android geri tuşu çıkış onay penceresi açıkken hata veriyordu",
    "Kuluçka bildirim kimlikleri çakışmıyor; iki kuluçka aynı kimliği üretip bir hatırlatıcı sessizce kaybolabiliyordu",
    "Sürüm geçmişinde güncel sürümün tarihi artık görünüyor"
  ],
  '1.0.17': [
    "Kuluçka & Üretim Takibi filtre sekmeleri artık yer değiştirmiyor: mobil 2x2 ızgarada aktif sekme son hücreye fırlıyordu (toolbar'ın order kuralı alt gruba sızıyordu). Tedavi Panosu filtre şeridi de aynı şekilde kendi sırasında kalıyor"
  ],
  '1.0.16': [
    "Hastalık/Belirti seçim kartı: rozet rozetleri varsayılan kapalı, başlık ve açıklama ortalı, Rozetleri Göster/Yönet eşit ölçekte; Tedavi filtreleri 4 iden aynı \"Tümü\" görünümünde; Eşleştirme Simülatörü açılır/kapanır, farklı renkte"
  ],
  '1.0.15': [
    "Medications \"Hastalık / Belirti Seçimi\" rozetleri varsayılan olarak kapalı; \"Rozetleri Göster\" ile açılıyor"
  ],
  '1.0.14': [
    "Ayarlar kartlarındaki yazı hizası ve yatay/alt spacing düzeltmeleri (mobile spacing)",
    "Hastalık/Belirti açılır seçimi \"Hastalık Seç\" olarak yeniden adlandırıldı (tek seçim, temiz liste)"
  ],
  '1.0.13': [
    "Ayarlar kartının üstündeki hesap maili artık büyük harf zorlamıyor (text-transform none)",
    "\"İşlem Geçmişi\" ve \"Çıkış Yap\" düğmeleri eşit ölçekte, ortalanmış kart düzeninde"
  ],
  '1.0.12': [
    "\"Çıkış Yap\" ve \"İşlem Geçmişi\" düğmeleri Ayarlar ekranının en üstünde, kendi satırında (Hesap ve Güvenlik kartının içinde değil)",
    "Geri tuşuyla exit uyarısı artık güvenilir: \"Çıkış Yap\" onaylamadıkça uygulama kapanmaz"
  ],
  '1.0.11': [
    "Üst çubuktan \"Çıkış Yap\" ve \"Geçmiş\" butonları mobilde kaldırıldı (telefon ekranını sadeleştirildi: tepede yalnızca ortalanmış MARKA kartı)",
    "Çıkış Yap ve İşlem Geçmişi düğmeleri Ayarlar (Hesap ve Güvenlik) menüsüne taşındı"
  ],
  '1.0.10': [
    "Üst çubuğa her zaman görünür bir \"Çıkış (Çıkış Yap)\" düğmesi eklendi",
    "Yanlışlıkla çıkış yapılmasını önlemek için çıkış onay penceresi eklendi"
  ],
  '1.0.9': [
    "Giriş ekranındaki indirme penceresi sadeleştirildi: tek bir \"APK İndir\" düğmesi dosyayı doğrudan indirir",
    "Pencere içindeki gömülü indirme sayfası (iframe) kaldırıldı"
  ],
  '1.0.8': [
    "Giriş ekranındaki bağlantı sadeleştirildi: \"Android uygulamasını indir\"",
    "Bağlantıya tıklayınca açılan pencerede indirme sayfası (indir.html) doğrudan açılıyor; uzun GitHub adresi gösterilmiyor",
    "Giriş sonrası ana ekrandaki indirme bağlantısı kaldırıldı",
    "Klips Rengiyle Bul listelerinde artık yalnızca kendi eklediğiniz renkler görünüyor"
  ],
  '1.0.7': [
    "Üst çubuktaki \"GÜVERCİN SOY TAKİP\" kartı artık sayfanın ortasında duruyor",
    "Android indirme bağlantısı ana ekranın altında sabit duruyor (uzun listede kaybolmuyor)",
    "Aynı indirme bağlantısı giriş (oturum açma) ekranına da eklendi"
  ],
  '1.0.6': [
    "Ayarlar → Klips Kodları: elle seçilen renk artık anında kaydediliyor",
    "Elle atanan renk, çift renk kodlarında da kartlarda görünüyor (renk ezilmiyordu)",
    "Aramalar Türkçe harflere duyarlı değil: ı/İ/i, ş/ç/ğ/ö/ü (Kuluçka, İlaçlar, Hastalık Panosu, Geçmiş)",
    "Ana ekranın altına \"Android uygulamasını indir / paylaş\" bağlantısı eklendi",
    "Üst çubuktaki e-posta artık büyük harfe zorlanmıyor"
  ],
  '1.0.5': [
    "Klips Rengiyle Bul ekranı sadeleştirildi: sağ ve sol ayak için ayrı açılır seçici",
    "\"Çift Renkleri Göster\" tik kutusu eklendi (kuş ekleme ekranındaki gibi)"
  ],
  '1.0.4': [
    "\"Bu güncellemede neler var\" listesi düzeltildi: artık yalnızca o sürümün yenilikleri gösterilir",
    "Sürüm geçmişi ekranı tek kaynaktan (bu liste) besleniyor"
  ],
  '1.0.3': [
    "Ana ekran araması düzeltildi: artık Türkçe (ı/İ/i) ve tüm alanlarda çalışıyor",
    "Arama alanına \"Klips Rengiyle Bul\": sağ/sol ayak klips rengiyle kuş bulma"
  ],
  '1.0.2': [
    "Arayüz hizasızlıkları düzeltildi (kuluçka kartları, modal başlıkları, zaman çizelgesi)"
  ],
  '1.0.1': [
    "Güncelleme düzeltmesi: cihaz artık aynı paketi tekrar tekrar indirmiyor",
    "Akrabalık (Wright) ve ortak ata hesabı düzeltmeleri",
    "Fotoğraf silme artık Kaydet anında uygulanıyor (yanlışlıkla silme önlendi)",
    "Kayıt kimlikleri çakışmayan benzersiz kimliğe çevrildi",
    "Seçici listeler ekranı kaplamıyor; uzun metinler taşmıyor"
  ],
  '1.0.0': [
    "Follukta Yavru Cinsiyetini Ayırt Etme Rehberi modalı ve butonları",
    "Kostüm, Renk ve Kapak Altı Islah Motoru (Kuluçka & Eşleştirme)",
    "İlaç & Aşı sekmesinde kullanıcı tanımlı semptom ve kategori filtreleri",
    "Eczane Muadili arama penceresi ve satır düzeltmeleri",
    "Otomatik Canlı Kod Güncelleme (OTA) entegrasyonu"
  ]
}

/** Sürüm geçmişi ekranında gösterilen tarihler. */
export const CHANGELOG_DATES = {
  '1.0.18': '16 Ekim 2026',
  '1.0.17': '16 Ekim 2026',
  '1.0.16': '15 Ekim 2026',
  '1.0.15': '15 Ekim 2026',
  '1.0.14': '15 Ekim 2026',
  '1.0.13': '15 Ekim 2026',
  '1.0.12': '15 Ekim 2026',
  '1.0.11': '15 Ekim 2026',
  '1.0.10': '15 Ekim 2026',
  '1.0.9': '15 Ekim 2026',
  '1.0.8': '15 Ekim 2026',
  '1.0.7': '15 Ekim 2026',
  '1.0.5': '15 Ekim 2026',
  '1.0.4': '15 Ekim 2026',
  '1.0.3': '15 Ekim 2026',
  '1.0.2': '15 Ekim 2026',
  '1.0.1': '15 Ekim 2026',
  '1.0.0': '15 Ekim 2026'
}
