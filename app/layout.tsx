import type {Metadata} from 'next';
import './globals.css';
import './identity.css';
export const metadata:Metadata={title:{default:'Святые Рабы — библиотека переводов',template:'%s · Святые Рабы'},description:'Четырнадцать новелл. Одна команда. Читайте переводы «Святых Рабов»: каталог, оглавления, закладки и удобная читалка.',icons:{icon:'/favicon.svg',shortcut:'/favicon.svg'}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="ru"><head><link rel="preload" href="/fonts/Oswald-variable.woff2" as="font" type="font/woff2" crossOrigin="anonymous"/><link rel="preload" href="/fonts/GolosText-variable.woff2" as="font" type="font/woff2" crossOrigin="anonymous"/></head><body>{children}</body></html>;}
