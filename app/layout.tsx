import type {Metadata, Viewport} from 'next';
import './globals.css';
import './identity.css';

export const metadata: Metadata = {
  title: {default: 'Святые Рабы — библиотека переводов', template: '%s · Святые Рабы'},
  description: 'Четырнадцать новелл. Одна команда. Читайте переводы «Святых Рабов»: каталог, оглавления, закладки и удобная читалка.',
  icons: {icon: '/favicon.svg', shortcut: '/favicon.svg'},
  openGraph: {
    title: 'Святые Рабы — библиотека переводов',
    description: 'Четырнадцать новелл. Одна команда. У каждого своя одержимость — наша переводить.',
    locale: 'ru_RU',
    type: 'website',
  },
};

export const viewport: Viewport = {themeColor: '#0a0908', colorScheme: 'dark light'};

// Тема применяется до первой отрисовки, чтобы светлая тема не мигала тёмной.
const themeScript = `try{var t=JSON.parse(localStorage.getItem('sr:theme')||'"dark"');document.documentElement.dataset.theme=t==='light'?'light':'dark'}catch(e){}`;

export default function RootLayout({children}: {children: React.ReactNode}) {
  return <html lang="ru" suppressHydrationWarning>
    <head>
      <script dangerouslySetInnerHTML={{__html: themeScript}}/>
      <link rel="preload" href="/fonts/Oswald-variable.woff2" as="font" type="font/woff2" crossOrigin="anonymous"/>
      <link rel="preload" href="/fonts/GolosText-variable.woff2" as="font" type="font/woff2" crossOrigin="anonymous"/>
    </head>
    <body>{children}</body>
  </html>;
}
