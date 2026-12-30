import type { Text } from '../../engine/types';

export interface Concept {
  id: string;
  x: number;
  y: number;
  label: Text;
  summary: Text;
  example: Text;
  related: string[];
  cases: string[];
  sources: string[];
}

export const CONCEPTS: Concept[] = [
  { id: 'privacy', x: 500, y: 300, related: ['metadata', 'permissions', 'cookies', 'e2ee', 'access', 'vpn'], cases: ['invisible-trace', 'shadow-of-the-message', 'cookie-forest'], sources: ['ssd-home', 'arka-kapi'],
    label: { en: 'Digital privacy', tr: 'Dijital mahremiyet' },
    summary: { en: 'Having a say in who learns what about you, and for what purpose. It is not about having something to hide.', tr: 'Hakkında kimin neyi, hangi amaçla öğreneceği konusunda söz sahibi olmak. Saklayacak bir şeyin olmasıyla ilgili değildir.' },
    example: { en: 'Deniz is happy to tell a weather app a city, but not to be followed around by it.', tr: 'Deniz hava uygulamasına bir şehir söylemekten rahatsız olmaz ama uygulama tarafından takip edilmek istemez.' } },
  { id: 'metadata', x: 300, y: 170, related: ['e2ee', 'https'], cases: ['shadow-of-the-message', 'invisible-trace'], sources: ['ssd-metadata'],
    label: { en: 'Metadata', tr: 'Üst veri' },
    summary: { en: 'Everything about a communication except what was said: who, when, how long, from where. Like the outside of an envelope.', tr: 'Bir iletişimin, söylenenler dışındaki her şeyi: kim, ne zaman, ne kadar, nereden. Bir zarfın dış yüzü gibi.' },
    example: { en: 'Whisperline cannot read Ada’s message but still knows she wrote to Baran at 21:02.', tr: 'Fısıltı, Ada’nın mesajını okuyamaz ama 21:02’de Baran’a yazdığını bilir.' } },
  { id: 'e2ee', x: 500, y: 90, related: ['https', 'metadata'], cases: ['shadow-of-the-message'], sources: ['ssd-encryption'],
    label: { en: 'End-to-end encryption', tr: 'Uçtan uca şifreleme' },
    summary: { en: 'Only the devices at the two ends can open the content; the service in between cannot. It does not hide metadata, and it does not cover copies such as backups.', tr: 'İçeriği yalnızca iki uçtaki cihazlar açabilir, aradaki servis açamaz. Üst veriyi gizlemez; yedek gibi kopyaları da kapsamaz.' },
    example: { en: 'The message is sealed for the service, yet an unlocked cloud backup holds the same text openly.', tr: 'Mesaj servise kapalıdır, ama kilitsiz bir bulut yedeğinde aynı metin açık hâlde durur.' } },
  { id: 'https', x: 720, y: 160, related: ['cookies', 'vpn'], cases: ['cookie-forest'], sources: ['ssd-encryption', 'owasp-tls'],
    label: { en: 'HTTPS', tr: 'HTTPS' },
    summary: { en: 'Protects data on the road between browser and website. The website at the end of the road reads everything it receives.', tr: 'Verileri tarayıcı ile site arasındaki yolda korur. Yolun sonundaki site, kendisine gelen her şeyi okur.' },
    example: { en: 'The café network can tell Ece contacted the library, but not that she read about stars. The library knows both.', tr: 'Kafe ağı Ece’nin kütüphaneye bağlandığını anlar ama yıldızları okuduğunu göremez. Kütüphane ikisini de bilir.' } },
  { id: 'cookies', x: 850, y: 300, related: ['access'], cases: ['cookie-forest'], sources: ['mdn-cookies', 'mdn-third-party'],
    label: { en: 'Cookies', tr: 'Çerezler' },
    summary: { en: 'Small notes a site asks the browser to keep and hand back. A session cookie keeps you signed in at one site; third-party cookies can link visits across sites.', tr: 'Bir sitenin tarayıcıdan saklamasını ve geri vermesini istediği küçük notlar. Oturum çerezi tek bir sitede oturumunu açık tutar; üçüncü taraf çerezleri farklı sitelerdeki ziyaretleri birbirine bağlayabilir.' },
    example: { en: 'Pinewood Library’s cookie keeps Ece signed in and is never sent to the map company.', tr: 'Çamlık Kütüphanesi’nin çerezi Ece’nin oturumunu açık tutar ve harita şirketine hiç gönderilmez.' } },
  { id: 'vpn', x: 690, y: 420, related: ['metadata'], cases: ['invisible-trace'], sources: ['ssd-vpn', 'ssd-encryption'],
    label: { en: 'VPN', tr: 'VPN' },
    summary: { en: 'Routes your connection through another company. Sites then see that company’s address, and the trust you placed in your internet provider moves to the VPN provider. It does not make you anonymous.', tr: 'Bağlantını başka bir şirket üzerinden geçirir. Siteler o şirketin adresini görür; internet sağlayıcına duyduğun güven VPN sağlayıcısına taşınır. Seni anonim yapmaz.' },
    example: { en: 'With a VPN the region estimator would have guessed the VPN exit’s region instead of Mavikent.', tr: 'VPN olsaydı bölge tahmincisi Mavikent yerine VPN çıkışının bölgesini tahmin ederdi.' } },
  { id: 'permissions', x: 250, y: 330, related: ['access'], cases: ['invisible-trace'], sources: ['ssd-android', 'android-location'],
    label: { en: 'Mobile permissions', tr: 'Mobil izinler' },
    summary: { en: 'Rules the phone enforces about what an app may read, such as location. They govern the phone’s own data, not what a connection reveals.', tr: 'Bir uygulamanın neyi okuyabileceğine dair, telefonun uyguladığı kurallar; örneğin konum. Telefondaki veriyi yönetir, bağlantının açığa çıkardığını değil.' },
    example: { en: 'With location off, Pocket Sky gets nothing from the phone and yet still receives a rough region from the server.', tr: 'Konum kapalıyken Cep Göğü telefondan bir şey alamaz ama sunucudan yine de kaba bir bölge öğrenir.' } },
  { id: 'access', x: 400, y: 460, related: ['zerotrust', 'idor', 'passwords'], cases: ['cookie-forest'], sources: ['owasp-access'],
    label: { en: 'Access control', tr: 'Erişim kontrolü' },
    summary: { en: 'Deciding, for every request, whether this person may do this action on this record. Knowing who someone is comes first; deciding what they may do is a separate step.', tr: 'Her istekte, bu kişinin bu kayıt üzerinde bu işlemi yapıp yapamayacağına karar vermek. Önce kişinin kim olduğu bilinir; ne yapabileceği ayrı bir adımdır.' },
    example: { en: 'Ece is signed in at the library. She may see her own loans but not another reader’s.', tr: 'Ece kütüphanede oturum açmış durumda. Kendi ödünç listesini görebilir, başka bir okurunkini göremez.' } },
  { id: 'zerotrust', x: 200, y: 520, related: ['passwords'], cases: [], sources: ['nist-zt'],
    label: { en: 'Zero Trust', tr: 'Zero Trust' },
    summary: { en: 'An approach that grants no trust just because a request comes from inside the network. Identity and permission are checked before each session with a resource.', tr: 'Bir isteğe yalnızca ağın içinden geldiği için güvenmeyen yaklaşım. Bir kaynağa her oturum açılmadan önce kimlik ve yetki denetlenir.' },
    example: { en: 'A computer in the library’s back office still has to prove who is using it before opening reader records.', tr: 'Kütüphanenin arka ofisindeki bilgisayar bile okur kayıtlarını açmadan önce kimin kullandığını kanıtlamak zorundadır.' } },
  { id: 'idor', x: 590, y: 545, related: [], cases: [], sources: ['owasp-idor', 'owasp-access'],
    label: { en: 'IDOR', tr: 'IDOR' },
    summary: { en: 'Insecure direct object reference: a system hands over a record because its number was asked for, without checking whether the asker may see it. The remedy is a permission check on every request.', tr: 'Güvensiz doğrudan nesne başvurusu: sistemin, bir kaydı isteyen kişinin yetkisini denetlemeden, yalnızca numarası istendiği için vermesi. Çözümü her istekte yetki denetimidir.' },
    example: { en: 'A fictional library shows any loan slip whose number is entered. The fix is to ask “is this slip yours?” first.', tr: 'Kurgusal bir kütüphane, numarası girilen her ödünç fişini gösteriyor. Düzeltmesi, önce “bu fiş senin mi?” diye sormak.' } },
  { id: 'passwords', x: 390, y: 575, related: [], cases: [], sources: ['ssd-passwords'],
    label: { en: 'Password management', tr: 'Parola yönetimi' },
    summary: { en: 'Using a different, long, random password everywhere, usually kept in a password manager, so that one leak does not open other accounts.', tr: 'Her yerde farklı, uzun ve rastgele bir parola kullanmak ve bunları genellikle bir parola yöneticisinde tutmak; böylece tek bir sızıntı diğer hesapları açmaz.' },
    example: { en: 'Ada used the same password for a forum and her backup. When the forum leaked, the backup was at risk too.', tr: 'Ada bir forumda ve yedeğinde aynı parolayı kullanmıştı. Forum sızınca yedek de riske girdi.' } },
];
