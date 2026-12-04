'use client';

import {useEffect, useId, useMemo, useRef, useState} from 'react';
import type {CSSProperties, KeyboardEvent} from 'react';
import {Bookmark, BookOpen, Check, ChevronDown, Search, X} from 'lucide-react';
import Link from './SiteLink';
import type {Book, Reading} from '@/lib/types';
import {plural, toggleShelf} from '@/lib/browser-store';
import atmosphereData from '@/data/atmospheres.json';

type Props = {
  books: Book[];
  shelf: string[];
  progress: Record<string, Reading>;
  standalone?: boolean;
};

type Atmosphere = {
  accent: string;
  themeWords: string[];
  shortDescription: string;
};

type SortOrder = 'default' | 'title' | 'updated' | 'chapters';
const atmospheres: Record<string, Atmosphere> = atmosphereData;
const genres = ['Все', 'Фэнтези', 'Ужасы', 'Мистика', 'Приключения'];

function normalize(value: string) {
  return value.toLocaleLowerCase('ru-RU').replaceAll('ё', 'е').trim();
}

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
    return {
      href: `/read/${book.id}/${encodeURIComponent(saved.chapterId)}`,
      label: `Продолжить · глава ${saved.number}`,
    };
  }
  if (book.firstChapter?.readable) {
    return {
      href: `/read/${book.id}/${book.firstChapter.id}`,
      label: 'Начать читать',
    };
  }
  return null;
}

export default function ArchiveCatalog({books, shelf, progress, standalone = false}: Props) {
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState('Все');
  const [sort, setSort] = useState<SortOrder>('default');
  const [selectedId, setSelectedId] = useState(books[0]?.id || '');
  const instance = useId();
  const titleId = `${instance}-title`;
  const panelId = `${instance}-panel`;
  const searchId = `${instance}-search`;
  const sortId = `${instance}-sort`;
  const searchInput = useRef<HTMLInputElement>(null);
  const tabRefs = useRef(new Map<string, HTMLButtonElement>());

  const filtered = useMemo(() => {
    const terms = normalize(query).split(/\s+/).filter(Boolean);
    const result = books.filter(book => {
      if (genre !== 'Все' && !book.genres.includes(genre)) return false;
      const searchable = normalize(`${book.title} ${book.author} ${book.originalTitle}`);
      return terms.every(term => searchable.includes(term));
    });
    if (sort === 'title') result.sort((a, b) => a.title.localeCompare(b.title, 'ru'));
    if (sort === 'updated') result.sort((a, b) => (b.latestAt || '').localeCompare(a.latestAt || ''));
    if (sort === 'chapters') result.sort((a, b) => b.chapterCount - a.chapterCount);
    return result;
  }, [books, query, genre, sort]);

  // Derive the fallback during render so the visible panel and roving tab stop
  // remain in sync even before this state reconciliation runs.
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
  const percent = Number.isFinite(selectedProgress?.percent)
    ? Math.min(100, Math.max(0, selectedProgress!.percent))
    : 0;

  return <section
    id="library"
    className={`archive-section${standalone ? ' archive-standalone' : ''}`}
    aria-labelledby={titleId}
    style={accentStyle(activeId)}
  >
    <div className="archive-heading">
      <div>
        <p className="eyebrow">ПЕРЕВОДЫ КОМАНДЫ</p>
        <Heading id={titleId}>Наши переводы<span className="archive-total" aria-label={plural(books.length, ['новелла', 'новеллы', 'новелл'])}>{books.length}</span></Heading>
      </div>
      <p>Все новеллы команды «Святые Рабы».</p>
    </div>

    <div className="archive-toolbar">
      <div className="archive-genres" role="group" aria-label="Фильтр по жанру">
        {genres.map(item => <button
          type="button"
          key={item}
          aria-pressed={genre === item}
          onClick={() => setGenre(item)}
        >{item === 'Все' ? 'Все новеллы' : item}</button>)}
      </div>
      <div className="archive-controls">
        <div className="archive-search">
          <Search size={19} aria-hidden="true"/>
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
          }}><X size={17} aria-hidden="true"/></button>}
        </div>
        <div className="archive-sort">
          <label className="sr-only" htmlFor={sortId}>Порядок новелл</label>
          <select id={sortId} value={sort} onChange={event => setSort(event.target.value as SortOrder)}>
            <option value="default">Порядок каталога</option>
            <option value="title">По названию</option>
            <option value="updated">По обновлению</option>
            <option value="chapters">По числу глав</option>
          </select>
          <ChevronDown size={16} aria-hidden="true"/>
        </div>
      </div>
    </div>

    {selected ? <>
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
            <img className={book.id === 'sin' ? 'cover-sin' : undefined} src={book.cover} alt="" loading="lazy"/>
            <span className="archive-tab-copy"><span className="archive-tab-title">{book.title}</span><span className="archive-tab-meta">{plural(book.chapterCount)}</span></span>
            <span className="archive-tab-marker" aria-hidden="true">{shelf.includes(book.id) ? <Bookmark size={14}/> : activeId === book.id ? '−' : '+'}</span>
          </button>)}
        </div>

        <div
          className="archive-preview"
          id={panelId}
          role="tabpanel"
          aria-labelledby={`${instance}-tab-${activeId}`}
          tabIndex={0}
          data-book={activeId}
        >
          <div className="archive-preview-stage">
            <div className="archive-atmosphere" aria-hidden="true">
              {(atmosphere?.themeWords || []).map(word => <span key={word}>{word}</span>)}
            </div>
            <img className={`archive-preview-cover${selected.id === 'sin' ? ' cover-sin' : ''}`} src={selected.cover} alt={`Обложка «${selected.title}»`}/>
            <span className="archive-preview-number" aria-hidden="true">{selectedNumber} / {String(filtered.length).padStart(2, '0')}</span>
            <span className="archive-preview-label" aria-hidden="true">СВЯТЫЕ РАБЫ / ПЕРЕВОДЫ</span>
          </div>
          <div className="archive-preview-copy">
            <p className="archive-preview-genres">{selected.genres.slice(0, 4).join(' / ')}</p>
            <h3>{selected.title}</h3>
            <p className="archive-preview-author">{selected.author || 'Автор не указан в источнике'}</p>
            <p className="archive-preview-description">{excerpt(selected) || 'Аннотация пока не добавлена.'}</p>
            <div className="archive-preview-facts">
              <span>{plural(selected.chapterCount)}</span>
              {selected.translationStatus && <span>{`Перевод: ${selected.translationStatus.toLocaleLowerCase('ru-RU')}`}</span>}
              {selectedProgress && target && <span>Ваше место: глава {selectedProgress.number} · {Math.round(percent)}%</span>}
            </div>
            <div className="archive-preview-actions">
              {target ? <>
                <Link className="button primary" href={target.href}><BookOpen size={18} aria-hidden="true"/>{target.label}</Link>
                <Link className="button secondary" href={`/novel/${selected.id}`}>Подробнее</Link>
              </> : <Link className="button primary" href={`/novel/${selected.id}`}>О произведении</Link>}
              <button
                type="button"
                className="archive-preview-save"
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

      <div className="archive-mobile" aria-label="Список новелл">
        {filtered.map((book, index) => <Link
          key={book.id}
          href={`/novel/${book.id}`}
          className="archive-mobile-row"
          style={accentStyle(book.id)}
        >
          <img className={`archive-mobile-cover${book.id === 'sin' ? ' cover-sin' : ''}`} src={book.cover} alt="" loading="lazy"/>
          <span className="archive-mobile-copy">
            <span className="archive-mobile-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
            <span className="archive-mobile-title">{book.title}</span>
            <span className="archive-mobile-meta">{plural(book.chapterCount)}{book.author ? ` · ${book.author}` : ''}</span>
            {progress[book.id] && <span className="archive-mobile-meta">Вы остановились на главе {progress[book.id].number}</span>}
          </span>
          <span className="archive-mobile-marker" aria-hidden="true">{shelf.includes(book.id) ? <Bookmark size={16}/> : '+'}</span>
        </Link>)}
      </div>
    </> : <div className="archive-empty" role="status">
      <h3>Ничего не нашлось</h3>
      <p>Попробуйте другое название, автора или жанр.</p>
      <button type="button" className="button primary" onClick={resetFilters}>Сбросить фильтры</button>
    </div>}
    <p className="archive-count" role="status" aria-live="polite" aria-atomic="true">
      {filtered.length === books.length
        ? plural(books.length, ['новелла', 'новеллы', 'новелл'])
        : `Найдено: ${filtered.length} из ${plural(books.length, ['новелла', 'новеллы', 'новелл'])}`}
    </p>
  </section>;
}
