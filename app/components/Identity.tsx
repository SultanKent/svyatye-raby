'use client';

import {useEffect, useMemo, useRef, useState} from 'react';
import type {CSSProperties} from 'react';
import {ArrowRight, ArrowUpRight, BookOpen, MessageCircle, Pause, Play, Shuffle} from 'lucide-react';
import Link from './SiteLink';
import type {Book, Reading} from '@/lib/types';
import {TEAM_URL, TELEGRAM_URL} from '@/lib/types';
import {plural, readStore, writeStore} from '@/lib/browser-store';
import team from '@/data/team.json';
import atmospheres from '@/data/atmospheres.json';

type Member = typeof team.members[number];
type WallStyle = CSSProperties & {'--turn'?: string; '--fragment-size'?: string};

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
/* Стена надписей                                                      */
/* ------------------------------------------------------------------ */

const inscriptions = [
  'БЕССМЕРТИЕ НЕ ИСПРАВИТ ТОГО, КЕМ ТЫ СТАЛ',
  'В ЭТОМ МИРЕ ДАЖЕ НЕБО МОЖЕТ ЛГАТЬ',
  'НЕКОТОРЫЕ МЫСЛИ ЛУЧШЕ НЕ ДОЧИТЫВАТЬ',
  'ТЫ ВЕДЬ ОСТАНЕШЬСЯ ЕЩЁ НА ГЛАВУ',
  'Имена стёрты. Обещания действуют.',
  'На полях — чужая версия событий.',
  'Эту клятву некому отменить.',
  'Рукопись пережила своих пророков.',
];

/** 216 фрагментов по краям; генератор детерминирован, чтобы SSR и клиент совпадали. */
function makeFragments(books: Book[]) {
  const words = Object.values(atmospheres).flatMap(item => item.themeWords);
  const source = [...books.map(book => book.title), ...words, ...inscriptions];
  let state = 68189;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  return Array.from({length: 216}, (_, i) => {
    const edge = i % 4;
    const layer = i % 3;
    const r = random();
    const x = edge === 0 ? -10 + random() * 108 : edge === 1 ? 74 + random() * 32 : edge === 2 ? -12 + random() * 110 : -14 + random() * 38;
    const y = edge === 0 ? -6 + random() * 32 : edge === 2 ? 74 + random() * 32 : 12 + random() * 72;
    const size = layer === 0 ? 11 + random() * 10 : layer === 1 ? 17 + random() * 21 : 28 + random() * 38;
    const angle = i % 19 === 0 ? 90 : i % 13 === 0 ? -90 : -20 + random() * 40;
    const opacity = layer === 0 ? .14 + r * .12 : layer === 1 ? .14 + r * .16 : .1 + r * .14;
    return {
      text: source[Math.floor(random() * source.length)],
      layer,
      script: i % 9 === 0,
      red: i % 13 === 0,
      style: {
        left: `${x.toFixed(2)}%`,
        top: `${y.toFixed(2)}%`,
        '--turn': `${angle.toFixed(2)}deg`,
        '--fragment-size': `${size.toFixed(1)}px`,
        opacity: opacity.toFixed(2),
      } as WallStyle,
    };
  });
}

export function LibraryHero({books, progress = {}}: {books: Book[]; progress?: Record<string, Reading>}) {
  const wall = useRef<HTMLElement>(null);
  const [paused, setPaused] = useState(false);
  const fragments = useMemo(() => makeFragments(books), [books]);
  const recent = latestReading(books, progress);
  const totalChapters = books.reduce((sum, book) => sum + (book.chapterCount || 0), 0);
  const recentBook = recent ? books.find(book => book.id === recent.id) : undefined;

  useEffect(() => setPaused(readStore<boolean>('still-wall', false)), []);

  // Мягкое смещение слоёв за курсором; отключается при reduced-motion, на тач-экранах и по кнопке.
  useEffect(() => {
    const element = wall.current;
    if (!element) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const reset = () => {
      element.style.setProperty('--drift-x', '0px');
      element.style.setProperty('--drift-y', '0px');
    };
    if (paused || preference.matches || !window.matchMedia('(pointer:fine)').matches) {
      reset();
      return;
    }
    let frame = 0, x = 0, y = 0, tx = 0, ty = 0;
    const tick = () => {
      x += (tx - x) * .06;
      y += (ty - y) * .06;
      element.style.setProperty('--drift-x', `${x.toFixed(2)}px`);
      element.style.setProperty('--drift-y', `${y.toFixed(2)}px`);
      frame = Math.abs(tx - x) + Math.abs(ty - y) > .05 ? requestAnimationFrame(tick) : 0;
    };
    const move = (event: PointerEvent) => {
      const rect = element.getBoundingClientRect();
      tx = (event.clientX - rect.left - rect.width / 2) * .02;
      ty = (event.clientY - rect.top - rect.height / 2) * .026;
      if (!frame) frame = requestAnimationFrame(tick);
    };
    const leave = () => {
      tx = 0;
      ty = 0;
      if (!frame) frame = requestAnimationFrame(tick);
    };
    const stop = () => {
      if (preference.matches) {
        cancelAnimationFrame(frame);
        reset();
      }
    };
    element.addEventListener('pointermove', move);
    element.addEventListener('pointerleave', leave);
    preference.addEventListener('change', stop);
    return () => {
      cancelAnimationFrame(frame);
      element.removeEventListener('pointermove', move);
      element.removeEventListener('pointerleave', leave);
      preference.removeEventListener('change', stop);
    };
  }, [paused]);

  return <section ref={wall} className={`word-wall${paused ? ' wall-is-still' : ''}`} aria-labelledby="wall-title">
    <div className="wall-decoration" aria-hidden="true">
      {[0, 1, 2].map(layer => <div className={`wall-layer wall-layer-${layer}`} key={layer}>
        {fragments.filter(fragment => fragment.layer === layer).map((fragment, index) => <span
          key={index}
          className={`wall-fragment${fragment.script ? ' wall-script' : ''}${fragment.red ? ' wall-red' : ''}`}
          style={fragment.style}
        >{fragment.text}</span>)}
      </div>)}
      <span className="wall-note wall-note-one">даже небо<br/><em>может лгать.</em></span>
      <span className="wall-note wall-note-two">БЕССМЕРТИЕ<br/>НЕ ИСПРАВИТ<br/><b>ТОГО, КЕМ ТЫ СТАЛ.</b></span>
      <span className="wall-note wall-note-three">ЕЩЁ<br/>ОДНА<br/><i>ГЛАВА.</i></span>
      <span className="wall-note wall-note-four">на полях —<br/>чужая версия событий</span>
      <span className="wall-vertical">НЕКОТОРЫЕ МЫСЛИ ЛУЧШЕ НЕ ДОЧИТЫВАТЬ</span>
      <InkTrace className="wall-ink-one"/>
      <InkTrace className="wall-ink-two"/>
      <div className="wall-vignette"/>
    </div>

    <div className="wall-center">
      <p className="wall-kicker"><span>Независимая команда переводчиков</span></p>
      <h1 id="wall-title" className="wall-title">
        <span>Святые</span>
        <span>Рабы<b className="wall-title-period">.</b></span>
      </h1>
      <p className="wall-hand">у каждого своя одержимость</p>
      <p className="wall-description">Наша — переводить. {books.length} историй, которые не отпускают.</p>
      <div className="wall-actions">
        {recent && recentBook
          ? <>
            <Link className="button primary" href={`/read/${recent.id}/${recent.chapterId}`}><BookOpen size={18}/>Продолжить · глава {recent.number}</Link>
            <Link href="#library" className="wall-secondary">{recentBook.title} <ArrowRight size={15}/></Link>
          </>
          : <>
            <Link className="button primary" href="#library"><BookOpen size={18}/>К переводам</Link>
            <Link href="/about" className="wall-secondary">Кто за этим стоит <ArrowRight size={15}/></Link>
          </>}
      </div>
    </div>

    <div className="wall-bottomline">
      <dl className="wall-stats">
        <div><dt>новелл</dt><dd>{String(books.length).padStart(2, '0')}</dd></div>
        <div><dt>глав в наших ветках</dt><dd>{totalChapters.toLocaleString('ru-RU')}</dd></div>
        <div><dt>участников</dt><dd>{String(team.members.length).padStart(2, '0')}</dd></div>
      </dl>
      <button
        className="wall-motion"
        aria-pressed={paused}
        onClick={() => {
          setPaused(!paused);
          writeStore('still-wall', !paused);
        }}
      >{paused ? <Play size={13}/> : <Pause size={13}/>}<span>{paused ? 'Включить движение' : 'Остановить движение'}</span></button>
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
