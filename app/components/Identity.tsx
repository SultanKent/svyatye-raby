'use client';

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties, PointerEvent as ReactPointerEvent, ReactNode} from 'react';
import {ArrowRight, ArrowUpRight, BookOpen, MessageCircle, Pause, Play, Shuffle} from 'lucide-react';
import Link from './SiteLink';
import type {Book, Reading} from '@/lib/types';
import {TEAM_URL, TELEGRAM_URL} from '@/lib/types';
import {plural, readStore, writeStore} from '@/lib/browser-store';
import {CoverWall, Embers} from './Backdrops';
import team from '@/data/team.json';
import atmospheres from '@/data/atmospheres.json';

type Member = typeof team.members[number];

export function CollectiveMark() {
  return <svg viewBox="0 0 56 56" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
    <circle cx="28" cy="26" r="17"/>
    <path d="M28 2v51M5 26h46M12 10l32 32M44 10L12 42"/>
    <circle cx="28" cy="26" r="5"/>
    <path d="M19 49h18"/>
  </svg>;
}

/** Мазок «запёкшейся крови» — используется скупо. */
function InkTrace({className = ''}: {className?: string}) {
  return <svg className={`ink-trace ${className}`} viewBox="0 0 260 160" fill="currentColor" aria-hidden="true">
    <path d="M11 105c47-11 94-40 143-43-38 8-83 30-112 38 67-11 136-40 209-48-65 14-137 47-189 62 41-8 79-19 114-25-44 15-92 27-136 35l-21 3 29-15-37 6z"/>
    <path d="m66 63 4 17-2 20-5-13zM176 103l2 11-3 25-2-25zM111 94l2 33-3-16z"/>
    <ellipse cx="32" cy="79" rx="3" ry="2"/><ellipse cx="201" cy="49" rx="2" ry="4"/><ellipse cx="83" cy="137" rx="2" ry="3"/>
    <circle cx="23" cy="126" r="1.5"/><circle cx="190" cy="95" r="2"/><circle cx="39" cy="53" r="1.4"/><circle cx="157" cy="40" r="2.4"/>
  </svg>;
}

function latestReading(books: Book[], progress: Record<string, Reading>) {
  return Object.values(progress)
    .filter(item => books.some(book => book.id === item.id))
    .sort((a, b) => b.updatedAt - a.updatedAt)[0];
}

function useStillMotion() {
  const [paused, setPaused] = useState(false);
  useEffect(() => setPaused(readStore<boolean>('still-wall', false)), []);
  const toggle = () => {
    setPaused(!paused);
    writeStore('still-wall', !paused);
  };
  return [paused, toggle] as const;
}

/* ------------------------------------------------------------------ */
/* Первый экран главной: стена обложек с фонарём                        */
/* ------------------------------------------------------------------ */

export function LibraryHero({books, progress = {}}: {books: Book[]; progress?: Record<string, Reading>}) {
  const hero = useRef<HTMLElement>(null);
  const [paused, togglePaused] = useStillMotion();
  const recent = latestReading(books, progress);
  const totalChapters = books.reduce((sum, book) => sum + (book.chapterCount || 0), 0);
  const recentBook = recent ? books.find(book => book.id === recent.id) : undefined;

  return <section ref={hero} className={`hero hero-covers${paused ? ' hero-still' : ''}`} aria-labelledby="hero-title">
    <div className="hero-backdrop">
      <CoverWall books={books} paused={paused} host={hero}/>
      <div className="hero-vignette"/>
    </div>

    <div className="hero-center">
      <p className="hero-kicker">Независимая команда переводчиков</p>
      <h1 id="hero-title" className="hero-title">
        <span>Святые</span>
        <span>Рабы<b className="hero-title-period">.</b></span>
      </h1>
      <p className="hero-description">Переводим китайские и английские веб-новеллы. {books.length} историй, {totalChapters.toLocaleString('ru-RU')} глав — и удобная читалка, которая помнит, где вы остановились.</p>
      <div className="hero-actions">
        {recent && recentBook
          ? <>
            <Link className="button primary" href={`/read/${recent.id}/${recent.chapterId}`}><BookOpen size={18}/>Продолжить · глава {recent.number}</Link>
            <Link href="#library" className="hero-secondary">{recentBook.title} <ArrowRight size={15}/></Link>
          </>
          : <>
            <Link className="button primary" href="#library"><BookOpen size={18}/>К переводам</Link>
            <Link href="/about" className="hero-secondary">Кто за этим стоит <ArrowRight size={15}/></Link>
          </>}
      </div>
    </div>

    <div className="hero-bottomline">
      <dl className="hero-stats">
        <div><dt>новелл</dt><dd>{String(books.length).padStart(2, '0')}</dd></div>
        <div><dt>глав в наших ветках</dt><dd>{totalChapters.toLocaleString('ru-RU')}</dd></div>
        <div><dt>участников</dt><dd>{String(team.members.length).padStart(2, '0')}</dd></div>
      </dl>
      <button className="hero-motion" aria-pressed={paused} onClick={togglePaused}>
        {paused ? <Play size={13}/> : <Pause size={13}/>}<span>{paused ? 'Включить движение' : 'Остановить движение'}</span>
      </button>
    </div>
  </section>;
}

/* ------------------------------------------------------------------ */
/* Шапка внутренних страниц                                            */
/* ------------------------------------------------------------------ */

export function PageHero({eyebrow, title, children, backdrop, books = []}: {
  eyebrow: string;
  title: ReactNode;
  children?: ReactNode;
  backdrop: 'covers' | 'embers';
  books?: Book[];
}) {
  const host = useRef<HTMLElement>(null);
  const [paused] = useStillMotion();
  return <section ref={host} className={`page-hero page-hero-${backdrop}`}>
    <div className="hero-backdrop">
      {backdrop === 'covers' && books.length > 0 && <CoverWall books={books} paused={paused} host={host}/>}
      {backdrop === 'embers' && <Embers paused={paused}/>}
      <div className="hero-vignette"/>
    </div>
    <div className="page-hero-inner">
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      {children}
    </div>
  </section>;
}

/* ------------------------------------------------------------------ */
/* Лента обложек                                                       */
/* ------------------------------------------------------------------ */

export function CoverStrip({books}: {books: Book[]}) {
  const items = [...books, ...books];
  return <section className="cover-strip" aria-label="Все наши новеллы">
    <div className="cover-strip-track">
      {items.map((book, index) => {
        const clone = index >= books.length;
        return <Link
          key={`${book.id}-${index}`}
          href={`/novel/${book.id}`}
          className="cover-strip-item"
          style={{'--book-accent': atmospheres[book.id as keyof typeof atmospheres]?.accent} as CSSProperties}
          aria-hidden={clone || undefined}
          tabIndex={clone ? -1 : undefined}
        >
          <img className={book.id === 'sin' ? 'cover-sin' : undefined} src={book.cover} alt={clone ? '' : `Обложка «${book.title}»`} loading="lazy" decoding="async"/>
          <span className="cover-strip-caption"><strong>{book.title}</strong><small>{plural(book.chapterCount)}</small></span>
        </Link>;
      })}
    </div>
  </section>;
}

/* ------------------------------------------------------------------ */
/* Команда: карточки в рамках                                          */
/* ------------------------------------------------------------------ */

const MEMBER_ACCENTS = ['#c9463a', '#c99a4f', '#8fb0cf', '#b89ac0', '#7fa596', '#a49fd0', '#cf9a60', '#b06d77'];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

function Corner({className}: {className: string}) {
  return <svg className={`mc-corner ${className}`} viewBox="0 0 44 44" fill="none" aria-hidden="true">
    <path d="M1 43V1h42" stroke="currentColor" strokeWidth="1.2"/>
    <path d="M7 37V7h30" stroke="currentColor" strokeWidth=".8" opacity=".55"/>
    <rect x="-3.2" y="-3.2" width="6.4" height="6.4" transform="translate(7 7) rotate(45)" fill="currentColor"/>
  </svg>;
}

function MemberCard({member, index}: {member: Member; index: number}) {
  const ref = useRef<HTMLAnchorElement>(null);
  const frame = 'frame' in member ? member.frame : undefined;

  function onMove(event: ReactPointerEvent<HTMLAnchorElement>) {
    if (event.pointerType !== 'mouse') return;
    const element = ref.current;
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    element.style.setProperty('--ry', `${((x - .5) * 10).toFixed(2)}deg`);
    element.style.setProperty('--rx', `${((.5 - y) * 10).toFixed(2)}deg`);
    element.style.setProperty('--sx', `${(x * 100).toFixed(1)}%`);
    element.style.setProperty('--sy', `${(y * 100).toFixed(1)}%`);
  }
  function onLeave() {
    const element = ref.current;
    if (!element) return;
    element.style.setProperty('--rx', '0deg');
    element.style.setProperty('--ry', '0deg');
  }

  return <a
    ref={ref}
    className="member-card"
    href={member.profileUrl}
    target="_blank"
    rel="noreferrer"
    style={{'--m-accent': MEMBER_ACCENTS[index % MEMBER_ACCENTS.length]} as CSSProperties}
    aria-label={`${member.name} — ${member.roles.join(', ')}. Профиль на RanobeLib`}
    onPointerMove={onMove}
    onPointerLeave={onLeave}
  >
    <span className="mc-inner">
      <Corner className="tl"/><Corner className="tr"/><Corner className="bl"/><Corner className="br"/>
      <span className="mc-top" aria-hidden="true">
        <span>№ {String(index + 1).padStart(2, '0')}</span>
        <span className="mc-roman">{ROMAN[index] || index + 1}</span>
      </span>
      <span className="mc-window">
        <img className="mc-bg" src={member.avatar} alt="" loading="lazy"/>
        <span className={`mc-avatar${frame ? ' has-frame' : ''}`}>
          <img src={member.avatar} alt="" width="160" height="160" loading="lazy"/>
          {frame && <img className="mc-frame" src={frame} alt="" loading="lazy"/>}
        </span>
      </span>
      <h3 className="mc-name">{member.name}</h3>
      <span className="mc-divider" aria-hidden="true"><i/><b/><i/></span>
      <span className="mc-roles">{member.roles.join(' · ')}</span>
      <span className="mc-link">Профиль <ArrowUpRight size={14}/></span>
    </span>
    <span className="mc-shine" aria-hidden="true"/>
  </a>;
}

export function TeamSection({full = false}: {full?: boolean}) {
  return <section className={`team-section${full ? ' team-section-full' : ' section'}`} id="team" aria-labelledby="team-title">
    {!full && <div className="section-heading team-section-heading">
      <div>
        <p className="eyebrow">Переводы делают люди</p>
        <h2 id="team-title">Святые. <em>Поимённо.</em></h2>
      </div>
      <div className="team-heading-note">
        <span>Восемь имён.<br/>Одна общая одержимость.</span>
        <Link href="/about" className="text-link">О команде <ArrowRight size={15}/></Link>
      </div>
    </div>}
    {full && <h2 id="team-title" className="sr-only">Участники команды</h2>}
    <ul className="team-grid">
      {team.members.map((member, index) => <li key={member.id}><MemberCard member={member} index={index}/></li>)}
    </ul>
  </section>;
}

export function AboutTeam() {
  return <div className="team-page">
    <PageHero eyebrow="Святые Рабы / команда" title={<>Святые. <em>Поимённо.</em></>} backdrop="embers">
      <p className="page-hero-text">Переводят, редактируют, выкладывают главы. <strong>Вот кому говорить спасибо.</strong></p>
      <dl className="page-hero-facts">
        <div><dt>участников</dt><dd>{String(team.members.length).padStart(2, '0')}</dd></div>
        <div><dt>переводчиков</dt><dd>{String(team.members.filter(m => m.roles.includes('Переводчик')).length).padStart(2, '0')}</dd></div>
        <div><dt>редакторов</dt><dd>{String(team.members.filter(m => m.roles.includes('Редактор')).length).padStart(2, '0')}</dd></div>
      </dl>
    </PageHero>
    <TeamSection full/>
    <section className="team-story" aria-labelledby="team-story-title">
      <div className="team-portrait"><img src="/covers/team.jpg" alt="Аватар команды Святые Рабы" width="375" height="528" loading="lazy"/></div>
      <div className="team-story-copy">
        <p className="eyebrow">Наша библиотека</p>
        <h2 id="team-story-title">Общая <em>одержимость.</em></h2>
        <p>Здесь собраны четырнадцать новелл нашей команды. Культивация, мистика, приключения — истории, к которым мы возвращаемся за следующей главой.</p>
        <p>Новости переводов и общение с командой — в Telegram. По вопросам заходите в обсуждение канала.</p>
        <div className="team-links">
          <a href={TELEGRAM_URL} className="button primary" target="_blank" rel="noreferrer"><MessageCircle size={18}/>Наш Telegram</a>
          <a href={TEAM_URL} className="text-link" target="_blank" rel="noreferrer">Команда на RanobeLib <ArrowUpRight size={15}/></a>
        </div>
      </div>
      <span className="team-side-label" aria-hidden="true">НА ПОЛЯХ ЭТИХ ИСТОРИЙ — МЫ.</span>
    </section>
    <CommunityPanel/>
  </div>;
}

export function CommunityPanel() {
  return <section className="community-panel">
    <div className="community-symbol" aria-hidden="true"><CollectiveMark/></div>
    <div>
      <p className="eyebrow">Между главами</p>
      <h2>Обсудим прочитанное?</h2>
      <p>Новости переводов, разговоры о новеллах и сама команда.</p>
    </div>
    <a href={TELEGRAM_URL} target="_blank" rel="noreferrer" className="community-link">
      <MessageCircle size={24}/>
      <span>@passivkii<small>Наш Telegram</small></span>
      <ArrowUpRight size={20}/>
    </a>
  </section>;
}

export function Afterword({books, progress}: {books: Book[]; progress: Record<string, Reading>}) {
  const recent = latestReading(books, progress);
  function chooseStory() {
    const book = books[Math.floor(Math.random() * books.length)];
    if (book) window.location.assign(`/novel/${book.id}`);
  }
  return <section className="afterword" aria-labelledby="afterword-title">
    <span className="afterword-index">Конец страницы / не истории</span>
    <div className="afterword-mark" aria-hidden="true"><CollectiveMark/></div>
    <h2 id="afterword-title">Ещё одну<br/><em>главу.</em></h2>
    <span className="afterword-note" aria-hidden="true">и точно спать.</span>
    <div className="afterword-actions">
      {recent
        ? <Link className="button primary" href={`/read/${recent.id}/${recent.chapterId}`}><BookOpen size={18}/>Вернуться к чтению</Link>
        : <button className="button primary" onClick={chooseStory}><Shuffle size={18}/>Выбрать историю за меня</button>}
      <Link href="/catalog" className="text-link">Весь каталог <ArrowRight size={15}/></Link>
    </div>
    <InkTrace/>
  </section>;
}
