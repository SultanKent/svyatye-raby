'use client';

import {useEffect, useId, useMemo, useRef, useState} from 'react';
import type {CSSProperties, KeyboardEvent} from 'react';
import {ArrowRight, Bookmark, BookOpen, Check, ChevronDown, LayoutGrid, Rows3, Search, Star, X} from 'lucide-react';
import Link from './SiteLink';
import {BookCard, hasRating, normalizeSearch} from './Library';
import type {Book, Reading} from '@/lib/types';
import {plural, readStore, toggleShelf, writeStore} from '@/lib/browser-store';
import {Frame, bookAccent, thumb} from './Frame';
import atmosphereData from '@/data/atmospheres.json';

type Props = {
  books: Book[];
  shelf: string[];
  progress: Record<string, Reading>;
  standalone?: boolean;
};

type Atmosphere = {accent: string; themeWords: string[]; shortDescription: string; tone?: string};
type SortOrder = 'default' | 'title' | 'updated' | 'chapters' | 'rating';
type Layout = 'index' | 'covers';

const atmospheres: Record<string, Atmosphere> = atmosphereData;
const genres = ['Все', 'Фэнтези', 'Ужасы', 'Мистика', 'Приключения', 'Психология', 'Детектив'];

function accentStyle(id: string): CSSProperties {
  return {'--book-accent': atmospheres[id]?.accent || '#A86770'} as CSSProperties;
}

function excerpt(book: Book) {
  const description = atmospheres[book.id]?.shortDescription;
  if (description) return description;
  const text = book.description.replace(/\s+/g, ' ').trim();
  return text.length > 280 ? `${text.slice(0, 280).replace(/\s+\S*$/, '')}…` : text;
}

function readingTarget(book: Book, saved?: Reading) {
  if (saved?.chapterId && saved.id === book.id) {
    return {href: `/read/${book.id}/${encodeURIComponent(saved.chapterId)}`, label: `Продолжить · глава ${saved.number}`};
  }
  if (book.firstChapter?.readable) {
    return {href: `/read/${book.id}/${book.firstChapter.id}`, label: 'Начать читать'};
  }
  return null;
}

export default function ArchiveCatalog({books, shelf, progress, standalone = false}: Props) {
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState('Все');
  const [sort, setSort] = useState<SortOrder>('default');
  const [layout, setLayout] = useState<Layout>('covers');
  const [selectedId, setSelectedId] = useState(books[0]?.id || '');
  const instance = useId();
  const titleId = `${instance}-title`;
  const panelId = `${instance}-panel`;
  const searchId = `${instance}-search`;
  const sortId = `${instance}-sort`;
  const searchInput = useRef<HTMLInputElement>(null);
  const tabRefs = useRef(new Map<string, HTMLButtonElement>());

  useEffect(() => setLayout(readStore<Layout>('catalog-layout', 'covers')), []);
  function changeLayout(next: Layout) {
    setLayout(next);
    writeStore('catalog-layout', next);
  }

  const filtered = useMemo(() => {
    const terms = normalizeSearch(query).split(/\s+/).filter(Boolean);
    const result = books.filter(book => {
      if (genre !== 'Все' && !book.genres.includes(genre)) return false;
      const searchable = normalizeSearch(`${book.title} ${book.author} ${book.originalTitle}`);
      return terms.every(term => searchable.includes(term));
    });
    if (sort === 'title') result.sort((a, b) => a.title.localeCompare(b.title, 'ru'));
    if (sort === 'updated') result.sort((a, b) => (b.latestAt || '').localeCompare(a.latestAt || ''));
    if (sort === 'chapters') result.sort((a, b) => b.chapterCount - a.chapterCount);
    if (sort === 'rating') result.sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0));
    return result;
  }, [books, query, genre, sort]);

  // Резервный выбор вычисляется при рендере, чтобы панель и roving-tabindex не расходились.
  const selected = filtered.find(book => book.id === selectedId) || filtered[0];
  const activeId = selected?.id || '';
  useEffect(() => {
    if (selectedId !== activeId) setSelectedId(activeId);
  }, [activeId, selectedId]);

  function onTabKey(event: KeyboardEvent<HTMLButtonElement>, id: string) {
    if (!filtered.length || event.altKey || event.ctrlKey || event.metaKey) return;
    const current = filtered.findIndex(book => book.id === id);
    let next = current;
    if (event.key === 'ArrowDown') next = (current + 1) % filtered.length;
    else if (event.key === 'ArrowUp') next = (current - 1 + filtered.length) % filtered.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = filtered.length - 1;
    else return;
    event.preventDefault();
    const target = filtered[next];
    setSelectedId(target.id);
    tabRefs.current.get(target.id)?.focus();
  }

  function resetFilters() {
    setQuery('');
    setGenre('Все');
    searchInput.current?.focus();
  }

  const Heading = standalone ? 'h1' : 'h2';
  const selectedProgress = selected ? progress[selected.id] : undefined;
  const target = selected ? readingTarget(selected, selectedProgress) : null;
  const saved = selected ? shelf.includes(selected.id) : false;
  const atmosphere = selected ? atmospheres[selected.id] : undefined;
  const selectedNumber = String(filtered.findIndex(book => book.id === activeId) + 1).padStart(2, '0');
  const percent = Number.isFinite(selectedProgress?.percent) ? Math.min(100, Math.max(0, selectedProgress!.percent)) : 0;
  const countLabel = filtered.length === books.length
    ? plural(books.length, ['новелла', 'новеллы', 'новелл'])
    : `Найдено: ${filtered.length} из ${books.length}`;

  return <section
    id="library"
    className={`archive-section${standalone ? ' archive-standalone' : ' section'}`}
    aria-labelledby={titleId}
    style={accentStyle(activeId)}
  >
    <div className="archive-heading">
      <div>
        <p className="eyebrow">Переводы команды</p>
        <Heading id={titleId}>Наши <em>переводы</em><span className="count-badge" aria-label={plural(books.length, ['новелла', 'новеллы', 'новелл'])}>{books.length}</span></Heading>
      </div>
      <p>Только наши ветки перевода, без чужих версий. Выберите историю — и сразу к первой главе.</p>
    </div>

    <div className="archive-toolbar">
      <div className="chips archive-genres" role="group" aria-label="Фильтр по жанру">
        {genres.map(item => <button type="button" className="chip" key={item} aria-pressed={genre === item} onClick={() => setGenre(item)}>
          {item === 'Все' ? 'Все' : item}
        </button>)}
      </div>
      <div className="archive-controls">
        <div className="field archive-search">
          <Search size={18} aria-hidden="true"/>
          <label className="sr-only" htmlFor={searchId}>Найти новеллу по названию или автору</label>
          <input
            ref={searchInput}
            id={searchId}
            type="text"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            spellCheck={false}
            placeholder="Название или автор"
            value={query}
            onChange={event => setQuery(event.target.value)}
          />
          {query && <button type="button" aria-label="Очистить поиск" onClick={() => {
            setQuery('');
            searchInput.current?.focus();
          }}><X size={16} aria-hidden="true"/></button>}
        </div>
        <div className="select">
          <label className="sr-only" htmlFor={sortId}>Порядок новелл</label>
          <select id={sortId} value={sort} onChange={event => setSort(event.target.value as SortOrder)}>
            <option value="default">Порядок каталога</option>
            <option value="updated">Недавно обновлённые</option>
            <option value="rating">По рейтингу</option>
            <option value="chapters">По числу глав</option>
            <option value="title">По названию</option>
          </select>
          <ChevronDown size={16} aria-hidden="true"/>
        </div>
        <div className="segmented archive-layout-toggle" role="group" aria-label="Вид каталога">
          <button type="button" aria-pressed={layout === 'index'} onClick={() => changeLayout('index')} title="Индекс"><Rows3 size={17}/><span>Индекс</span></button>
          <button type="button" aria-pressed={layout === 'covers'} onClick={() => changeLayout('covers')} title="Обложки"><LayoutGrid size={17}/><span>Обложки</span></button>
        </div>
      </div>
    </div>

    {!selected && <div className="archive-empty" role="status">
      <h3>Ничего не нашлось</h3>
      <p>Попробуйте другое название, автора или жанр.</p>
      <button type="button" className="button primary" onClick={resetFilters}>Сбросить фильтры</button>
    </div>}

    {selected && layout === 'covers' && <div className="book-grid archive-covers">
      {filtered.map(book => <BookCard key={book.id} book={book} saved={shelf.includes(book.id)} progress={progress[book.id]}/>)}
    </div>}

    {selected && layout === 'index' && <>
      <div className="archive-layout">
        <div className="archive-index" role="tablist" aria-label="Новеллы команды Святые Рабы" aria-orientation="vertical">
          {filtered.map((book, index) => <button
            type="button"
            key={book.id}
            id={`${instance}-tab-${book.id}`}
            ref={node => {
              if (node) tabRefs.current.set(book.id, node);
              else tabRefs.current.delete(book.id);
            }}
            role="tab"
            aria-selected={activeId === book.id}
            aria-controls={panelId}
            aria-label={`${book.title}, ${plural(book.chapterCount)}${shelf.includes(book.id) ? ', на вашей полке' : ''}`}
            tabIndex={activeId === book.id ? 0 : -1}
            className="archive-tab"
            style={accentStyle(book.id)}
            onClick={() => setSelectedId(book.id)}
            onKeyDown={event => onTabKey(event, book.id)}
          >
            <span className="archive-tab-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
            <img className={book.id === 'sin' ? 'cover-sin' : undefined} src={thumb(book.cover)} alt="" loading="lazy"/>
            <span className="archive-tab-copy">
              <span className="archive-tab-title">{book.title}</span>
              <span className="archive-tab-meta">
                <span>{plural(book.chapterCount)}</span>
                <span>{book.translationStatus === 'Завершён' ? 'завершён' : 'выходит'}</span>
                {progress[book.id] && <span className="is-reading">читаете · гл. {progress[book.id].number}</span>}
              </span>
            </span>
            <span className="archive-tab-marker" aria-hidden="true">{shelf.includes(book.id) ? <Bookmark size={15} fill="currentColor"/> : <ArrowRight size={18}/>}</span>
          </button>)}
        </div>

        <div className="archive-preview" id={panelId} role="tabpanel" aria-labelledby={`${instance}-tab-${activeId}`} tabIndex={0} data-book={activeId}>
          <div className="archive-preview-stage" key={activeId}>
            <img className="archive-preview-backdrop" src={thumb(selected.cover)} alt="" aria-hidden="true"/>
            <div className="archive-atmosphere" aria-hidden="true">
              {(atmosphere?.themeWords || []).map(word => <span key={word}>{word}</span>)}
            </div>
            <Frame accent={bookAccent(selected.id)} className={`archive-preview-frame${selected.id === 'sin' ? ' is-wide' : ''}`}><img className={`archive-preview-cover${selected.id === 'sin' ? ' cover-sin' : ''}`} src={selected.cover} alt={`Обложка «${selected.title}»`}/></Frame>
            <span className="archive-preview-number" aria-hidden="true">{selectedNumber} / {String(filtered.length).padStart(2, '0')}</span>
            <span className="archive-preview-label" aria-hidden="true">СВЯТЫЕ РАБЫ / ПЕРЕВОДЫ</span>
          </div>
          <div className="archive-preview-copy" key={`${activeId}-copy`}>
            <p className="archive-preview-genres">{selected.genres.slice(0, 4).join(' / ')}</p>
            <h3>{selected.title}</h3>
            <p className="archive-preview-author">{selected.author || 'Автор не указан в источнике'}{selected.originalTitle ? <> · <i>{selected.originalTitle}</i></> : null}</p>
            <p className="archive-preview-description">{excerpt(selected) || 'Аннотация пока не добавлена.'}</p>
            <dl className="archive-preview-facts">
              <div><dt>Глав</dt><dd>{selected.chapterCount.toLocaleString('ru-RU')}</dd></div>
              <div><dt>Перевод</dt><dd>{selected.translationStatus === 'Завершён' ? 'Завершён' : 'Выходит'}</dd></div>
              {hasRating(selected) && <div><dt>Рейтинг</dt><dd><Star size={14} fill="currentColor"/>{selected.rating}</dd></div>}
              <div><dt>Возраст</dt><dd>{selected.age}</dd></div>
            </dl>
            {selectedProgress && target && <div className="archive-preview-progress">
              <span>Вы на главе {selectedProgress.number}</span>
              <span className="reading-track"><i style={{width: `${percent}%`}}/></span>
            </div>}
            <div className="archive-preview-actions">
              {target
                ? <>
                  <Link className="button primary" href={target.href}><BookOpen size={18} aria-hidden="true"/>{target.label}</Link>
                  <Link className="button secondary" href={`/novel/${selected.id}`}>Оглавление</Link>
                </>
                : <Link className="button primary" href={`/novel/${selected.id}`}>О произведении</Link>}
              <button
                type="button"
                className="icon-button bordered"
                aria-label={saved ? `Убрать «${selected.title}» с полки` : `Сохранить «${selected.title}» на полку`}
                title={saved ? 'Убрать с полки' : 'Сохранить на полку'}
                aria-pressed={saved}
                onClick={() => toggleShelf(selected.id)}
              >{saved ? <Check size={18} aria-hidden="true"/> : <Bookmark size={18} aria-hidden="true"/>}</button>
            </div>
            {selected.sourceCredit && <p className="archive-preview-credit">Перевод: {selected.sourceCredit}</p>}
          </div>
        </div>
      </div>

      <ul className="archive-mobile" aria-label="Список новелл">
        {filtered.map((book, index) => <li key={book.id}>
          <Link href={`/novel/${book.id}`} className="archive-mobile-row" style={accentStyle(book.id)}>
            <img className={`archive-mobile-cover${book.id === 'sin' ? ' cover-sin' : ''}`} src={thumb(book.cover)} alt="" loading="lazy"/>
            <span className="archive-mobile-copy">
              <span className="archive-mobile-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}{hasRating(book) ? <> · <Star size={11} fill="currentColor"/> {book.rating}</> : null}</span>
              <span className="archive-mobile-title">{book.title}</span>
              <span className="archive-mobile-meta">{plural(book.chapterCount)}{book.author ? ` · ${book.author}` : ''}</span>
              {progress[book.id] && <span className="archive-mobile-meta is-reading">Вы остановились на главе {progress[book.id].number}</span>}
            </span>
            <span className="archive-mobile-marker" aria-hidden="true">{shelf.includes(book.id) ? <Bookmark size={16} fill="currentColor"/> : <ArrowRight size={18}/>}</span>
          </Link>
        </li>)}
      </ul>
    </>}

    <p className="archive-count" role="status" aria-live="polite" aria-atomic="true">{countLabel}</p>
  </section>;
}
