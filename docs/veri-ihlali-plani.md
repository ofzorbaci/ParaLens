# ParaLens: veri ihlali planı (72 saat)

Son gözden geçirme: 27 Aralık 2026. Yılda bir ve her yeni servis eklendiğinde yeniden okunur.
Bu dosya herkese açık depodadır: buraya parola, anahtar ya da kullanıcı bilgisi yazılmaz.

**Karar veren ve bildirimi yapan:** veri sorumlusu Ömer Faruk Zorbacı. Yedek kişi: _henüz belirlenmedi_.

## İhlal ne olabilir?

ParaLens'in sunucusu ve kullanıcı hesabı yok; varlık ve bütçe kayıtları kullanıcının telefonunda durur. Risk dışarıdaki hesaplardadır:

| Yer | Orada ne var | Olası ihlal |
|---|---|---|
| RevenueCat | Premium ekranını açanların rastgele kimliği, abonelik ve işlem kayıtları, cihaz bilgisi | Panele izinsiz giriş, API anahtarının sızması |
| Destek e-posta kutusu | Yazanların e-postası, adı, mesajı | Hesabın ele geçirilmesi |
| Expo | Mağaza kullanıcısının verisi yok (güncelleme denetimi kapalı); derleme ve imza bilgileri | Hesaba izinsiz giriş, **sahte sürüm derlenmesi** |
| GitHub | Kod, veri akışı, bu politika sayfaları | Deponun ele geçirilmesi, yanlış veri ya da kod yayını |
| App Store Connect / Play Console | Satış raporları, uygulama yayını | Hesaba izinsiz giriş |

Sahte sürüm en ağır durumdur: kötü bir sürüm telefondaki kayıtlara erişebilir.

## Süre

72 saat, ihlalin **öğrenildiği** anda başlar. Eksik bilgi beklemek için gerekçe değildir: form eldeki bilgiyle gönderilir, kalanı gecikmeden aşama aşama tamamlanır. Süre aşılırsa gecikmenin nedeni formda açıklanır.

| Ne zaman | Ne yapılır |
|---|---|
| İlk 1 saat | Öğrenilen tarih ve saati yaz. Ekran görüntüsü ve kayıtları sakla, hiçbir kaydı silme. Erişimi kapat (aşağıda). |
| İlk 24 saat | Hangi veri, kaç kişi, hangi tarihler? İlgili servisin destek ya da güvenlik ekibine yaz. Kişisel verinin etkilenip etkilenmediğine karar ver, gerekçeni yaz. |
| En geç 72 saat | Kişisel veriler hukuka aykırı biçimde başkasının eline geçtiyse Kurul'a bildir: <https://ihlalbildirim.kvkk.gov.tr> |
| Kişiler belirlenince, makul olan en kısa sürede | Etkilenenlere haber ver: e-postası varsa doğrudan, yoksa web sayfasında ve uygulamada duyuru. |
| Sonra | Nedeni gider, bu planı güncelle. |

RevenueCat bir ihlal bildirirse süre, o haberi öğrendiğinde başlar.
AB'de kullanıcı varsa GDPR bildirimi de gerekebilir; bunu avukata sor.

## Erişimi kapatma ve anahtar yenileme

Önce e-posta hesabı, çünkü öteki hesapların parolası oradan sıfırlanır.

1. **E-posta:** parolayı değiştir, tüm oturumları kapat, iki adımlı doğrulamayı ve kurtarma bilgilerini denetle, tanımadığın yönlendirme kuralını kaldır.
2. **GitHub:** parola ve oturumlar; kişisel erişim anahtarlarını, deploy key'leri ve bağlı uygulamaları iptal et; Actions secrets içindeki her değeri kaynağında yenile. Son commit'leri ve Actions çalışmalarını incele.
3. **Expo:** parola ve oturumlar; erişim anahtarlarını iptal et. Son derlemeleri ve önizleme güncellemelerini incele; tanımadığın bir sürüm mağazaya gittiyse yayını durdur.
4. **RevenueCat:** parola ve oturumlar; ekip üyelerini denetle; gizli API anahtarlarını yenile. Uygulamadaki açık anahtar gizli değildir, değişmesi yeni sürüm gerektirir.
5. **Apple / Google:** parola ve oturumlar; App Store Connect API anahtarlarını ve Google servis hesabı anahtarlarını iptal edip yenile, RevenueCat ve Expo'da güncelle. İmza anahtarı sızdıysa mağaza desteğine yaz.

Yeni anahtarlar yalnızca parola yöneticisinde ve ilgili servisin gizli alanında tutulur.

## Kullanıcıya örnek metin

Kurul'un 2019/271 sayılı kararındaki beş unsuru içerir; köşeli yerleri doldur.

> **ParaLens: verilerinle ilgili önemli bilgi**
>
> [Tarih, saat] tarihinde [servis adı] üzerindeki bazı kayıtlara izinsiz erişildiğini [tarih] günü öğrendik.
>
> **Hangi veriler etkilendi:** [ör. rastgele kullanıcı kimliği ve abonelik kayıtları]. Özel nitelikli kişisel veri [etkilenmedi / etkilendi: …].
> [Yalnızca doğrulandıysa: Telefonundaki varlık ve bütçe kayıtların etkilenmedi.]
>
> **Olası sonuçlar:** [ör. abonelik durumunun başkalarınca görülmesi, sahte e-posta alman].
>
> **Ne yaptık:** [ör. erişimi kapattık, anahtarları yeniledik, Kişisel Verileri Koruma Kurulu'na bildirdik].
> **Sen ne yapabilirsin:** [ör. uygulamayı güncelle; ParaLens adıyla şifre ya da kart bilgisi isteyen iletilere yanıt verme].
>
> **Bilgi almak için:** Ömer Faruk Zorbacı, ofzorbaci@gmail.com · https://ofzorbaci.github.io/ParaLens/

## İhlal kaydı

Kurul'a bildirilmese bile her olay kaydedilir ve istendiğinde gösterilmek üzere saklanır. Kaydı bu depoda **değil**, özel bir yerde tut: öğrenilme zamanı, ne oldu, etkilenen veri ve kişi sayısı, sonuçları, alınan önlemler, bildirim kararı ve gerekçesi.

## Kaynaklar

- [KVKK: Veri ihlali bildirimi (Kurul kararı 2019/10)](https://www.kvkk.gov.tr/Icerik/5362/Veri-Ihlali-Bildirimi)
- [KVKK: İlgili kişiye bildirimin asgari unsurları (Kurul kararı 2019/271)](https://kvkk.gov.tr/Icerik/5547/2019-271)
