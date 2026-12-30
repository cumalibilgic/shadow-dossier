# Shadow Dossier

**Dijital İz Araştırma Laboratuvarı.** Her dijital karar bir iz bırakır.

**[Canlı siteyi aç](https://cumalibilgic.github.io/shadow-dossier/)** · [English README](README.md)

> *In short: Shadow Dossier is an open-source, browser-only lab where you investigate fictional digital-privacy cases, follow the data and replay past decisions.*

Shadow Dossier, dijital mahremiyeti bir dedektiflik deneyimine dönüştürür. Kurgusal bir vaka açar, veriyi canlı bir haritada izler, kanıtları açıklamalara bağlarsın. Sonra zamanda geri gider, tek bir kararı değiştirir ve ne olabileceğini görürsün.

Her şey tarayıcıda çalışır: sunucu, hesap, API anahtarı, veritabanı ya da analitik yoktur. Arayüz İngilizce (varsayılan) ve Türkçedir.

## Neden geliştirildi?

Mahremiyet önerileri çoğu zaman kural olarak gelir: şunu kapat, buna tıklama. Koşullar değişince kuralları uygulamak zorlaşır. Bu proje, verinin nasıl dolaştığını, hangi ayarın neyi etkilediğini ve neyi *kapsamadığını* insanların kendilerinin keşfetmesini sağlar. Bir alışkanlık da kazandırır: "mümkün" ile "kanıtlanmış" olanı ayırmak.

## Temel özellikler

- **Veri haritası.** İnsanlar, cihazlar, uygulamalar, siteler, sunucular, bulutlar ve üçüncü taraflardan oluşan SVG harita. Hareket eden parçacığın biçimi hangi veri olduğunu söyler. İçi doluysa alıcı okuyabilir, boşsa okuyamaz. Her animasyon simülasyonun gerçek durumunu yansıtır.
- **Zaman çizelgesi.** Olaylarda adım adım ilerle ya da oynat. Harita o anki duruma döner.
- **Alternatif kararlar.** Bir ayarı istediğin andan itibaren değiştir. Özgün çizelge olduğu gibi kalır, seninki yanında işler.
- **Etkiler.** Kararının bütün sonuçları ve her birinin nedenleri.
- **İki gelecek.** Yan yana iki çizelge: oluşmayan ve yeni olaylar, kapanan ve açık kalan yollar, saklanan veriler, çalışmaya devam eden işlevler.
- **Kanıt panosu.** Kartları birbirine ve açıklamalara bağla. Durumlar yazılı kurallara dayanır; bazı açıklamalar bilerek açık bırakılır.
- **Rapor.** Araştırmanı Markdown ya da JSON olarak indir.
- **Kavram ağı.** Üst veriden IDOR'a on bir kavram, kurgusal örnekler ve kaynaklarla.
- **Vaka stüdyosu.** Formlar ve canlı önizlemeyle kendi vakanı kur. JSON içe ve dışa aktar.

## Vakalar

| No | Vaka | Soru |
| --- | --- | --- |
| 001 | Görünmez İz | Hava durumu uygulaması, Deniz'in paylaşmadığı bölgeyi nereden bildi? |
| 002 | Mesajın Gölgesi | Hiçbir şey okuyamayan bir servis, Ada'nın kiminle konuştuğunu nasıl bilir? |
| 003 | Çerez Ormanı | Ece'nin hiç açmadığı bir servis, ziyaretini nasıl öğrendi? |

**001 numaralı vakada şunu dene.** Altı kanıt kartını incele, kanıt panosunu aç ve E1'i "Uygulama telefonun konumunu kullandı" açıklamasına bağla. Tek kart bunu çürütmeye yetmez. E4'ü de bağlayınca yeter. Sonra "Bağlantıdan bölge öner" ayarını kapat ve *İki gelecek* sekmesini aç.

## Kurulum

Node.js 22 ya da üstü gerekir.

```bash
npm install
npm run dev
```

| Komut | İşlevi |
| --- | --- |
| `npm run dev` | Geliştirme sunucusu |
| `npm test` | Bütün testler, bir kez |
| `npm run test:watch` | Çalışırken sürekli test |
| `npm run typecheck` | Yalnızca tip denetimi |
| `npm run build` | Tip denetimi ve `dist/` klasörüne üretim derlemesi |
| `npm run preview` | Üretim derlemesini yerelde sunar |

## GitHub Pages'te yayımlama

1. `shadow-dossier` adlı bir depo oluştur ve `main` dalını gönder.
2. Depoda **Settings → Pages** bölümünü aç, **Source** için **GitHub Actions** seç.
3. `main` dalına gönderim yap ya da Actions sekmesinden **Deploy to GitHub Pages** iş akışını çalıştır.

`deploy.yml` yayımlamadan önce testleri çalıştırır ve derleme alır. Pages'e yazma izni yalnızca son iştedir. Dosya yolları göreli olduğu için depo adı farklı da olabilir.

## Simülasyon nasıl çalışır?

`src/engine` içindeki motor saf fonksiyonlardan oluşur ve arayüzden habersizdir.

| Modül | Görevi |
| --- | --- |
| `conditions` | `{ "setting": "analytics", "equals": true }` gibi kuralları yorumlar |
| `scenarioEngine` | Varsayılanlar, bağlantı durumları, düğümlerin okuyabildikleri |
| `eventEngine` | Olayları oynatır, istenen andaki durumu verir |
| `branchEngine` | Alternatif kararlar ve bağımsız çizelgeler |
| `comparisonEngine` | Çizelgeler arasındaki farklar ve nedenleri |
| `evidenceEvaluator` | Hipotez durumu ve bağlantıların anlamı |
| `reportGenerator` | Rapor verisi ve Markdown |
| `scenarioValidator` | İçe aktarılan ve yerleşik vakaların denetimi |

Motorun uyduğu kurallar:

- Aynı vaka ve aynı kararlar her zaman aynı sonucu verir.
- Bir olay; koşulu sağlanıyorsa, bağlantısı açıksa ve gerektirdiği olaylar olmuşsa gerçekleşir. Başka hiçbir şey neden sayılmaz.
- Karar, seçilen andan sonra geçerli olur. O ana kadar olan her şey aynen kalır.
- Karar, hikâyenin sonuyla değil, geçerli olduğu andan sonraki özgün akışla karşılaştırılır. Vaka 001'de konumu en baştan kapatmak, özgün hikâyede bir dakika sonra kapatılsa bile gerçek bir alternatiftir.
- Değiştirilen ayar seçtiğin gibi kalır. Özgün hikâyede onu sonradan ayarlayan olaylar alternatifte geçersiz olur.
- Geçici işleme yalnızca kendi anında vardır. Kalıcı izler birikir.
- Bir açıklama, ancak önceden tanımlı bir kart grubunun tamamı bağlanınca *destekleniyor* ya da *çelişiyor* olur. İkisi birden geçerliyse çelişki önceliklidir.
- Koşullar veridir. Projede `eval` ya da `Function` kullanılmaz.

## Yeni vaka ekleme

Vakayı stüdyoda kur, JSON olarak dışa aktar ve `src/data/scenarios/` klasörüne koy. Bu klasördeki dosyalar kendiliğinden yüklenir. Yerleşik vakalarda bütün metinler `{ "en": "…", "tr": "…" }` biçiminde iki dilli olmalıdır. Biçim ve kontrol listesi için [CONTRIBUTING.md](CONTRIBUTING.md) dosyasına bak.

## Mahremiyet yaklaşımı

- Her şey tarayıcında kalır. İlerleme `localStorage` içinde tutulur; depolama kullanılamıyorsa uygulama yine çalışır ve bunu söyler.
- Üretim derlemesindeki Content Security Policy, başka sunuculara bağlantıyı engeller. Yazı tipleri paketin içindedir.
- Harici bağlantılar yalnızca tıklayınca açılır ve yönlendiren bilgisi göndermez.
- İçe aktarılan dosyalar yerelde okunur, şemaya göre denetlenir ve yalnızca bilinen alanlardan yeniden kurulur.
- Gerçek kişilerin yerini bulan, kimliğini çıkaran ya da onları araştıran bir özellik yoktur.

## Modelin sınırları ve varsayımlar

- Bütün kişiler, şirketler ve olaylar uydurmadır. Vakalar gerçek sistemleri basitleştirir, güvenlik denetimi değildir.
- Vaka 001: Bağlantıdan bölge tahmini gerçekte yanılabilir ya da hiç yapılamayabilir. Model hep aynı bölgeyi verir.
- Vaka 002: "Uçtan uca şifreli", "servis okuyamaz" olarak modellenir. Anahtar doğrulama, ele geçirilmiş cihazlar ve mesajı ileten alıcılar anlatılır ama simüle edilmez.
- Vaka 003: Oturum çerezinin `Secure` olduğu ve yalnızca kütüphaneye gittiği, tarayıcının da diğer şirketlere sayfayı değil yalnızca yönlendiren siteyi bildirdiği varsayılır. Reklam çerezleri kavram ağında anlatılır, vakada yer almaz.
- Mahremiyet puanı yoktur, çünkü model bunun için bilimsel bir temel sunmaz.
- Stüdyo formları yaygın alanları kapsar. Birleşik koşullar, çok seçenekli ayarlar, saklanan izler, işlevsel sonuçlar ve kart ilişkileri JSON içinde düzenlenir; formlar bunları korur.

## Kaynaklar

Teknik ifadeler Aralık 2026'da şu sayfalarla doğrulandı:

- EFF Surveillance Self-Defense: [Why Communication Metadata Matters](https://ssd.eff.org/module/why-metadata-matters), [What Should I Know About Encryption?](https://ssd.eff.org/module/what-should-i-know-about-encryption), [Android gizlilik ve güvenlik ayarları](https://ssd.eff.org/module/how-to-get-to-know-android-privacy-and-security-settings)
- Android Developers: [Request location permissions](https://developer.android.com/develop/sensors-and-location/location/permissions)
- MDN: [Using HTTP cookies](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies)
- NIST: [SP 800-207, Zero Trust Architecture](https://csrc.nist.gov/pubs/sp/800/207/final)

OWASP sayfaları dahil diğer bağlantılar ek okumadır: adresleri ve başlıkları doğrulandı, tam metinleri incelenmedi. Hangisinin hangisi olduğu `src/data/sources` içinde yazılıdır.

Konu seçiminde [Arka Kapı Dergi](https://arkakapidergi.com/)'nin herkese açık içindekiler listelerinden yararlanıldı. PDF sayıları açılmadı; dergiden hiçbir metin ya da görsel kullanılmadı.

## Katkı

[CONTRIBUTING.md](CONTRIBUTING.md) dosyasına bak. Türkçe konu ve değişiklik önerileri de kabul edilir.

## Lisans

[MIT](LICENSE). Bağlantı verilen üçüncü taraf kaynakların hakları sahiplerine aittir. Paketteki Sofia Sans yazı tipleri SIL Open Font License ile lisanslıdır. Bunların ve paketteki kitaplıkların bildirimleri her derlemeyle birlikte [THIRD-PARTY-LICENSES.txt](public/THIRD-PARTY-LICENSES.txt) olarak dağıtılır.
