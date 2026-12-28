# ParaLens: uygulama internete ne gönderir?

Bu belge, uygulamanın "Gizlilik kanıtı" ekranındaki iddiaların dayanağıdır. Kod incelemesi (3 Aralık 2026,
commit `b15d7805`; 27 Aralık 2026'da güncellendi) ve web sürümünün gerçek ağ kaydıyla hazırlandı.

## Kısa cevap

- ParaLens'in sunucusu yok ve hesap açtırmaz.
- Varlıklar, tutarlar, harcamalar, bakiyeler, içe aktarılan ekstreler, kişisel enflasyon cevapları, ad,
  e-posta ve telefon numarası hiçbir yere gönderilmez; yalnızca telefonda saklanır.
- İnternet yalnızca herkese açık veriyi (TÜFE, kur, altın, fon fiyatı) indirmek ve aboneliği doğrulamak için
  kullanılır. Premium ekranını açmayan kullanıcı için RevenueCat hiç başlatılmaz.
- Kullanıcının girdiği bilgilerden yalnızca alış ayı, fon, ABD hissesi ve kripto geçmişi için ParaLens veri
  akışından sorulur; yanında tutar, varlık adı ya da kimlik gitmez.

## Uygulamanın bağlandığı adreslerin tam listesi

| Adres | Ne için | Giden |
|---|---|---|
| `ofzorbaci.github.io` | TÜFE, faiz, stopaj, beklenti verisi ve TEFAS fon fiyatları (ParaLens veri akışı) | Yalnızca gereken ay. Fon, ABD hissesi ve kripto geçmişi aylık ortak dosyalardan alınır (geçmiş fiyat için alış ayı); tek varlığa ait dosya istenmez |
| `www.tcmb.gov.tr` | Yeni TÜFE tablosu ve günün kuru (yedek) | Hiçbir şey |
| `api.frankfurter.dev` | Dolar, euro, sterlin kuru (Avrupa Merkez Bankası) | Hiçbir şey. 2005'ten bugüne bütün geçmiş, herkes için aynı tek istekle iner; gün telefonda aranır (`src/lib/fx.ts`) |
| `cdn.jsdelivr.net`, `latest.currency-api.pages.dev` | Yedek kur, ana kaynak yanıt vermezse | Hiçbir şey |
| `api.gold-api.com`, `api.goldprice.dev` | Altının ons fiyatı (ikincisi yedek) | Hiçbir şey |
| `api.revenuecat.com`, `e.revenue.cat` | Aboneliğin geçerli olup olmadığı | Yalnızca Premium ekranı açılınca, geri yükleyince ya da daha önce satın alındıysa: rastgele bir kullanıcı kimliği (`$RCAnonymousID:…`), abonelik durumu, cihaz bilgisi ve SDK'nın başlangıç olayı |
| App Store / Google Play | Satın alma ve geri yükleme | Mağazanın kendi akışı; ParaLens kart bilgisi görmez |

Kullanıcı bir bağlantıya kendisi dokunduğunda açılan sayfalar da vardır: TradingView ve TEFAS (fiyata bak),
YouTube, mağazanın abonelik yönetimi sayfası, kullanım koşulları ve gizlilik politikası. Bunlar kullanıcı
dokunmadan açılmaz ve uygulamadan veri taşımaz.

Bildirimler telefonda kurulur (yerel bildirim); bildirim sunucusu kullanılmaz.

## Kanıt

1. **Kod incelemesi.** Uygulamadaki her ağ isteği `src/lib/http.ts` içindeki `fetchWithTimeout` üzerinden
   yapılır. Çağrıldığı yerler: `feed.ts`, `fund-service.ts`, `fx.ts`, `gold.ts`, `prices.ts`. Adreslerde
   yalnızca sabit yollar, döviz listesi ve ay vardır; bu ay varlığın alış ayı olabilir. Tutar, varlık adı ve
   kimlik yoktur.
   Yerel dosya okuyan web'e özgü iki `fetch` (seçilen dosyayı okumak için) internete çıkmaz.
2. **Gerçek ağ kaydı (web sürümü, 27 Aralık 2026).**
   - Açılışta: `ofzorbaci.github.io/ParaLens/feed.json`, `…/funds/latest.json`, `api.frankfurter.dev/v1/latest`,
     `api.gold-api.com/price/XAU`.
   - Örnek varlıklar eklenince: yalnızca `api.frankfurter.dev/v1/2005-01-03..` (herkese aynı istek).
   - Premium ekranı açılınca: ayrıca `api.revenuecat.com` ve `e.revenue.cat`. Bu ekrandan önce ikisine de istek yoktur.
3. **Uçak modu.** Varlık ekleme, harcama yazma, ekstre içe aktarma ve kişisel enflasyon internetsiz çalışır;
   internet yalnızca yeni veriyi almak için gerekir.

Telefona özgü iki kaynak web kaydında görünmez: RevenueCat'in telefon SDK'sı ve Expo güncelleme denetimi
(`u.expo.dev`). RevenueCat yukarıdaki tabloda yer alır.
Mağaza sürümünde Expo denetimi kapalıdır (`app.json` › `updates.checkAutomatically: NEVER`, 27 Aralık 2026).
Açılırsa Expo'ya rastgele kurulum kimliği, sürüm, telefon türü ve çökme metni gider; politika ve mağaza
formları önce güncellenmelidir. Expo Go önizlemesi Expo'ya her zaman bağlanır.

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
