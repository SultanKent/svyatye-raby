'use client';

import {ArrowUp, ArrowUpRight, MessageCircle} from 'lucide-react';
import Link from './SiteLink';
import type {Book} from '@/lib/types';
import {TEAM_URL, TELEGRAM_URL} from '@/lib/types';
import {plural} from '@/lib/browser-store';
import {bookAccent, thumb} from './Frame';
import team from '@/data/team.json';

function Mark() {
  return <svg viewBox="0 0 56 56" fill="none" aria-hidden="true">
    <circle cx="28" cy="26" r="17"/>
    <path d="M28 2v51M5 26h46M12 10l32 32M44 10L12 42"/>
    <circle className="brand-core" cx="28" cy="26" r="4.5"/>
    <path d="M19 49h18"/>
  </svg>;
}

/** Огромная надпись «СВЯТЫЕ РАБЫ», внутри которой медленно едут обложки. */
function CoverWordmark({books}: {books: Book[]}) {
  const W = 1400, H = 270, tile = 180;
  const row = [...books, ...books];
  return <svg className="footer-mark" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Святые Рабы">
    <defs>
      <clipPath id="footer-mark-clip">
        <text x={W / 2 - 22} y="236" textAnchor="middle" textLength={W - 90} lengthAdjust="spacingAndGlyphs" className="footer-mark-text">СВЯТЫЕ РАБЫ</text>
      </clipPath>
      <linearGradient id="footer-mark-shade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#0a0908" stopOpacity=".05"/>
        <stop offset="1" stopColor="#0a0908" stopOpacity=".55"/>
      </linearGradient>
    </defs>
    <g clipPath="url(#footer-mark-clip)">
      <rect width={W} height={H} fill="#1d1714"/>
      <g className="footer-mark-strip">
        {row.map((book, i) => <image key={i} href={thumb(book.cover)} x={i * tile} y={-30} width={tile} height={tile * 1.5} preserveAspectRatio="xMidYMid slice"/>)}
      </g>
      <rect width={W} height={H} fill="url(#footer-mark-shade)"/>
    </g>
    <text x={W / 2 - 22} y="236" textAnchor="middle" textLength={W - 90} lengthAdjust="spacingAndGlyphs" className="footer-mark-text footer-mark-outline">СВЯТЫЕ РАБЫ</text>
    <rect x={W - 44} y="196" width="40" height="40" fill="#c23a30"/>
  </svg>;
}

export function Footer({books = []}: {books?: Book[]}) {
  const totalChapters = books.reduce((sum, book) => sum + (book.chapterCount || 0), 0);
  return <footer className="site-footer">
    <div className="footer-glow" aria-hidden="true"/>
    <div className="footer-inner">

      <section className="footer-cta">
        <div>
          <p className="eyebrow">Между главами</p>
          <h2>Новая глава вышла{'\u00a0'}— <em>узнаете первыми.</em></h2>
          <p>Анонсы, обсуждения и сама команда — в нашем Telegram.</p>
        </div>
        <div className="footer-cta-actions">
          <a className="button primary" href={TELEGRAM_URL} target="_blank" rel="noreferrer"><MessageCircle size={18}/>Подписаться · @passivkii</a>
          <a className="button secondary" href={TEAM_URL} target="_blank" rel="noreferrer">Мы на RanobeLib <ArrowUpRight size={16}/></a>
        </div>
      </section>

      <div className="footer-grid">
        <div className="footer-brand">
          <Link href="/" className="footer-logo" aria-label="Святые Рабы — главная"><Mark/><span>Святые<br/>Рабы<b>.</b></span></Link>
          <p className="footer-motto">Читаем сами.<br/>Переводим для вас.</p>
          {books.length > 0 && <dl className="footer-stats">
            <div><dt>новелл</dt><dd>{books.length}</dd></div>
            <div><dt>глав</dt><dd>{totalChapters.toLocaleString('ru-RU')}</dd></div>
            <div><dt>в команде</dt><dd>{team.members.length}</dd></div>
          </dl>}
        </div>

        {books.length > 0 && <nav className="footer-col footer-novels" aria-label="Все новеллы">
          <h3>Новеллы</h3>
          <ul>
            {books.map(book => <li key={book.id}>
              <Link href={`/novel/${book.id}`} style={{'--b-accent': bookAccent(book.id)} as React.CSSProperties}>
                <i aria-hidden="true"/>{book.title}<small>{plural(book.chapterCount)}</small>
              </Link>
            </li>)}
          </ul>
        </nav>}

        <nav className="footer-col" aria-label="Разделы">
          <h3>Разделы</h3>
          <ul>
            <li><Link href="/">Главная</Link></li>
            <li><Link href="/catalog">Все переводы</Link></li>
            <li><Link href="/updates">Свежие главы</Link></li>
            <li><Link href="/shelf">Моя полка</Link></li>
            <li><Link href="/about">Команда</Link></li>
          </ul>
        </nav>

        <div className="footer-col footer-team">
          <h3>Переводят</h3>
          <Link href="/about" className="footer-faces" aria-label="Все участники команды">
            {team.members.map(member => <img key={member.id} src={member.avatar} alt="" title={member.name} loading="lazy"/>)}
          </Link>
          <p>{team.members.length} человек: переводчики, редакторы и заливщики.</p>
          <Link href="/about" className="text-link">Познакомиться <ArrowUpRight size={14}/></Link>
        </div>
      </div>

      {books.length > 0 && <Link href="/catalog" className="footer-mark-link" aria-label="Все переводы"><CoverWordmark books={books}/></Link>}

      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Святые Рабы · независимая команда переводчиков</span>
        <span>Права на произведения принадлежат авторам — они указаны на страницах новелл.</span>
        <span className="footer-bottom-end">
          <b className="age">18+</b>
          <button type="button" className="footer-top-button" onClick={() => window.scrollTo({top: 0, behavior: 'smooth'})}><ArrowUp size={15}/>Наверх</button>
        </span>
      </div>
    </div>
  </footer>;
}
