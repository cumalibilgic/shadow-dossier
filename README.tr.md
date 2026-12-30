<img src="public/favicon.svg" alt="" width="64">

# Shadow Dossier

**Dijital İz Araştırma Laboratuvarı.** Her dijital karar bir iz bırakır.

**[Canlı siteyi aç](https://cumalibilgic.github.io/shadow-dossier/)** · [English README](README.md)

> *In short: Shadow Dossier is an open-source, browser-only lab where you investigate fictional digital-privacy cases, follow the data and replay past decisions.*

Shadow Dossier, dijital mahremiyeti bir dedektiflik deneyimine dönüştürür. Kurgusal bir vaka açar, veriyi canlı bir haritada izler, kanıtları açıklamalara bağlarsın. Sonra zamanda geri gider, tek bir kararı değiştirir ve ne olabileceğini görürsün.

Her şey tarayıcıda çalışır: sunucu, hesap, API anahtarı, veritabanı ya da analitik yoktur. Arayüz İngilizce (varsayılan) ve Türkçedir.

![Vaka 001 kaydı: haritada veri hareket ediyor, kanıt inceleniyor, bir karar değişiyor, alternatif dal beliriyor ve iki çizelge karşılaştırılıyor](docs/media/demo.gif)

| | |
| --- | --- |
| ![Üç vakanın bulunduğu ana ekran](docs/media/home.webp) | ![Hava sunucusu seçiliyken veri haritası](docs/media/data-map.webp) |
| ![Kartların açıklamalara bağlandığı kanıt panosu](docs/media/evidence-board.webp) | ![Canlı önizlemeli vaka stüdyosu](docs/media/studio.webp) |

<img src="docs/media/phone.webp" alt="Telefonda alt panelde düğüm ayrıntıları" width="220">

Görüntüler İngilizce arayüzden alındı; uygulama Türkçe de kullanılabilir.

## Neden geliştirildi?

Mahremiyet önerileri çoğu zaman kural olarak gelir: şunu kapat, buna tıklama. Koşullar değişince kuralları uygulamak zorlaşır. Bu proje, verinin nasıl dolaştığını, hangi ayarın neyi etkilediğini ve neyi *kapsamadığını* insanların kendilerinin keşfetmesini sağlar. Bir alışkanlık da kazandırır: "mümkün" ile "kanıtlanmış" olanı ayırmak.

## Temel özellikler

- **Veri haritası.** İnsanlar, cihazlar, uygulamalar, siteler, sunucular, bulutlar ve üçüncü taraflardan oluşan SVG harita. Hareket eden parçacığın biçimi hangi veri olduğunu söyler. İçi doluysa alıcı okuyabilir, boşsa okuyamaz. Hareket eden her şekil, simülasyonda gerçekten olmuş bir aktarımdır: baktığın anda gönderenden çıkar, varınca alıcıda bir halka belirir. Liste görünümü aynı bilgiyi yazıyla verir.
- **Zaman çizelgesi.** Olaylarda adım adım ilerle ya da oynat. Harita o anki duruma döner; işaretler kararının hangi olayları değiştirdiğini gösterir.
- **Alternatif kararlar.** Bir ayarı istediğin andan itibaren değiştir. Özgün çizelge olduğu gibi kalır, seninki yanında işler.
- **Etkiler.** Her sonuç adım adım: kararın, değiştirdiği koşul, ardından gelen olaylar ve sonuç. Bir adımı seçince yeri haritada ve çizelgede görünür.
- **İki gelecek.** Yan yana iki çizelge: oluşmayan ve yeni olaylar, kapanan ve açık kalan yollar, kimin neyi okuyabildiği, kalan kayıtlar, çalışmaya devam eden işlevler.
- **Kanıt panosu.** Kartları birbirine ve açıklamalara bağla. Durumlar yazılı kurallara dayanır; bazı açıklamalar bilerek açık bırakılır.
- **Rapor.** Lehte ve aleyhte kanıtlar, belirsiz kalanlar, iki çizelge ve modelin sınırları; Markdown ya da sürümlü JSON olarak.
- **Kavram ağı.** Üst veriden IDOR'a on bir kavram, kurgusal örnekler ve kaynaklarla.
- **Vaka stüdyosu.** Formlar ve canlı önizlemeyle kendi vakanı kur. JSON içe ve dışa aktar.
- **Hareket senin denetiminde.** Üstteki düğme bütün hareketi durdurur; sistemdeki hareketi azaltma ayarına da uyulur. Şekiller, çizgi desenleri ve yazılar aynı bilgiyi verir.

İlerlemeni izleyen kısa ipuçları vardır, istersen gizlersin. İlerleme tarayıcıda kalır, dilediğin an silebilirsin.

## Vakalar

| No | Vaka | Soru |
| --- | --- | --- |
| 001 | Görünmez İz | Hava durumu uygulaması, Deniz'in paylaşmadığı bölgeyi nereden bildi? |
| 002 | Mesajın Gölgesi | Hiçbir şey okuyamayan bir servis, Ada'nın kiminle konuştuğunu nasıl bilir? |
| 003 | Çerez Ormanı | Ece'nin hiç açmadığı bir servis, ziyaretini nasıl öğrendi? |

**001 numaralı vakada şunu dene.** Altı kanıt kartını incele, kanıt panosunu aç ve E1'i "Uygulama telefonun konumunu kullandı" açıklamasına bağla. Tek kart bunu çürütmeye yetmez. E4'ü de bağlayınca yeter. Sonra "Bağlantıdan bölge öner" ayarını kapat ve *İki gelecek* sekmesini aç.

![Vaka 001'in iki geleceği yan yana, bir farkın açıklamasıyla](docs/media/two-futures.webp)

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
| `npm run test:e2e` | Derler, sonra gerçek tarayıcıda oynar |
| `npm run test:browsers` | Aynısını Chromium, Firefox ve Safari'nin motoru WebKit'te yapar |
| `npm run lint` | Statik denetim |
| `npm run typecheck` | Yalnızca tip denetimi |
| `npm run build` | Tip denetimi ve `dist/` klasörüne üretim derlemesi |
| `npm run check:dist` | Derlemenin eksiksiz olduğunu denetler |
| `npm run preview` | Üretim derlemesini yerelde sunar |

`test:e2e` bir tarayıcı ister: bir kez `npx playwright install chromium` çalıştır ya da kurulu Chrome için `PLAYWRIGHT_CHANNEL=chrome` ayarla. `test:browsers` için ayrıca `npx playwright install firefox webkit` gerekir.

## GitHub Pages'te yayımlama

1. `shadow-dossier` adlı bir depo oluştur ve `main` dalını gönder.
2. Depoda **Settings → Pages** bölümünü aç, **Source** için **GitHub Actions** seç.
3. `main` dalına gönderim yap ya da Actions sekmesinden **Deploy to GitHub Pages** iş akışını çalıştır.

`deploy.yml` yayımlamadan önce testleri çalıştırır ve derleme alır. Pages'e yazma izni yalnızca son iştedir. Dosya yolları göreli olduğu için depo adı farklı da olabilir.

## Simülasyon nasıl çalışır?

`src/engine` içindeki motor saf fonksiyonlardan oluşur ve arayüzden habersizdir. Kısaca:

- Aynı vaka ve aynı kararlar her zaman aynı sonucu verir.
- Bir olay; koşulu sağlanıyorsa, bağlantısı açıksa ve gerektirdiği olaylar olmuşsa gerçekleşir. Başka hiçbir şey neden sayılmaz.
- Karar, seçilen andan sonra geçerli olur, geçerli kalır ve özgün akışla o andan itibaren karşılaştırılır. Özgün çizelge hiç değişmez.
- Bir açıklama, ancak önceden tanımlı bir kart grubunun tamamı bağlanınca *destekleniyor* ya da *çelişiyor* olur.
- Koşullar veridir. Projede `eval` ya da `Function` kullanılmaz.

Kuralların tamamı [Simulation rules](docs/simulation-rules.md), modüller, adresler, testler ve ölçülen boyut [Architecture](docs/architecture.md) belgesinde (İngilizce).

## Yeni vaka ekleme

Vakayı stüdyoda kur, JSON olarak dışa aktar ve `src/data/scenarios/` klasörüne koy. Bu klasördeki dosyalar kendiliğinden yüklenir. Yerleşik vakalarda bütün metinler `{ "en": "…", "tr": "…" }` biçiminde iki dilli olmalıdır. Biçim ve eksiksiz bir örnek [docs/scenario-format.md](docs/scenario-format.md), kontrol listesi [CONTRIBUTING.md](CONTRIBUTING.md) dosyasında (ikisi de İngilizce).

## Mahremiyet yaklaşımı

- Her şey tarayıcında kalır. İlerleme `localStorage` içinde tutulur; depolama kullanılamıyorsa uygulama yine çalışır ve bunu söyler.
- Üretim derlemesindeki Content Security Policy, başka sunuculara bağlantıyı engeller. Yazı tipleri paketin içindedir.
- Harici bağlantılar yalnızca tıklayınca açılır ve yönlendiren bilgisi göndermez.
- İçe aktarılan dosyalar yerelde okunur, şemaya göre denetlenir ve yalnızca bilinen alanlardan yeniden kurulur.
- Gerçek kişilerin yerini bulan, kimliğini çıkaran ya da onları araştıran bir özellik yoktur.

Korumalar, kapsamadıkları ve sorun bildirme yolu [SECURITY.md](SECURITY.md) dosyasında (İngilizce).

## Modelin sınırları ve varsayımlar

- Bütün kişiler, şirketler ve olaylar uydurmadır. Vakalar gerçek sistemleri basitleştirir, güvenlik denetimi değildir.
- Vaka 001: Bağlantıdan bölge tahmini gerçekte yanılabilir ya da hiç yapılamayabilir. Model hep aynı bölgeyi verir.
- Vaka 002: "Uçtan uca şifreli", "servis okuyamaz" olarak modellenir. Anahtar doğrulama, ele geçirilmiş cihazlar ve mesajı ileten alıcılar anlatılır ama simüle edilmez.
- Vaka 003: Oturum çerezinin `Secure` olduğu ve yalnızca kütüphaneye gittiği, tarayıcının da diğer şirketlere sayfayı değil yalnızca yönlendiren siteyi bildirdiği varsayılır. Reklam çerezleri kavram ağında anlatılır, vakada yer almaz.
- Mahremiyet puanı yoktur, çünkü model bunun için bilimsel bir temel sunmaz.
- Ayarlar her olayın gerçekleştiği anda okunur; yalnızca vakada yazılı bağımlılıklar neden sayılır. [Bütün kurallar](docs/simulation-rules.md) (İngilizce).
- Erişilebilirlik otomatik kurallarla, klavyeyle ve altı ekran boyutunda; Chromium, Firefox ve WebKit'te denetlendi. Safari'nin kendisi ve gerçek telefonlar denenmedi. Ekran okuyucuyla ya da ona ihtiyaç duyan kişilerle denenmedi.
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
