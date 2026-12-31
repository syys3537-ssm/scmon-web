/** サイト全体の定数。名前・URL は ここだけ。 */
export const APP_NAME = 'サカモン SCMON';
export const APP_NAME_EN = 'Sakamon SCMON';
/** 国の指定（/jp/）を入れない: 見た人の国の App Store へ 自動で振り分けられる */
export const APP_STORE_URL = 'https://apps.apple.com/app/id6832571392';
/** 公開済みの プライバシーポリシー（問い合わせ先も ここにある） */
export const PRIVACY_URL = 'https://syys3537-ssm.github.io/scmon-privacy/';
export const COPYRIGHT = '© 2026 SCMON';

export const SEXES = ['boy', 'girl'] as const;
export const TYPES = ['speed', 'technique', 'power', 'balance'] as const;
export type Sex = (typeof SEXES)[number];
export type AceType = (typeof TYPES)[number];

export const withBase = (path: string): string => `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
