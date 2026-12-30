import type { InlineSource } from '../../engine/types';

export interface Source extends InlineSource {
  publisher: string;
  language: 'en' | 'tr';
  /** What was actually checked while writing the texts (December 2026). */
  checked: 'read' | 'opened';
}

/**
 * `read`: the page content was read and used to verify a statement in this project.
 * `opened`: the address and title were confirmed; the page is offered as further reading.
 */
export const SOURCES: Source[] = [
  { id: 'ssd-metadata', title: 'Why Communication Metadata Matters', publisher: 'EFF Surveillance Self-Defense', url: 'https://ssd.eff.org/module/why-metadata-matters', language: 'en', checked: 'read' },
  { id: 'ssd-encryption', title: 'What Should I Know About Encryption?', publisher: 'EFF Surveillance Self-Defense', url: 'https://ssd.eff.org/module/what-should-i-know-about-encryption', language: 'en', checked: 'read' },
  { id: 'ssd-android', title: 'How to: Get to Know Android Privacy and Security Settings', publisher: 'EFF Surveillance Self-Defense', url: 'https://ssd.eff.org/module/how-to-get-to-know-android-privacy-and-security-settings', language: 'en', checked: 'read' },
  { id: 'ssd-home', title: 'Surveillance Self-Defense', publisher: 'EFF', url: 'https://ssd.eff.org/', language: 'en', checked: 'opened' },
  { id: 'ssd-vpn', title: 'Choosing the VPN That’s Right for You', publisher: 'EFF Surveillance Self-Defense', url: 'https://ssd.eff.org/module/choosing-vpn-thats-right-you', language: 'en', checked: 'opened' },
  { id: 'ssd-passwords', title: 'Creating Strong Passwords', publisher: 'EFF Surveillance Self-Defense', url: 'https://ssd.eff.org/module/creating-strong-passwords', language: 'en', checked: 'opened' },
  { id: 'android-location', title: 'Request location permissions', publisher: 'Android Developers', url: 'https://developer.android.com/develop/sensors-and-location/location/permissions', language: 'en', checked: 'read' },
  { id: 'mdn-cookies', title: 'Using HTTP cookies', publisher: 'MDN', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies', language: 'en', checked: 'read' },
  { id: 'mdn-third-party', title: 'Third-party cookies', publisher: 'MDN', url: 'https://developer.mozilla.org/en-US/docs/Web/Privacy/Guides/Third-party_cookies', language: 'en', checked: 'opened' },
  { id: 'nist-zt', title: 'SP 800-207, Zero Trust Architecture', publisher: 'NIST', url: 'https://csrc.nist.gov/pubs/sp/800/207/final', language: 'en', checked: 'read' },
  { id: 'owasp-home', title: 'OWASP Foundation', publisher: 'OWASP', url: 'https://owasp.org/', language: 'en', checked: 'opened' },
  { id: 'owasp-access', title: 'A01:2021 Broken Access Control', publisher: 'OWASP Top 10', url: 'https://owasp.org/Top10/A01_2021-Broken_Access_Control/', language: 'en', checked: 'opened' },
  { id: 'owasp-idor', title: 'Insecure Direct Object Reference Prevention', publisher: 'OWASP Cheat Sheet Series', url: 'https://cheatsheetseries.owasp.org/cheatsheets/Insecure_Direct_Object_Reference_Prevention_Cheat_Sheet.html', language: 'en', checked: 'opened' },
  { id: 'owasp-session', title: 'Session Management', publisher: 'OWASP Cheat Sheet Series', url: 'https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html', language: 'en', checked: 'opened' },
  { id: 'owasp-tls', title: 'Transport Layer Security', publisher: 'OWASP Cheat Sheet Series', url: 'https://cheatsheetseries.owasp.org/cheatsheets/Transport_Layer_Security_Cheat_Sheet.html', language: 'en', checked: 'opened' },
  { id: 'arka-kapi', title: 'Arka Kapı Dergi', publisher: 'Arka Kapı', url: 'https://arkakapidergi.com/', language: 'tr', checked: 'read' },
  { id: 'arka-kapi-archive', title: 'Arka Kapı Dergisi Sayıları (index)', publisher: 'edu.anarcho-copy.org', url: 'https://edu.anarcho-copy.org/T%C3%BCrk%C3%A7e%20-%20Turkish/Arka%20Kap%C4%B1%20Dergisi%20Say%C4%B1lar%C4%B1/', language: 'tr', checked: 'read' },
];

export const SOURCE_IDS = SOURCES.map((s) => s.id);

export function resolveSource(ref: string | InlineSource): (InlineSource & Partial<Source>) | undefined {
  return typeof ref === 'string' ? SOURCES.find((s) => s.id === ref) : ref;
}
