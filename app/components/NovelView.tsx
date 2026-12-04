'use client';

import {useEffect, useMemo, useState} from 'react';
import type {CSSProperties} from 'react';
import {ArrowDownUp, ArrowRight, Bookmark, BookOpen, Check, CheckCheck, ChevronDown, Copy, ExternalLink, Search, Star, X} from 'lucide-react';
import Link from './SiteLink';
import atmospheres from '@/data/atmospheres.json';
import type {Book, Novel} from '@/lib/types';
import {displayDate, plural, readStore, toggleShelf} from '@/lib/browser-store';
import {BookCard, Cover, Footer, Header, hasRating, normalizeSearch, useLibraryState} from './Library';
import {Frame, bookAccent, thumb} from './Frame';

const RANGE = 100;

export default function NovelView({book, books}: {book: Novel; books: Book[]}) {
  const {shelf, progress} = useLibraryState();
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState('');
  const [descending, setDescending] = useState(false);
  const [range, setRange] = useState(0);
  const [toast, setToast] = useState('');
  const [read, setRead] = useState<string[]>([]);
  const [bookmark, setBookmark] = useState<{chapterId: string; scroll: number} | null>(null);

  const resume = progress[book.id];
  const resumeIndex = resume ? book.chapters.findIndex(chapter => chapter.id === resume.chapterId) : -1;

  useEffect(() => {
    setRead(readStore<string[]>('completed:' + book.id, []));
    setBookmark(readStore('bookmark:' + book.id, null));
    setQuery('');
    setExpanded(false);
  }, [book.id]);

  // Открываем оглавление на том отрезке, где читатель остановился.
  useEffect(() => {
    if (resumeIndex >= 0) setRange(Math.floor(resumeIndex / RANGE));
  }, [resumeIndex]);

  const ordered = useMemo(() => descending ? [...book.chapters].reverse() : book.chapters, [book.chapters, descending]);
  const ranges = useMemo(() => {
    const result: {from: string; to: string}[] = [];
    for (let i = 0; i < ordered.length; i += RANGE) {
      const slice = ordered.slice(i, i + RANGE);
      result.push({from: slice[0].number, to: slice[slice.length - 1].number});
    }
    return result;
  }, [ordered]);
  const activeRange = Math.min(range, Math.max(0, ranges.length - 1));

  const visibleChapters = useMemo(() => {
    const terms = normalizeSearch(query);
    if (terms) {
      return ordered.filter(chapter => normalizeSearch(`${chapter.number} ${chapter.name}`).includes(terms)).slice(0, 200);
    }
    return ordered.slice(activeRange * RANGE, activeRange * RANGE + RANGE);
  }, [ordered, query, activeRange]);
  const matches = useMemo(() => {
    const terms = normalizeSearch(query);
    return terms ? ordered.filter(chapter => normalizeSearch(`${chapter.number} ${chapter.name}`).includes(terms)).length : 0;
  }, [ordered, query]);

  const first = book.chapters.find(chapter => chapter.readable && !/иллюстрац/i.test(chapter.name)) || book.chapters.find(chapter => chapter.readable);
  const current = resume ? book.chapters.find(chapter => chapter.id === resume.chapterId) : undefined;
  const target = current || first;
  const latest = [...book.chapters].filter(chapter => chapter.readable).sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''))[0];
  const saved = shelf.includes(book.id);
  const bookmarkChapter = bookmark ? book.chapters.find(chapter => chapter.id === bookmark.chapterId) : undefined;
  const related = books.filter(item => item.id !== book.id && item.genres.some(genre => book.genres.includes(genre))).slice(0, 5);
  const longDescription = book.description.length > 420;
  const description = expanded || !longDescription ? book.description : book.description.slice(0, 420).replace(/\s+\S*$/, '') + '…';
  const atmosphere = atmospheres[book.id as keyof typeof atmospheres];
  const readCount = read.filter(id => book.chapters.some(chapter => chapter.id === id)).length;

  function flash(message: string, ms = 2500) {
    setToast(message);
    setTimeout(() => setToast(''), ms);
  }

  async function share() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      flash('Ссылка скопирована');
    } catch {
      flash('Ссылка на новеллу — в адресной строке браузера', 4000);
    }
  }

  return <div className={`app-shell novel-${book.id}`}>
    <Header books={books}/>
    <main className="novel-page" id="content" style={{'--book-accent': atmosphere?.accent} as CSSProperties}>
      <section className="novel-hero">
        <div className="novel-backdrop" aria-hidden="true">
          <img src={thumb(book.cover)} alt=""/>
          <div className="novel-margins">{atmosphere?.themeWords.slice(0, 5).map(word => <span key={word}>{word}</span>)}</div>
        </div>
        <div className="main-container novel-hero-inner">
          <nav className="breadcrumb" aria-label="Навигация">
            <Link href="/catalog">Библиотека</Link><span aria-hidden="true">/</span><span aria-current="page">{book.title}</span>
          </nav>
          <div className="novel-hero-grid">
            <div className="novel-cover">
              <Frame accent={bookAccent(book.id)}><Cover book={book} eager/></Frame>
              <span>ПЕРЕВОД · {book.sourceCredit.toLocaleUpperCase('ru-RU')}</span>
            </div>
            <div className="novel-heading">
              <p className="novel-eyebrow">
                {book.originalTitle && <span>{book.originalTitle}</span>}
                <span className="age-badge">{book.age}</span>
              </p>
              <h1>{book.title}</h1>
              <p className="novel-author">{book.author || 'Автор не указан в источнике'}</p>
            </div>
            <div className="novel-summary">
              <dl className="novel-facts">
                <div><dt>Глав в нашей ветке</dt><dd>{book.chapterCount.toLocaleString('ru-RU')}</dd></div>
                <div><dt>Произведение</dt><dd>{book.status || 'Не указано'}</dd></div>
                <div><dt>Перевод</dt><dd>{book.translationStatus || '—'}</dd></div>
                {hasRating(book) && <div><dt>Рейтинг</dt><dd className="rating"><Star size={15} fill="currentColor"/>{book.rating}</dd></div>}
              </dl>
              <div className="tag-list">{book.genres.slice(0, 8).map(genre => <span key={genre}>{genre}</span>)}</div>
              <div className="novel-description">
                <p>{description || 'Аннотация пока не добавлена.'}</p>
                {longDescription && <button onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
                  {expanded ? 'Свернуть аннотацию' : 'Читать аннотацию целиком'}
                  <ChevronDown size={15} style={{transform: expanded ? 'rotate(180deg)' : 'none'}}/>
                </button>}
              </div>
              <div className="novel-buttons">
                {target && <Link className="button primary" href={`/read/${book.id}/${target.id}`}><BookOpen size={18}/>{current ? `Продолжить · глава ${current.number}` : 'Начать читать'}</Link>}
                <button className={`button secondary${saved ? ' is-on' : ''}`} onClick={() => toggleShelf(book.id)} aria-pressed={saved}>
                  {saved ? <Check size={18}/> : <Bookmark size={18}/>}{saved ? 'На моей полке' : 'На полку'}
                </button>
                <button className="icon-button bordered" aria-label="Скопировать ссылку на новеллу" title="Скопировать ссылку" onClick={share}><Copy size={18}/></button>
              </div>
              <div className="novel-notes">
                {bookmarkChapter && <Link className="text-link" href={`/read/${book.id}/${bookmarkChapter.id}?bookmark=1`}><Bookmark size={14}/>К моей закладке · глава {bookmarkChapter.number}</Link>}
                {readCount > 0 && <span className="novel-progress-note">Прочитано глав: {readCount.toLocaleString('ru-RU')} из {book.chapterCount.toLocaleString('ru-RU')}</span>}
                {first && Number(first.number) > 1 && <p className="branch-note">Наш перевод начинается с главы {first.number}. В оглавлении — только наша ветка.</p>}
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="main-container">
        <section className="chapter-section" aria-labelledby="toc-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Только ветка «{book.sourceCredit}»</p>
              <h2 id="toc-title">Оглавление<span className="count-badge">{book.chapterCount.toLocaleString('ru-RU')}</span></h2>
            </div>
            {latest && <Link className="text-link" href={`/read/${book.id}/${latest.id}`}>Последняя: глава {latest.number} · {displayDate(latest.publishedAt)} <ArrowRight size={15}/></Link>}
          </div>

          {book.chapters.length > 0 ? <>
            <div className="chapter-toolbar">
              <div className="field chapter-search">
                <Search size={18} aria-hidden="true"/>
                <input
                  placeholder="Номер или название главы"
                  aria-label="Найти главу"
                  value={query}
                  inputMode="search"
                  onChange={event => setQuery(event.target.value)}
                />
                {query && <button aria-label="Очистить" onClick={() => setQuery('')}><X size={16}/></button>}
              </div>
              <button className="button secondary small" onClick={() => {
                setDescending(!descending);
                setRange(0);
              }}>
                <ArrowDownUp size={16}/>{descending ? 'Сначала новые' : 'Сначала первые'}
              </button>
            </div>

            {!query && ranges.length > 1 && <div className="chapter-ranges" role="group" aria-label="Диапазон глав">
              {ranges.map((item, index) => <button
                key={index}
                className="chip"
                aria-pressed={index === activeRange}
                onClick={() => setRange(index)}
              >{item.from}–{item.to}</button>)}
            </div>}

            {query && <p className="chapter-search-note">{matches ? `Найдено глав: ${matches.toLocaleString('ru-RU')}${matches > 200 ? ' — показаны первые 200' : ''}` : ''}</p>}

            <ol className="chapter-list">
              {visibleChapters.map(chapter => {
                const isCurrent = resume?.chapterId === chapter.id;
                const isRead = read.includes(chapter.id);
                return <li key={chapter.id}>
                  <Link className={`chapter-row${isCurrent ? ' current' : ''}${isRead ? ' is-read' : ''}`} href={`/read/${book.id}/${chapter.id}`}>
                    <span className="chapter-number">{chapter.number}</span>
                    <span className="chapter-name">
                      {chapter.name || `Глава ${chapter.number}`}
                      {isCurrent && <small>Вы остановились здесь</small>}
                    </span>
                    {isRead && <CheckCheck className="chapter-read" size={16} aria-label="Прочитано"/>}
                    <time dateTime={chapter.publishedAt || undefined}>{displayDate(chapter.publishedAt)}</time>
                  </Link>
                </li>;
              })}
            </ol>
            {!visibleChapters.length && <div className="empty-inline">Такой главы нет. Попробуйте другой номер или название.</div>}
            {!query && ranges.length > 1 && <div className="chapter-pager">
              <button className="button secondary small" disabled={activeRange === 0} onClick={() => setRange(activeRange - 1)}>← Предыдущие {RANGE}</button>
              <span>Главы {ranges[activeRange].from}–{ranges[activeRange].to}</span>
              <button className="button secondary small" disabled={activeRange >= ranges.length - 1} onClick={() => setRange(activeRange + 1)}>Следующие {RANGE} →</button>
            </div>}
          </> : <div className="empty-state content-pending">
            <BookOpen size={32} strokeWidth={1}/>
            <h3>Эта история ещё в пути.</h3>
            <p>{book.contentNote || 'Главы этой ветки пока не перенесены в библиотеку. О произведении можно узнать на странице источника.'}</p>
            <a href={book.sourceUrl} target="_blank" rel="noreferrer" className="button secondary">Открыть на RanobeLib <ExternalLink size={16}/></a>
          </div>}
        </section>

        {related.length > 0 && <section className="section related-section" aria-labelledby="related-title">
          <div className="section-heading">
            <div><p className="eyebrow">Если понравилось</p><h2 id="related-title">Ещё из <em>библиотеки</em></h2></div>
            <Link href="/catalog" className="text-link">Все новеллы <ArrowRight size={15}/></Link>
          </div>
          <div className="book-grid related-grid">{related.map(item => <BookCard key={item.id} book={item} saved={shelf.includes(item.id)} progress={progress[item.id]}/>)}</div>
        </section>}
        <p className="source-footnote">{plural(book.chapterCount)} в ветке перевода. <a className="text-link" href={book.sourceUrl} target="_blank" rel="noreferrer">Страница на RanobeLib <ExternalLink size={13}/></a></p>
      </div>
    </main>
    <Footer books={books}/>
    {toast && <div className="toast" role="status"><Check size={16}/>{toast}</div>}
  </div>;
}
