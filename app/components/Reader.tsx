'use client';

import {useEffect, useMemo, useRef, useState} from 'react';
import type {ReactNode} from 'react';
import {AlignJustify, AlignLeft, ArrowLeft, ArrowRight, Bookmark, BookOpen, Check, CheckCheck, ExternalLink, List, Minus, Plus, RotateCcw, Search, Settings2, X} from 'lucide-react';
import Link from './SiteLink';
import type {DocNode, Novel, ReaderSettings} from '@/lib/types';
import {defaultSettings, getProgress, readStore, saveProgress, writeStore} from '@/lib/browser-store';
import {Emblem, Modal, normalizeSearch} from './Library';
import {loadChapter} from '@/lib/load-chapter';

/* ------------------------------------------------------------------ */
/* Отрисовка документа главы                                           */
/* ------------------------------------------------------------------ */

function DocumentNode({node}: {node: DocNode}) {
  const children = node.content?.map((child, i) => <DocumentNode node={child} key={i}/>);
  if (node.type === 'text') {
    let result: ReactNode = node.text || '';
    for (const mark of node.marks || []) {
      if (mark.type === 'bold' || mark.type === 'strong') result = <strong>{result}</strong>;
      if (mark.type === 'italic' || mark.type === 'em') result = <em>{result}</em>;
      if (mark.type === 'strike') result = <s>{result}</s>;
      if (mark.type === 'underline') result = <u>{result}</u>;
      if (mark.type === 'link' && /^https?:\/\//.test(String(mark.attrs?.href))) result = <a href={String(mark.attrs?.href)} target="_blank" rel="noreferrer">{result}</a>;
    }
    return <>{result}</>;
  }
  switch (node.type) {
    case 'doc': return <>{children}</>;
    case 'paragraph': return <p>{children?.length ? children : <br/>}</p>;
    case 'hardBreak': return <br/>;
    case 'heading': return <h2>{children}</h2>;
    case 'blockquote': return <blockquote>{children}</blockquote>;
    case 'bulletList': return <ul>{children}</ul>;
    case 'orderedList': return <ol>{children}</ol>;
    case 'listItem': return <li>{children}</li>;
    case 'horizontalRule': return <hr/>;
    case 'image': return <ReadImage node={node}/>;
    default: return <>{children || node.text || ''}</>;
  }
}

function ReadImage({node}: {node: DocNode}) {
  const [failed, setFailed] = useState(false);
  const src = String(node.attrs?.src || '');
  if (!/^https:\/\//.test(src)) return null;
  if (failed) return <p className="illustration-fallback">Иллюстрация не загрузилась. <a href={src} target="_blank" rel="noreferrer">Открыть оригинал</a></p>;
  return <img
    src={src}
    width={Number(node.attrs?.width) || undefined}
    height={Number(node.attrs?.height) || undefined}
    alt={String(node.attrs?.alt || 'Иллюстрация к главе')}
    loading="lazy"
    onError={() => setFailed(true)}
  />;
}

function textLength(node: DocNode | null): number {
  if (!node) return 0;
  return (node.text?.length || 0) + (node.content || []).reduce((sum, child) => sum + textLength(child), 0);
}

/** Якорь чтения: индекс блока и доля его высоты над линией 100px. */
function readAnchor(article: HTMLElement | null) {
  if (!article || window.scrollY < article.offsetTop - 100) return null;
  const elements = [...article.querySelectorAll<HTMLElement>('p,h2,blockquote,img')];
  const index = elements.findIndex(el => el.getBoundingClientRect().bottom > 100);
  if (index < 0) return null;
  const rect = elements[index].getBoundingClientRect();
  return {index, offset: Math.min(1, Math.max(0, (100 - rect.top) / Math.max(1, rect.height)))};
}

const THEMES = [
  {key: 'paper', label: 'Бумага'},
  {key: 'light', label: 'Светлый'},
  {key: 'dark', label: 'Ночь'},
] as const;

/* ------------------------------------------------------------------ */
/* Читалка                                                             */
/* ------------------------------------------------------------------ */

export default function Reader({book, chapterId}: {book: Novel; chapterId: string}) {
  const current = book.chapters.find(c => c.id === chapterId)!;
  const index = book.chapters.findIndex(c => c.id === chapterId);
  const previous = book.chapters[index - 1];
  const next = book.chapters[index + 1];

  const [settings, setSettings] = useState<ReaderSettings>(defaultSettings);
  const [panel, setPanel] = useState<'settings' | 'chapters' | null>(null);
  const [content, setContent] = useState<DocNode | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState(false);
  const [toast, setToast] = useState('');
  const [query, setQuery] = useState('');
  const [chromeHidden, setChromeHidden] = useState(false);
  const [completed, setCompleted] = useState<string[]>([]);

  const article = useRef<HTMLElement>(null);
  const tocRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef(0);
  const lastScrollRef = useRef(0);
  const leavingRef = useRef(false);
  const anchorRef = useRef<{index: number; offset: number} | null>(null);
  const prefetched = useRef(new Set<string>());
  const restored = useRef(false);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const minutes = useMemo(() => Math.max(1, Math.round(textLength(content) / 1300)), [content]);
  const minutesLeft = Math.max(0, Math.round(minutes * (1 - progress / 100)));

  // Настройки чтения с устройства (с безопасными границами).
  useEffect(() => {
    const stored = readStore<ReaderSettings>('reader', defaultSettings);
    setSettings({
      ...defaultSettings,
      ...stored,
      size: Math.max(16, Math.min(30, stored.size || 20)),
      line: Math.max(1.4, Math.min(2.2, stored.line || 1.8)),
      width: Math.max(580, Math.min(920, stored.width || 700)),
    });
    setReady(true);
  }, []);

  // Загрузка главы: свой кеш → наш API → проверенный CORS-источник.
  useEffect(() => {
    setContent(null);
    setError('');
    setSaved(readStore<{chapterId?: string}>('bookmark:' + book.id, {}).chapterId === chapterId);
    setCompleted(readStore<string[]>('completed:' + book.id, []));
    restored.current = false;
    leavingRef.current = false;
    setProgress(0);
    progressRef.current = 0;
    lastScrollRef.current = 0;
    anchorRef.current = null;
    const controller = new AbortController();
    loadChapter(book, current, controller.signal)
      .then(data => setContent(data.content))
      .catch(e => {
        if (e.name !== 'AbortError') setError(e.message);
      });
    return () => controller.abort();
  }, [book.id, chapterId, attempt]);

  // Восстановление позиции по абзацу — после загрузки шрифтов.
  useEffect(() => {
    if (!content || !ready) return;
    let cancelled = false;
    let frame = 0;
    const savedProgress = getProgress()[book.id];
    const explicit = new URLSearchParams(window.location.search).has('bookmark')
      ? readStore<{chapterId: string; scroll: number; anchor?: {index: number; offset: number} | null} | null>('bookmark:' + book.id, null)
      : null;
    const point = explicit?.chapterId === chapterId ? explicit : savedProgress;
    document.fonts.ready.then(() => {
      if (cancelled) return;
      frame = requestAnimationFrame(() => {
        let y = point?.chapterId === chapterId ? point.scroll : 0;
        const anchor = point?.chapterId === chapterId ? point.anchor : null;
        if (anchor) {
          const target = article.current?.querySelectorAll<HTMLElement>('p,h2,blockquote,img')[anchor.index];
          if (target) {
            const rect = target.getBoundingClientRect();
            y = window.scrollY + rect.top + anchor.offset * rect.height - 100;
          }
        }
        window.scrollTo({top: Math.max(0, y), behavior: 'instant'});
        anchorRef.current = readAnchor(article.current);
        lastScrollRef.current = window.scrollY;
        restored.current = true;
        const node = article.current;
        const max = node ? node.offsetTop + node.offsetHeight - window.innerHeight : 1;
        const pct = Math.min(100, Math.max(0, window.scrollY / Math.max(1, max) * 100));
        progressRef.current = pct;
        setProgress(pct);
        saveProgress({id: book.id, chapterId, number: current.number, name: current.name, scroll: window.scrollY, percent: pct, updatedAt: Date.now(), anchor: anchorRef.current});
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [content, ready, book.id, chapterId, current.number, current.name]);

  // Отслеживание прогресса и сохранение места.
  useEffect(() => {
    if (!content) return;
    let timer: ReturnType<typeof setTimeout>;
    let frame = 0;
    const persist = () => {
      if (!restored.current) return;
      saveProgress({id: book.id, chapterId, number: current.number, name: current.name, scroll: lastScrollRef.current, percent: progressRef.current, updatedAt: Date.now(), anchor: anchorRef.current, finished: progressRef.current >= 97});
      if (progressRef.current >= 97) {
        const done = readStore<string[]>('completed:' + book.id, []);
        if (!done.includes(chapterId)) writeStore('completed:' + book.id, [...done, chapterId]);
      }
    };
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!restored.current || leavingRef.current) return;
        const node = article.current;
        if (!node) return;
        lastScrollRef.current = window.scrollY;
        anchorRef.current = readAnchor(node);
        const bottom = node.offsetTop + node.offsetHeight - window.innerHeight;
        const percent = Math.min(100, Math.max(0, window.scrollY / Math.max(1, bottom) * 100));
        progressRef.current = percent;
        setProgress(percent);
        clearTimeout(timer);
        timer = setTimeout(persist, 350);
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, {passive: true});
    window.addEventListener('pagehide', persist);
    return () => {
      persist();
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', persist);
    };
  }, [content, book.id, chapterId, current.number, current.name]);

  // Шапка прячется при чтении вниз и возвращается при прокрутке вверх.
  useEffect(() => {
    let last = window.scrollY;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const y = window.scrollY;
        const nearEnd = window.innerHeight + y >= document.documentElement.scrollHeight - 160;
        if (y < 200 || nearEnd) setChromeHidden(false);
        else if (y > last + 6) setChromeHidden(true);
        else if (y < last - 6) setChromeHidden(false);
        last = y;
      });
    };
    window.addEventListener('scroll', onScroll, {passive: true});
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  // Клавиши: ← → главы, S настройки, C оглавление, B закладка.
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (panel || ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName) || e.altKey || e.metaKey || e.ctrlKey) return;
      if (e.key === 'ArrowRight' && next) {
        e.preventDefault();
        prepareNavigation();
        window.location.assign(`/read/${book.id}/${next.id}`);
      }
      if (e.key === 'ArrowLeft' && previous) {
        e.preventDefault();
        prepareNavigation();
        window.location.assign(`/read/${book.id}/${previous.id}`);
      }
      const key = e.key.toLowerCase();
      if (key === 's' || key === 'ы') setPanel('settings');
      if (key === 'c' || key === 'с') setPanel('chapters');
      if (key === 'b' || key === 'и') bookmark();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [panel, book.id, previous, next, content]);

  // Предзагрузка следующей главы ближе к концу.
  useEffect(() => {
    if (progress < 65 || !next || prefetched.current.has(next.id)) return;
    prefetched.current.add(next.id);
    void loadChapter(book, next, new AbortController().signal).catch(() => {});
  }, [progress >= 65, next?.id, book.id]);

  const prepareNavigation = () => {
    if (!content || !restored.current) return;
    leavingRef.current = true;
    lastScrollRef.current = window.scrollY;
    anchorRef.current = readAnchor(article.current);
    saveProgress({id: book.id, chapterId, number: current.number, name: current.name, scroll: lastScrollRef.current, percent: progressRef.current, updatedAt: Date.now(), anchor: anchorRef.current});
  };

  const captureNavigation = (event: React.MouseEvent) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = (event.target as HTMLElement).closest('a[href]');
    if (link && link.getAttribute('target') !== '_blank') {
      const url = new URL(link.getAttribute('href')!, window.location.href);
      if (url.origin === window.location.origin && url.pathname !== window.location.pathname) prepareNavigation();
    }
  };

  const change = (patch: Partial<ReaderSettings>) => {
    const value = {...settings, ...patch};
    setSettings(value);
    writeStore('reader', value);
  };

  useEffect(() => {
    if (panel !== 'chapters' || query) return;
    const frame = requestAnimationFrame(() => {
      tocRef.current?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({block: 'center'});
    });
    return () => cancelAnimationFrame(frame);
  }, [panel, query, chapterId]);

  function bookmark() {
    if (!content || !restored.current) return;
    anchorRef.current = readAnchor(article.current);
    saveProgress({id: book.id, chapterId, number: current.number, name: current.name, scroll: window.scrollY, percent: progressRef.current, updatedAt: Date.now(), anchor: anchorRef.current});
    writeStore('bookmark:' + book.id, {chapterId, scroll: window.scrollY, anchor: anchorRef.current});
    const shelf = readStore<string[]>('shelf', []);
    if (!shelf.includes(book.id)) writeStore('shelf', [...shelf, book.id]);
    setSaved(true);
    setToast('Место сохранено. Новелла на вашей полке.');
    setTimeout(() => setToast(''), 2800);
  }

  const terms = normalizeSearch(query);
  const filtered = terms ? book.chapters.filter(c => normalizeSearch(`${c.number} ${c.name}`).includes(terms)) : book.chapters;
  const align = settings.align || 'left';

  return <div className="reader-app" data-reader-theme={settings.theme} onClickCapture={captureNavigation}>
    <div className="reading-progress" aria-hidden="true"><span style={{width: `${progress}%`}}/></div>

    <header className={`reader-header${chromeHidden && !panel ? ' is-hidden' : ''}`}>
      <Link href={`/novel/${book.id}`} className="reader-brand" aria-label="К странице новеллы">
        <Emblem/><span>К новелле</span>
      </Link>
      <Link href={`/novel/${book.id}`} className="reader-book-name">
        <span>{book.title}</span>
        <small>Глава {current.number}{content ? ` · ${minutesLeft > 0 ? `осталось ≈ ${minutesLeft} мин` : 'дочитано'}` : ''}</small>
      </Link>
      <div className="reader-actions">
        <button className={`icon-button${saved ? ' is-active' : ''}`} aria-label={saved ? 'Место сохранено' : 'Сохранить место чтения'} title="Закладка (B)" disabled={!content || !ready} onClick={bookmark}>
          {saved ? <Check size={20}/> : <Bookmark size={20}/>}
        </button>
        <button className="icon-button" aria-label="Оглавление" title="Оглавление (C)" onClick={() => setPanel('chapters')}><List size={21}/></button>
        <button className="icon-button" aria-label="Настройки чтения" title="Настройки (S)" onClick={() => setPanel('settings')}><Settings2 size={20}/></button>
      </div>
    </header>

    <main className="reader-main" style={{maxWidth: settings.width}}>
      <div className="reader-title">
        <p className="reader-kicker">
          {current.volume && <span>Том {current.volume}</span>}
          <i aria-hidden="true">✦</i>
          <span>Глава {current.number}</span>
          {content && <><i aria-hidden="true">✦</i><span>≈ {minutes} мин</span></>}
        </p>
        <h1>{current.name || `Глава ${current.number}`}</h1>
        <p className="reader-attribution">Перевод: {book.sourceCredit}</p>
        <div className="reader-divider" aria-hidden="true"><span/><Emblem/><span/></div>
      </div>

      {!content && !error && <div className="reader-loading" role="status">
        <div className="reader-skeleton" aria-hidden="true">{Array.from({length: 9}, (_, i) => <i key={i}/>)}</div>
        <span className="loader"/>
        <p>Открываем главу…</p>
      </div>}

      {error && <div className="reader-error" role="alert">
        <BookOpen size={32}/>
        <h2>Глава пока не открылась</h2>
        <p>{error}</p>
        <div>
          <button className="button primary" onClick={() => setAttempt(attempt + 1)}>Попробовать снова</button>
          <a href={current.sourceUrl} className="button secondary" target="_blank" rel="noreferrer">Глава на RanobeLib <ExternalLink size={15}/></a>
        </div>
      </div>}

      {content && <>
        <article
          ref={article}
          lang="ru"
          className={`reading-text font-${settings.font} align-${align}`}
          style={{fontSize: settings.size, lineHeight: settings.line}}
        >
          <DocumentNode node={content}/>
        </article>
        <div className="chapter-end">
          <Emblem/>
          <p>Конец главы {current.number}</p>
          <span>{index + 1} из {book.chapters.length.toLocaleString('ru-RU')} глав нашей ветки</span>
        </div>
        <nav className="reader-next" aria-label="Навигация по главам">
          {previous
            ? <Link href={`/read/${book.id}/${previous.id}`}><small><ArrowLeft size={14}/>Предыдущая · {previous.number}</small><strong>{previous.name || `Глава ${previous.number}`}</strong></Link>
            : <Link href={`/novel/${book.id}`}><small><ArrowLeft size={14}/>К новелле</small><strong>{book.title}</strong></Link>}
          {next
            ? <Link className="next" href={`/read/${book.id}/${next.id}`}><small>Следующая · {next.number}<ArrowRight size={14}/></small><strong>{next.name || `Глава ${next.number}`}</strong></Link>
            : <Link className="next" href="/catalog"><small>Это последняя глава<ArrowRight size={14}/></small><strong>Вернуться в библиотеку</strong></Link>}
        </nav>
        <div className="reader-shortcuts">
          <span><kbd>←</kbd><kbd>→</kbd> главы</span>
          <span><kbd>S</kbd> настройки</span>
          <span><kbd>C</kbd> оглавление</span>
          <span><kbd>B</kbd> закладка</span>
        </div>
      </>}
    </main>

    <div className={`reader-position${chromeHidden && !panel ? '' : ' is-hidden'}`} aria-live="off">
      <button onClick={() => setPanel('chapters')}>Глава {current.number}</button>
      <span>{Math.round(progress)}%</span>
    </div>

    {panel === 'settings' && <Modal label="Настройки чтения" onClose={() => setPanel(null)} className="drawer reader-settings">
      <div className="modal-heading">
        <div><p className="eyebrow plain">Читалка</p><h2>Как вам удобно</h2></div>
        <button className="icon-button" aria-label="Закрыть настройки" onClick={() => setPanel(null)}><X/></button>
      </div>
      <p className="settings-subtitle">Настройки сохраняются на этом устройстве.</p>

      <p className={`settings-preview font-${settings.font}`} style={{fontSize: Math.min(settings.size, 22), lineHeight: settings.line, textAlign: align === 'justify' ? 'justify' : 'left', hyphens: 'auto'}} lang="ru">
        Съешь же ещё этих мягких французских булок да выпей чаю. Ёжик в тумане ищет свою лошадку.
      </p>

      <div className="setting-group">
        <span className="setting-label">Фон страницы</span>
        <div className="theme-options">
          {THEMES.map(theme => <button key={theme.key} className={`theme-option ${theme.key}${settings.theme === theme.key ? ' selected' : ''}`} aria-pressed={settings.theme === theme.key} onClick={() => change({theme: theme.key})}>
            <span>Аа</span>{theme.label}{settings.theme === theme.key && <Check size={14}/>}
          </button>)}
        </div>
      </div>
      <div className="setting-group">
        <span className="setting-label">Шрифт</span>
        <div className="segmented">
          <button className="serif" onClick={() => change({font: 'serif'})} aria-pressed={settings.font === 'serif'}>Литература</button>
          <button onClick={() => change({font: 'sans'})} aria-pressed={settings.font === 'sans'}>Гротеск</button>
        </div>
      </div>
      <div className="setting-group">
        <span className="setting-label">Выравнивание</span>
        <div className="segmented">
          <button onClick={() => change({align: 'left'})} aria-pressed={align === 'left'}><AlignLeft size={16}/>По левому краю</button>
          <button onClick={() => change({align: 'justify'})} aria-pressed={align === 'justify'}><AlignJustify size={16}/>По ширине</button>
        </div>
      </div>
      <div className="setting-group">
        <span className="setting-label">Размер текста <span>{settings.size} px</span></span>
        <div className="stepper">
          <button aria-label="Уменьшить текст" disabled={settings.size <= 16} onClick={() => change({size: Math.max(16, settings.size - 1)})}><Minus size={18}/></button>
          <span style={{fontSize: settings.size}}>Аа</span>
          <button aria-label="Увеличить текст" disabled={settings.size >= 30} onClick={() => change({size: Math.min(30, settings.size + 1)})}><Plus size={18}/></button>
        </div>
      </div>
      <div className="setting-group">
        <label htmlFor="line-height">Межстрочный интервал <span>{settings.line.toFixed(2)}</span></label>
        <input id="line-height" type="range" min="1.4" max="2.2" step="0.05" value={settings.line} onChange={e => change({line: Number(e.target.value)})}/>
      </div>
      <div className="setting-group">
        <label htmlFor="text-width">Ширина колонки <span>{settings.width} px</span></label>
        <input id="text-width" type="range" min="580" max="920" step="20" value={settings.width} onChange={e => change({width: Number(e.target.value)})}/>
      </div>
      <button className="reset-settings" onClick={() => {
        setSettings(defaultSettings);
        writeStore('reader', defaultSettings);
      }}><RotateCcw size={15}/>Вернуть настройки по умолчанию</button>
    </Modal>}

    {panel === 'chapters' && <Modal label="Оглавление новеллы" onClose={() => {
      setPanel(null);
      setQuery('');
    }} className="drawer reader-toc">
      <div className="modal-heading">
        <div><p className="eyebrow plain">Оглавление · {book.chapters.length.toLocaleString('ru-RU')}</p><h2>{book.title}</h2></div>
        <button className="icon-button" aria-label="Закрыть оглавление" onClick={() => setPanel(null)}><X/></button>
      </div>
      <div className="field">
        <Search size={18}/>
        <input autoFocus value={query} onChange={e => setQuery(e.target.value)} placeholder="Номер или название главы" aria-label="Найти главу в оглавлении"/>
      </div>
      <div className="toc-list" ref={tocRef}>
        {filtered.slice(0, query ? 200 : book.chapters.length).map(c => <Link
          key={c.id}
          aria-current={c.id === chapterId ? 'page' : undefined}
          className={c.id === chapterId ? 'current' : ''}
          href={`/read/${book.id}/${c.id}`}
          onClick={() => {
            setPanel(null);
            setQuery('');
          }}
        >
          <span>{c.number}</span>
          <strong>{c.name || `Глава ${c.number}`}</strong>
          {c.id === chapterId ? <BookOpen size={16}/> : completed.includes(c.id) ? <CheckCheck className="toc-read" size={15} aria-label="Прочитано"/> : null}
        </Link>)}
        {!filtered.length && <p className="empty-inline">Глава не найдена</p>}
      </div>
    </Modal>}

    {toast && <div className="toast" role="status"><Check size={16}/>{toast}</div>}
  </div>;
}
