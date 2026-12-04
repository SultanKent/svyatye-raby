'use client';

import {useEffect, useRef, useState} from 'react';
import type {CSSProperties} from 'react';
import {ArrowRight, ArrowUpRight, BookOpen, MessageCircle, Pause, Play, Shuffle} from 'lucide-react';
import Link from './SiteLink';
import type {Book, Reading} from '@/lib/types';
import {TEAM_URL, TELEGRAM_URL} from '@/lib/types';
import {plural, readStore, writeStore} from '@/lib/browser-store';
import {BACKDROPS, CoverWall, Embers, Sigil} from './Backdrops';
import type {BackdropKind} from './Backdrops';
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

/* ------------------------------------------------------------------ */
/* Первый экран                                                        */
/* ------------------------------------------------------------------ */

export function LibraryHero({books, progress = {}}: {books: Book[]; progress?: Record<string, Reading>}) {
  const hero = useRef<HTMLElement>(null);
  const [paused, setPaused] = useState(false);
  const [kind, setKind] = useState<BackdropKind>('covers');
  const recent = latestReading(books, progress);
  const totalChapters = books.reduce((sum, book) => sum + (book.chapterCount || 0), 0);
  const recentBook = recent ? books.find(book => book.id === recent.id) : undefined;

  useEffect(() => {
    setPaused(readStore<boolean>('still-wall', false));
    const fromUrl = new URLSearchParams(window.location.search).get('bg') as BackdropKind | null;
    const stored = readStore<BackdropKind>('backdrop', 'covers');
    const next = fromUrl && BACKDROPS.some(item => item.key === fromUrl) ? fromUrl : stored;
    if (BACKDROPS.some(item => item.key === next)) setKind(next);
  }, []);

  function choose(next: BackdropKind) {
    setKind(next);
    writeStore('backdrop', next);
    const url = new URL(window.location.href);
    url.searchParams.set('bg', next);
    window.history.replaceState(null, '', url);
  }

  return <section ref={hero} className={`hero hero-${kind}${paused ? ' hero-still' : ''}`} aria-labelledby="hero-title">
    <div className="hero-backdrop">
      {kind === 'covers' && <CoverWall books={books} paused={paused} host={hero}/>}
      {kind === 'embers' && <Embers paused={paused}/>}
      {kind === 'sigil' && <Sigil paused={paused} host={hero}/>}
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
      <button
        className="hero-motion"
        aria-pressed={paused}
        onClick={() => {
          setPaused(!paused);
          writeStore('still-wall', !paused);
        }}
      >{paused ? <Play size={13}/> : <Pause size={13}/>}<span>{paused ? 'Включить движение' : 'Остановить движение'}</span></button>
    </div>

    {/* Временный переключатель для выбора варианта — убрать после решения. */}
    <div className="hero-switch" role="group" aria-label="Вариант фона">
      <span>Вариант фона</span>
      {BACKDROPS.map((item, index) => <button key={item.key} aria-pressed={kind === item.key} title={item.hint} onClick={() => choose(item.key)}>
        <b>{index + 1}</b>{item.label}
      </button>)}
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
/* Команда                                                             */
/* ------------------------------------------------------------------ */

function MemberAvatar({member}: {member: Member}) {
  return <span className={`member-avatar${'frame' in member && member.frame ? ' has-frame' : ''}`}>
    <img src={member.avatar} alt="" width="120" height="120" loading="lazy"/>
    {'frame' in member && member.frame && <img className="member-frame" src={member.frame} alt="" loading="lazy"/>}
  </span>;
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
      {team.members.map((member, index) => <li key={member.id}>
        <a
          className="member"
          href={member.profileUrl}
          target="_blank"
          rel="noreferrer"
          aria-label={`${member.name} — ${member.roles.join(', ')}. Профиль на RanobeLib`}
        >
          <span className="member-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
          <MemberAvatar member={member}/>
          <div className="member-details">
            <h3>{member.name}</h3>
            <span className="member-roles">{member.roles.map(role => <span key={role}>{role}</span>)}</span>
          </div>
          <span className="member-profile">Профиль <ArrowUpRight size={14}/></span>
        </a>
      </li>)}
    </ul>
  </section>;
}

export function AboutTeam() {
  return <div className="team-page">
    <header className="team-page-heading">
      <div>
        <p className="eyebrow">Святые Рабы / команда</p>
        <h1>Святые.<br/><em>Поимённо.</em></h1>
      </div>
      <p className="team-page-intro">Переводят, редактируют, выкладывают главы.<br/><strong>Вот кому говорить спасибо.</strong></p>
      <InkTrace/>
    </header>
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
