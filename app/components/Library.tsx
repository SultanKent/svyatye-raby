'use client';

import {useEffect, useMemo, useRef, useState} from 'react';
import type {ReactNode} from 'react';
import {ArrowRight, ArrowUpRight, Bookmark, BookOpen, Check, Menu, Moon, Search, Star, Sun, X} from 'lucide-react';
import Link from './SiteLink';
import {LibraryHero, CoverStrip, PageHero, TeamSection, AboutTeam, CommunityPanel, Afterword} from './Identity';
import ArchiveCatalog from './ArchiveCatalog';
import type {Book, Reading} from '@/lib/types';
import {TEAM_URL, TELEGRAM_URL} from '@/lib/types';
import {displayDate, getProgress, getShelf, plural, readStore, toggleShelf, writeStore} from '@/lib/browser-store';
import {Corners, Frame, bookAccent, thumb} from './Frame';

type View = 'home' | 'catalog' | 'updates' | 'shelf' | 'about';

/* ------------------------------------------------------------------ */
/* Общие мелочи                                                        */
/* ------------------------------------------------------------------ */

/** Знак команды: круг, крест и косые лучи. */
export function Emblem({className = ''}: {className?: string}) {
  return <svg className={className} viewBox="0 0 56 56" fill="none" aria-hidden="true">
    <circle cx="28" cy="26" r="17"/>
    <path d="M28 2v51M5 26h46M12 10l32 32M44 10L12 42"/>
    <circle className="brand-core" cx="28" cy="26" r="4.5"/>
    <path d="M19 49h18"/>
  </svg>;
}

export function normalizeSearch(value: string) {
  return value.toLocaleLowerCase('ru-RU').replaceAll('ё', 'е').trim();
}

export function hasRating(book: Book) {
  return Boolean(book.rating && Number(book.rating) > 0);
}

/** Полка и прогресс из localStorage, синхронизированы между вкладками. */
export function useLibraryState() {
  const [shelf, setShelf] = useState<string[]>([]);
  const [progress, setProgress] = useState<Record<string, Reading>>({});
  useEffect(() => {
    const sync = () => {
      setShelf(getShelf());
      setProgress(getProgress());
    };
    sync();
    window.addEventListener('sr:change', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('sr:change', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  return {shelf, progress};
}

/** Нативный <dialog>: фокус, Esc и блокировка прокрутки страницы. */
export function Modal({children, onClose, className = '', label}: {children: ReactNode; onClose: () => void; className?: string; label: string}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement as HTMLElement | null;
    dialog?.showModal();
    const prior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      dialog?.close();
      document.body.style.overflow = prior;
      previous?.focus?.();
    };
  }, []);
  return <dialog
    ref={ref}
    className={`modal ${className}`}
    aria-label={label}
    onCancel={event => {
      event.preventDefault();
      onClose();
    }}
    onClick={event => {
      if (event.target === ref.current) onClose();
    }}
  >
    <div className="modal-inner">{children}</div>
  </dialog>;
}

export function Cover({book, className = '', eager = false, small = false}: {book: Book; className?: string; eager?: boolean; small?: boolean}) {
  return <img
    className={`${className} cover-${book.id}`.trim()}
    src={small ? thumb(book.cover) : book.cover}
    alt={`Обложка «${book.title}»`}
    loading={eager ? 'eager' : 'lazy'}
    decoding="async"
  />;
}

export function mainGenre(book: Book) {
  if (book.genres.includes('Ужасы')) return 'Ужасы';
  if (book.genres.includes('Мистика')) return 'Мистика';
  if (book.genres.includes('Фэнтези')) return 'Фэнтези';
  return book.genres[0] || 'Новелла';
}

/* ------------------------------------------------------------------ */
/* Шапка                                                               */
/* ------------------------------------------------------------------ */

const NAV = [
  {href: '/catalog', label: 'Библиотека', key: 'catalog'},
  {href: '/updates', label: 'Обновления', key: 'updates'},
  {href: '/about', label: 'Команда', key: 'about'},
];

function SearchDialog({books, onClose}: {books: Book[]; onClose: () => void}) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const results = useMemo(() => {
    const terms = normalizeSearch(query).split(/\s+/).filter(Boolean);
    return books.filter(book => {
      const text = normalizeSearch(`${book.title} ${book.author} ${book.originalTitle}`);
      return terms.every(term => text.includes(term));
    });
  }, [books, query]);
  useEffect(() => setActive(0), [query]);

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!results.length) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive(index => (index + 1) % results.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive(index => (index - 1 + results.length) % results.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      window.location.assign(`/novel/${results[active].id}`);
    }
  }

  return <Modal label="Поиск новелл" onClose={onClose} className="search-modal">
    <div className="search-field">
      <Search size={20} aria-hidden="true"/>
      <input
        autoFocus
        placeholder="Название, автор или оригинал…"
        aria-label="Поиск по названию и автору"
        value={query}
        onChange={event => setQuery(event.target.value)}
        onKeyDown={onKeyDown}
      />
      <button className="icon-button" onClick={onClose} aria-label="Закрыть поиск"><X size={20}/></button>
    </div>
    <div className="search-results">
      <p className="eyebrow plain">{query ? `Найдено: ${results.length}` : 'Все новеллы'}</p>
      {results.map((book, index) => <Link
        key={book.id}
        href={`/novel/${book.id}`}
        className={index === active ? 'is-active' : undefined}
        onMouseEnter={() => setActive(index)}
      >
        <img className={book.id === 'sin' ? 'cover-sin' : undefined} src={thumb(book.cover)} alt="" loading="lazy"/>
        <span><strong>{book.title}</strong><small>{book.author || book.originalTitle} · {plural(book.chapterCount)}</small></span>
        <ArrowRight size={18}/>
      </Link>)}
      {!results.length && <div className="empty-inline">Ничего не нашлось. Попробуйте другое название.</div>}
    </div>
    <div className="search-footer">
      <span><kbd>↑</kbd><kbd>↓</kbd> выбрать · <kbd>Enter</kbd> открыть</span>
      <span><kbd>Esc</kbd> закрыть</span>
    </div>
  </Modal>;
}

export function Header({books, active}: {books: Book[]; active?: string}) {
  const [search, setSearch] = useState(false);
  const [menu, setMenu] = useState(false);
  const [light, setLight] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const {shelf} = useLibraryState();
  const current = active === 'home' ? 'catalog' : active;

  useEffect(() => {
    const theme = readStore<string>('theme', 'dark');
    setLight(theme === 'light');
    document.documentElement.dataset.theme = theme;
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearch(open => !open);
      }
      if (event.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes((event.target as HTMLElement)?.tagName)) {
        event.preventDefault();
        setSearch(true);
      }
    };
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, {passive: true});
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  useEffect(() => {
    if (!menu) return;
    const prior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setMenu(false);
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prior;
      window.removeEventListener('keydown', onKey);
    };
  }, [menu]);

  function toggleTheme() {
    const next = !light;
    setLight(next);
    document.documentElement.dataset.theme = next ? 'light' : 'dark';
    writeStore('theme', next ? 'light' : 'dark');
  }

  return <>
    <a className="skip-link" href="#content">К содержимому</a>
    <header className={`site-header${scrolled || menu ? ' is-scrolled' : ''}`}>
      <div className="header-inner">
        <Link href="/" className="brand" aria-label="Святые Рабы — главная">
          <Emblem/>
          <span className="brand-name">Святые Рабы<small>КОМАНДА ПЕРЕВОДЧИКОВ</small></span>
        </Link>
        <nav className="main-nav" aria-label="Главная навигация">
          {NAV.map(item => <Link key={item.key} href={item.href} className={current === item.key ? 'active' : undefined} aria-current={current === item.key ? 'page' : undefined}>{item.label}</Link>)}
        </nav>
        <div className="header-actions">
          <button className="search-trigger" onClick={() => setSearch(true)} aria-label="Поиск по библиотеке">
            <Search size={18}/><span>Найти новеллу</span><kbd>Ctrl K</kbd>
          </button>
          <button className="icon-button theme-toggle" onClick={toggleTheme} aria-label={light ? 'Тёмная тема' : 'Светлая тема'} title={light ? 'Тёмная тема' : 'Светлая тема'}>
            {light ? <Moon size={19}/> : <Sun size={19}/>}
          </button>
          <Link href="/shelf" className={`shelf-link${active === 'shelf' ? ' active' : ''}`} aria-label={`Моя полка${shelf.length ? `, ${shelf.length}` : ''}`}>
            <Bookmark size={18}/><span>Моя полка</span>{shelf.length > 0 && <b>{shelf.length}</b>}
          </Link>
          <button className="icon-button mobile-menu" aria-label={menu ? 'Закрыть меню' : 'Открыть меню'} aria-expanded={menu} aria-controls="mobile-sheet" onClick={() => setMenu(!menu)}>
            {menu ? <X size={22}/> : <Menu size={22}/>}
          </button>
        </div>
      </div>
    </header>
    {menu && <div className="mobile-sheet" id="mobile-sheet">
      <nav aria-label="Меню">
        <Link href="/" className={active === 'home' ? 'active' : undefined}>Главная<span>01</span></Link>
        {NAV.map((item, index) => <Link key={item.key} href={item.href} className={active === item.key ? 'active' : undefined}>{item.label}<span>{String(index + 2).padStart(2, '0')}</span></Link>)}
        <Link href="/shelf" className={active === 'shelf' ? 'active' : undefined}>Моя полка<span>{shelf.length ? `${shelf.length} сохр.` : '05'}</span></Link>
      </nav>
      <div className="mobile-sheet-foot">
        <p>Читаем сами. Переводим для вас.</p>
        <a className="button primary" href={TELEGRAM_URL} target="_blank" rel="noreferrer">Telegram</a>
        <button className="button secondary" onClick={toggleTheme}>{light ? <Moon size={17}/> : <Sun size={17}/>}{light ? 'Тёмная тема' : 'Светлая тема'}</button>
      </div>
    </div>}
    {search && <SearchDialog books={books} onClose={() => setSearch(false)}/>}
  </>;
}

/* ------------------------------------------------------------------ */
/* Подвал                                                              */
/* ------------------------------------------------------------------ */

export function Footer() {
  return <footer className="site-footer">
    <div className="footer-inner">
      <div className="footer-top">
        <div>
          <Link href="/" className="brand"><Emblem/><span className="brand-name">Святые Рабы<small>КОМАНДА ПЕРЕВОДЧИКОВ</small></span></Link>
          <p className="footer-motto">Читаем сами. Переводим для вас.</p>
        </div>
        <div>
          <h3>Библиотека</h3>
          <ul>
            <li><Link href="/catalog">Все переводы</Link></li>
            <li><Link href="/updates">Свежие главы</Link></li>
            <li><Link href="/shelf">Моя полка</Link></li>
          </ul>
        </div>
        <div>
          <h3>Команда</h3>
          <ul>
            <li><Link href="/about">Участники</Link></li>
            <li><a href={TEAM_URL} target="_blank" rel="noreferrer">RanobeLib</a></li>
          </ul>
        </div>
        <div>
          <h3>Связь</h3>
          <ul>
            <li><a href={TELEGRAM_URL} target="_blank" rel="noreferrer">Telegram · @passivkii</a></li>
          </ul>
        </div>
      </div>
      <span className="footer-wordmark" aria-hidden="true">Святые рабы<b>.</b></span>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Святые Рабы</span>
        <span>Авторы произведений указаны на страницах новелл.</span>
        <span>18+</span>
      </div>
    </div>
  </footer>;
}

/* ------------------------------------------------------------------ */
/* Карточки                                                            */
/* ------------------------------------------------------------------ */

export function BookCard({book, saved, progress}: {book: Book; saved: boolean; progress?: Reading; list?: boolean}) {
  const accent = bookAccent(book.id);
  return <article className="book-card" style={{'--m-accent': accent} as React.CSSProperties}>
    <div className="bc-inner">
      <Corners/>
      <div className="book-cover-wrap">
        <Link href={`/novel/${book.id}`} tabIndex={-1} aria-hidden="true">
          <Cover book={book}/>
          <span className="cover-shade"/>
        </Link>
        {hasRating(book) && <span className="book-badge"><Star size={12} fill="currentColor"/>{book.rating}</span>}
        <button
          className={`save-book${saved ? ' is-saved' : ''}`}
          aria-label={saved ? `Убрать «${book.title}» с полки` : `Сохранить «${book.title}» на полку`}
          aria-pressed={saved}
          title={saved ? 'Убрать с полки' : 'На полку'}
          onClick={() => toggleShelf(book.id)}
        >{saved ? <Check size={17}/> : <Bookmark size={17}/>}</button>
        {progress && <div className="card-progress"><span style={{width: `${Math.min(100, progress.percent)}%`}}/></div>}
      </div>
      <div className="book-info">
        <div className="book-genre">{mainGenre(book)} · {book.translationStatus === 'Завершён' ? 'завершён' : 'выходит'}</div>
        <Link href={`/novel/${book.id}`} className="book-title">{book.title}</Link>
        <span className="mc-divider" aria-hidden="true"><i/><b/><i/></span>
        <p className="book-author">{book.author || book.originalTitle}</p>
        <div className="book-bottom">
          <span>{book.chapterCount ? plural(book.chapterCount) : 'Скоро'}</span>
          {progress && <Link href={`/read/${book.id}/${progress.chapterId}`}>Глава {progress.number}</Link>}
        </div>
      </div>
    </div>
  </article>;
}

function Updates({books, compact = false}: {books: Book[]; compact?: boolean}) {
  const sorted = books
    .filter(book => book.latestChapter)
    .sort((a, b) => (b.latestAt || '').localeCompare(a.latestAt || ''));
  return <ol className={`updates-list${compact ? ' compact' : ''}`}>
    {sorted.slice(0, compact ? 6 : 14).map((book, index) => <li key={book.id}>
      <Link href={`/read/${book.id}/${book.latestChapter!.id}`} className="update-row">
        <span className="update-index">{String(index + 1).padStart(2, '0')}</span>
        <Cover book={book} small/>
        <span className="update-book">
          <strong>{book.title}</strong>
          <span>Глава {book.latestChapter!.number}{book.latestChapter!.name ? ` · ${book.latestChapter!.name}` : ''}</span>
        </span>
        <time dateTime={book.latestAt}>{displayDate(book.latestAt)}</time>
        <ArrowUpRight className="update-arrow" size={20}/>
      </Link>
    </li>)}
  </ol>;
}

function relativeDate(value?: string | null) {
  if (!value) return '';
  const date = new Date(value);
  const today = new Date();
  const days = Math.floor((new Date(today.toDateString()).getTime() - new Date(date.toDateString()).getTime()) / 86400000);
  if (days <= 0) return 'сегодня';
  if (days === 1) return 'вчера';
  if (days < 7) return `${plural(days, ['день', 'дня', 'дней'])} назад`;
  if (days < 31) return `${plural(Math.floor(days / 7), ['неделю', 'недели', 'недель'])} назад`.replace(/^1 /, '');
  return displayDate(value);
}

function UpdatesPage({books, progress}: {books: Book[]; progress: Record<string, Reading>}) {
  const sorted = books
    .filter(book => book.latestChapter)
    .sort((a, b) => (b.latestAt || '').localeCompare(a.latestAt || ''));
  const [first, ...rest] = sorted;
  const weekAgo = Date.now() - 7 * 86400000;
  const thisWeek = sorted.filter(book => book.latestAt && new Date(book.latestAt).getTime() > weekAgo).length;

  return <>
    <PageHero eyebrow="Продолжение следует" title={<>Свежие <em>главы</em></>} backdrop="covers" books={sorted}>
      <p className="page-hero-text">Последняя опубликованная глава каждой нашей ветки — от самой новой к старой.</p>
      <dl className="page-hero-facts">
        <div><dt>последнее обновление</dt><dd>{first ? relativeDate(first.latestAt) : '—'}</dd></div>
        <div><dt>обновлено за неделю</dt><dd>{plural(thisWeek, ['новелла', 'новеллы', 'новелл'])}</dd></div>
      </dl>
    </PageHero>

    <div className="page-body">
      {first && <article className="update-feature">
        <div className="update-feature-bg" aria-hidden="true"><img src={thumb(first.cover)} alt=""/></div>
        <Link href={`/novel/${first.id}`} className="update-feature-cover" tabIndex={-1} aria-hidden="true"><Frame accent={bookAccent(first.id)}><Cover book={first} eager/></Frame></Link>
        <div className="update-feature-copy">
          <p className="eyebrow">Самое свежее · {relativeDate(first.latestAt)}</p>
          <h2><Link href={`/novel/${first.id}`}>{first.title}</Link></h2>
          <p className="update-feature-chapter">
            <span>Глава {first.latestChapter!.number}</span>
            {first.latestChapter!.name && <em>{first.latestChapter!.name}</em>}
          </p>
          <p className="update-feature-meta">{first.author || first.originalTitle} · {plural(first.chapterCount)} в ветке · {displayDate(first.latestAt)}</p>
          <div className="update-feature-actions">
            <Link className="button primary" href={`/read/${first.id}/${first.latestChapter!.id}`}><BookOpen size={18}/>Читать главу {first.latestChapter!.number}</Link>
            {progress[first.id]
              ? <Link className="button secondary" href={`/read/${first.id}/${progress[first.id].chapterId}`}>Моё место · глава {progress[first.id].number}</Link>
              : <Link className="button secondary" href={`/novel/${first.id}`}>Оглавление</Link>}
          </div>
        </div>
      </article>}

      <ol className="update-cards">
        {rest.map((book, index) => <li key={book.id}>
          <Link href={`/read/${book.id}/${book.latestChapter!.id}`} className="update-card">
            <span className="update-card-bg" aria-hidden="true"><img src={thumb(book.cover)} alt="" loading="lazy"/></span>
            <span className="update-card-index">{String(index + 2).padStart(2, '0')}</span>
            <Cover book={book} small/>
            <span className="update-card-copy">
              <time dateTime={book.latestAt}>{relativeDate(book.latestAt)}</time>
              <strong>{book.title}</strong>
              <span>Глава {book.latestChapter!.number}{book.latestChapter!.name ? ` · ${book.latestChapter!.name}` : ''}</span>
              {progress[book.id] && <small>Вы на главе {progress[book.id].number}</small>}
            </span>
            <ArrowUpRight className="update-arrow" size={20}/>
          </Link>
        </li>)}
      </ol>
      <p className="source-footnote">Даты публикации и состав веток — из каталога RanobeLib. Новые главы появляются после обновления каталога.</p>
    </div>
  </>;
}

function ContinueReading({books, progress}: {books: Book[]; progress: Record<string, Reading>}) {
  const recent = Object.values(progress)
    .filter(item => books.some(book => book.id === item.id))
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 3);
  if (!recent.length) return null;
  return <section className="continue-section" aria-labelledby="continue-title">
    <div className="section-heading compact-heading">
      <div><p className="eyebrow">Закладка на месте</p><h2 id="continue-title">Продолжить <em>чтение</em></h2></div>
    </div>
    <div className="continue-grid">
      {recent.map(reading => {
        const book = books.find(item => item.id === reading.id)!;
        const percent = Math.round(Math.min(100, Math.max(0, reading.percent)));
        return <Link href={`/read/${book.id}/${reading.chapterId}`} className="continue-card" key={reading.id}>
          <Cover book={book} small/>
          <span className="continue-copy">
            <small>Глава {reading.number}{reading.name ? ` · ${reading.name}` : ''}</small>
            <strong>{book.title}</strong>
            <span className="reading-track"><i style={{width: `${percent}%`}}/></span>
            <span className="continue-meta"><span>{percent}% главы</span><span>Продолжить <ArrowRight size={14}/></span></span>
          </span>
        </Link>;
      })}
    </div>
  </section>;
}

/* ------------------------------------------------------------------ */
/* Страницы библиотеки                                                 */
/* ------------------------------------------------------------------ */

export default function Library({view, books}: {view: View; books: Book[]}) {
  const {shelf, progress} = useLibraryState();
  const saved = books.filter(book => shelf.includes(book.id));

  return <div className={`app-shell view-${view}`}>
    <Header books={books} active={view}/>
    <main className="main-container" id="content">
      {view === 'home' && <>
        <LibraryHero books={books} progress={progress}/>
        <CoverStrip books={books}/>
        <ContinueReading books={books} progress={progress}/>
        <ArchiveCatalog books={books} shelf={shelf} progress={progress}/>
        <section className="section recent-section" aria-labelledby="recent-title">
          <div className="section-heading">
            <div><p className="eyebrow">Продолжение следует</p><h2 id="recent-title">Свежие <em>главы</em></h2></div>
            <Link href="/updates" className="text-link">Все обновления <ArrowRight size={15}/></Link>
          </div>
          <Updates books={books} compact/>
        </section>
        <TeamSection/>
        <CommunityPanel/>
        <Afterword books={books} progress={progress}/>
      </>}

      {view === 'catalog' && <ArchiveCatalog books={books} shelf={shelf} progress={progress} standalone/>}

      {view === 'shelf' && <>
        <PageHero eyebrow="Ваша библиотека" title={<>Моя <em>полка</em></>} backdrop="covers" books={saved.length >= 3 ? saved : books}>
          <p className="page-hero-text">Сохранённые новеллы и место, на котором вы остановились. Полка и прогресс хранятся на этом устройстве.</p>
        </PageHero>
        <div className="page-body">
          <ContinueReading books={books} progress={progress}/>
          <section className="shelf-section" aria-labelledby="shelf-title">
            <div className="section-heading compact-heading">
              <div><h2 id="shelf-title">Сохранённое<span className="count-badge">{saved.length}</span></h2></div>
              {saved.length > 0 && <Link href="/catalog" className="text-link">Добавить ещё <ArrowRight size={15}/></Link>}
            </div>
            {saved.length > 0
              ? <div className="book-grid">{saved.map(book => <BookCard key={book.id} book={book} saved progress={progress[book.id]}/>)}</div>
              : <div className="empty-state">
                <Bookmark size={40} strokeWidth={1}/>
                <h3>У хороших историй будет своё место</h3>
                <p>Нажмите на закладку у любой новеллы — она появится здесь. А место чтения сохранится само.</p>
                <Link className="button primary" href="/catalog"><BookOpen size={18}/>Выбрать новеллу</Link>
              </div>}
          </section>
        </div>
      </>}

      {view === 'updates' && <UpdatesPage books={books} progress={progress}/>}

      {view === 'about' && <AboutTeam/>}
    </main>
    <Footer/>
  </div>;
}
