# ParaLens: uygulama internete ne gönderir?

Bu belge, uygulamanın "Gizlilik kanıtı" ekranındaki iddiaların dayanağıdır. Kod incelemesi (3 Aralık 2026,
commit `b15d7805` ve sonrası) ve web sürümünün gerçek ağ kaydıyla hazırlandı.

## Kısa cevap

- ParaLens'in sunucusu yok ve hesap açtırmaz.
- Varlıklar, tutarlar, harcamalar, bakiyeler, içe aktarılan ekstreler, kişisel enflasyon cevapları, ad,
  e-posta ve telefon numarası hiçbir yere gönderilmez; yalnızca telefonda saklanır.
- İnternet yalnızca herkese açık veriyi (TÜFE, kur, altın, fon fiyatı) indirmek, aboneliği doğrulamak ve
  uygulama güncellemesini denetlemek için kullanılır.

## Uygulamanın bağlandığı adreslerin tam listesi

| Adres | Ne için | Giden |
|---|---|---|
| `ofzorbaci.github.io` | TÜFE, faiz, stopaj, beklenti verisi ve TEFAS fon fiyatları (ParaLens veri akışı) | Hiçbir şey; herkese aynı dosya. Fon geçmişi aylık ortak dosyalardan alınır, tek fona ait dosya istenmez |
| `www.tcmb.gov.tr` | Günün kuru (yedek) | Hiçbir şey |
| `api.frankfurter.dev` | Dolar, euro, sterlin kuru (Avrupa Merkez Bankası) | Para birimi ve tarih. Geçmiş kur gerektiğinde bu tarih varlığın alış tarihidir; tutar ya da kimlik gitmez |
| `cdn.jsdelivr.net`, `latest.currency-api.pages.dev` | Yedek kur, ana kaynak yanıt vermezse | Hiçbir şey |
| `api.gold-api.com`, `api.goldprice.dev` | Altının ons fiyatı (ikincisi yedek) | Hiçbir şey |
| `api.revenuecat.com`, `e.revenue.cat` | Aboneliğin geçerli olup olmadığı | Rastgele bir kullanıcı kimliği (`$RCAnonymousID:…`), abonelik durumu, "kişisel enflasyonu kullandı mı" (evet/hayır) ve SDK'nın başlangıç olayı |
| App Store / Google Play | Satın alma ve geri yükleme | Mağazanın kendi akışı; ParaLens kart bilgisi görmez |
| `u.expo.dev` | Uygulama güncellemesi var mı | Uygulama sürümü, telefon türü (iOS/Android) ve rastgele bir kurulum kimliği |

Kullanıcı bir bağlantıya kendisi dokunduğunda açılan sayfalar da vardır: TradingView ve TEFAS (fiyata bak),
YouTube, mağazanın abonelik yönetimi sayfası, kullanım koşulları ve gizlilik politikası. Bunlar kullanıcı
dokunmadan açılmaz ve uygulamadan veri taşımaz.

Bildirimler telefonda kurulur (yerel bildirim); bildirim sunucusu kullanılmaz.

## Kanıt

1. **Kod incelemesi.** Uygulamadaki her ağ isteği `src/lib/http.ts` içindeki `fetchWithTimeout` üzerinden
   yapılır. Çağrıldığı yerler: `feed.ts`, `fund-service.ts`, `fx.ts`, `gold.ts`, `prices.ts`. Hiçbirinin
   adresinde ya da gövdesinde kullanıcı verisi yoktur; yalnızca sabit adresler, para birimi ve tarih vardır.
   Yerel dosya okuyan web'e özgü iki `fetch` (seçilen dosyayı okumak için) internete çıkmaz.
2. **Gerçek ağ kaydı (web sürümü, 3 Aralık 2026).** Uygulama açıldığında yapılan dış istekler:
   `ofzorbaci.github.io/ParaLens/feed.json`, `ofzorbaci.github.io/ParaLens/funds/latest.json`,
   `api.frankfurter.dev/v1/latest`, `api.gold-api.com/price/XAU`,
   `api.revenuecat.com/v1/subscribers/$RCAnonymousID:…` ve `e.revenue.cat/v1/events`. Başka adres yoktur.
3. **Uçak modu.** Varlık ekleme, harcama yazma, ekstre içe aktarma ve kişisel enflasyon internetsiz çalışır;
   internet yalnızca yeni veriyi almak için gerekir.

Telefona özgü iki kaynak web kaydında görünmez: RevenueCat'in telefon SDK'sı ve Expo güncelleme denetimi
(`u.expo.dev`). İkisi de yukarıdaki tabloda yer alır.

## Kendi telefonunda nasıl doğrulanır?

**iPhone (ek araç gerekmez):** Ayarlar › Gizlilik ve Güvenlik › Uygulama Gizlilik Raporu'nu aç. Uygulamayı
birkaç gün kullan; raporda ParaLens'in bağlandığı alan adları listelenir. Liste yukarıdaki tabloyla
karşılaştırılabilir.

**Android:** Play Store'daki açık kaynaklı **PCAPdroid** uygulaması telefonda bir VPN kurar ve uygulama
başına bağlantıları kaydeder. ParaLens'i seçip kaydı başlat, uygulamayı kullan, bağlantı listesini
yukarıdaki tabloyla karşılaştır. Şifreli trafiğin içeriğini görmek için PCAPdroid'in TLS şifre çözme
özelliği ya da bilgisayarda mitmproxy kullanılabilir.

## Bu belge ne zaman güncellenir?

Uygulamaya yeni bir veri kaynağı ya da SDK eklendiğinde bu tablo ve "Gizlilik kanıtı" ekranı birlikte
güncellenmelidir. Gizlilik politikası ve mağazadaki gizlilik etiketleri (App Store "App Privacy",
Google Play "Data safety") de bu tabloyla tutarlı olmalıdır.
