import type {Metadata, Viewport} from 'next';
import './globals.css';
import './identity.css';
import {SITE_NAME, SITE_URL} from '@/lib/site';
import {TEAM_URL, TELEGRAM_URL} from '@/lib/types';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {default: 'Святые Рабы — переводы новелл и ранобэ онлайн', template: '%s · Святые Рабы'},
  description: 'Официальный сайт команды переводчиков «Святые Рабы». Читайте 14 китайских и английских веб-новелл на русском языке: Причудливый мир Дао, Тайны Бессмертного Кукловода, Бледные Огни, Окутанные бездной глубины моря и другие.',
  keywords: [
    'Святые Рабы',
    'команда переводчиков Святые Рабы',
    'переводы новелл',
    'читать новеллы онлайн',
    'китайские новеллы на русском',
    'Причудливый мир Дао',
    'Тайны Бессмертного Кукловода',
    'Я загружен пассивными навыками',
    'Окутанные бездной глубины моря',
    'Бледные Огни',
    'Грехоторговец',
    'Гуйшэ обитель призраков',
  ],
  alternates: {canonical: '/'},
  robots: {
    index: true,
    follow: true,
    googleBot: {index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1},
  },
  icons: {icon: '/favicon.svg', shortcut: '/favicon.svg'},
  openGraph: {
    title: 'Святые Рабы — библиотека переводов новелл',
    description: 'Четырнадцать новелл. Одна команда. Читайте переводы «Святых Рабов» онлайн в удобной читалке.',
    url: SITE_URL,
    siteName: SITE_NAME,
    locale: 'ru_RU',
    type: 'website',
    images: [{url: '/covers/team.jpg', width: 900, height: 1267, alt: 'Команда переводчиков Святые Рабы'}],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Святые Рабы — библиотека переводов новелл',
    description: 'Четырнадцать новелл. Одна команда. Читайте переводы «Святых Рабов» онлайн.',
    images: ['/covers/team.jpg'],
  },
};

export const viewport: Viewport = {themeColor: '#0a0908', colorScheme: 'dark light'};

// Тема применяется до первой отрисовки, чтобы светлая тема не мигала тёмной.
const themeScript = `try{var t=JSON.parse(localStorage.getItem('sr:theme')||'"dark"');document.documentElement.dataset.theme=t==='light'?'light':'dark'}catch(e){}`;

const siteJsonLd = JSON.stringify({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      alternateName: 'Команда переводчиков «Святые Рабы»',
      inLanguage: 'ru-RU',
    },
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: `${SITE_URL}/favicon.svg`,
      sameAs: [TELEGRAM_URL, TEAM_URL],
    },
  ],
}).replace(/</g, '\\u003c');

export default function RootLayout({children}: {children: React.ReactNode}) {
  return <html lang="ru" suppressHydrationWarning>
    <head>
      <meta name="google-site-verification" content="E9gIB0IqSE5NaVkppA-Q8HZbDISS37jqfS4tY7GXI0w"/>
      <meta name="yandex-verification" content="086d177ea9853967"/>
      <script dangerouslySetInnerHTML={{__html: themeScript}}/>
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html: siteJsonLd}}/>
      <link rel="preload" href="/fonts/Oswald-variable.woff2" as="font" type="font/woff2" crossOrigin="anonymous"/>
      <link rel="preload" href="/fonts/GolosText-variable.woff2" as="font" type="font/woff2" crossOrigin="anonymous"/>
    </head>
    <body>{children}</body>
  </html>;
}
