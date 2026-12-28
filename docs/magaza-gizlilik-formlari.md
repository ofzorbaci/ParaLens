# Mağaza gizlilik formları: taslak

27 Aralık 2026. Dayanak: [gizlilik-ag-trafigi.md](gizlilik-ag-trafigi.md). Formları mağaza hesabının sahibi doldurur.
Bu bir taslaktır; göndermeden önce formdaki güncel soruları oku.

**Sentry bugün uygulamada yok.** Sentry ya da başka bir SDK eklenirse bu dosya, gizlilik politikası,
"Verin nerede?" ekranı ve iki mağaza formu birlikte güncellenir.

## Uygulamadan ne çıkıyor?

| Veri | Nereye | App Store türü | Google Play türü |
|---|---|---|---|
| Abonelik ve işlem kayıtları | RevenueCat | Purchase History | Purchase history |
| Rastgele kullanıcı kimliği (`$RCAnonymousID`) | RevenueCat | User ID (ihtiyatlı seçim) | User IDs (ihtiyatlı seçim) |
| IP'den anlaşılan ülke | RevenueCat | Coarse Location (ihtiyatlı seçim) | Approximate location |
| Alış ayı (fon, ABD hissesi, kripto); tutar ve kimlik yok | GitHub Pages | Aşağıdaki nota bak | Aşağıdaki nota bak |

RevenueCat satırları yalnızca Premium ekranını açan, geri yükleyen ya da abone olan kullanıcı için geçerlidir.
Mağaza sürümünde Expo güncelleme denetimi kapalıdır; açılırsa Device ID ve Crash Data satırları eklenmelidir.

Telefonda kalan varlık, tutar ve bütçe kayıtları iki mağazanın tanımında da "toplanan veri" değildir.

## App Store: App Privacy

- **Veri topluyor musun?** Evet.
- **Tracking:** Hayır, hepsi için. Reklam yok, veri simsarı yok, başka şirket verisiyle eşleştirme yok.

| Tür | Kimliğe bağlı mı? | Amaç |
|---|---|---|
| Purchases › Purchase History | Hayır | App Functionality, Analytics |
| Identifiers › User ID | Hayır | App Functionality, Analytics |
| Location › Coarse Location | Hayır | App Functionality, Analytics |

"Hayır, bağlı değil" yanıtı, RevenueCat'te yalnızca anonim kimlik kullanıldığı sürece doğrudur. E-posta ya da ad
özelliği eklenirse yanıt "Evet" olur. Diğer finansal bilgi (Other Financial Info) işaretlenmez: tutarlar telefondan çıkmaz.

## Google Play: Data safety

- **Veri topluyor ya da paylaşıyor mu?** Topluyor: evet. Paylaşıyor: hayır; RevenueCat hizmet sağlayıcı sayılır
  (Google'ın "service provider" istisnası).
- **Aktarımda şifreli mi?** Evet; bütün istekler HTTPS.
- **Kullanıcı silme isteyebilir mi?** Evet, destek e-postasıyla. RevenueCat kaydı panelden silinir. Anonim kimlikte
  kaydı bulmak için kullanıcının satın alma bilgisi gerekebilir.

| Tür | Toplanıyor | Geçici mi? | Zorunlu mu? | Amaç |
|---|---|---|---|---|
| Financial info › Purchase history | Evet | Hayır | İsteğe bağlı | App functionality, Analytics |
| Personal info › User IDs | Evet | Hayır | İsteğe bağlı | App functionality, Analytics |
| Location › Approximate location | Evet | Hayır | İsteğe bağlı | App functionality, Analytics |

"İsteğe bağlı": uygulama bu veri olmadan da kullanılabilir; veri yalnızca Premium'u seçen kullanıcıdan gider.

## Göndermeden önce karar isteyen yerler

1. **Alış ayı:** iki mağaza da "kimliksiz, tek başına ay" için açık bir kural yazmıyor. Öneri: formda ayrı tür
   olarak işaretleme, gizlilik politikasında açıkça yaz (yazıldı).
2. **Kaba konum:** RevenueCat kendi kılavuzunda IP'den çıkan ülke için bu türün gerekebileceğini söylüyor. Yukarıda
   ihtiyatlı seçim yapıldı.
3. **Destek e-postası:** kullanıcı kendi e-posta uygulamasından gönderir; uygulama veri aktarmaz. İşaretlenmedi.
4. **iOS gizlilik bildirimi:** `app.json` içindeki `privacyManifests` toplanan veri türlerini (`NSPrivacyCollectedDataTypes`)
   içermiyor. Mağaza yapımından önce bu tabloyla eşitlenmeli.

## Kaynaklar

- [Apple: App privacy details](https://developer.apple.com/app-store/app-privacy-details/)
- [Google: Data safety](https://support.google.com/googleplay/android-developer/answer/10787469)
- [RevenueCat: Apple App Privacy](https://www.revenuecat.com/docs/platform-resources/apple-platform-resources/apple-app-privacy)
- [RevenueCat: Google Play Data Safety](https://www.revenuecat.com/docs/platform-resources/google-platform-resources/google-plays-data-safety)
