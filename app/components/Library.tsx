'use client';
import Link from './SiteLink';
import {LibraryHero, TeamSection, AboutTeam, CommunityPanel, Afterword} from './Identity';
import ArchiveCatalog from './ArchiveCatalog';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Bookmark,Search,X,Sun,Moon,Menu,BookOpen,Check,ChevronDown,LibraryBig} from 'lucide-react';
import type {Book,Reading} from '@/lib/types';
import {TEAM_URL,TELEGRAM_URL} from '@/lib/types';
import {getShelf,getProgress,toggleShelf,readStore,writeStore,plural,displayDate} from '@/lib/browser-store';

type View='home'|'catalog'|'updates'|'shelf'|'about';
export function Emblem({className=''}:{className?:string}){return <svg className={className} viewBox="0 0 56 56" fill="none" aria-hidden="true"><circle cx="28" cy="26" r="17"/><path d="M28 2v51M5 26h46M12 10l32 32M44 10L12 42"/><circle cx="28" cy="26" r="5"/><path d="M19 49h18"/></svg>}
export function useLibraryState(){const [shelf,setShelf]=useState<string[]>([]);const [progress,setProgress]=useState<Record<string,Reading>>({});useEffect(()=>{const sync=()=>{setShelf(getShelf());setProgress(getProgress());};sync();window.addEventListener('sr:change',sync);window.addEventListener('storage',sync);return()=>{window.removeEventListener('sr:change',sync);window.removeEventListener('storage',sync);};},[]);return {shelf,progress};}
export function Modal({children,onClose,className='',label}:{children:React.ReactNode;onClose:()=>void;className?:string;label:string}){const ref=useRef<HTMLDialogElement>(null);useEffect(()=>{const dialog=ref.current;const previous=document.activeElement as HTMLElement;dialog?.showModal();const prior=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{dialog?.close();document.body.style.overflow=prior;previous?.focus?.();};},[]);return <dialog ref={ref} className={`modal ${className}`} aria-label={label} onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.target===ref.current)onClose();}}><div className="modal-inner">{children}</div></dialog>}
export function Header({books,active}:{books:Book[];active?:string}){const [search,setSearch]=useState(false);const [query,setQuery]=useState('');const [menu,setMenu]=useState(false);const [light,setLight]=useState(false);const {shelf}=useLibraryState();useEffect(()=>{const v=readStore<string>('theme','dark');setLight(v==='light');document.documentElement.dataset.theme=v;const handle=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key==='k'){e.preventDefault();setSearch(s=>!s);}};window.addEventListener('keydown',handle);return()=>window.removeEventListener('keydown',handle);},[]);const results=books.filter(b=>(b.title+' '+b.author+' '+b.originalTitle).toLowerCase().includes(query.toLowerCase()));return <><header className="site-header"><div className="header-inner"><Link href="/" className="brand" aria-label="Святые Рабы — главная"><Emblem/><span>святые рабы<small>КОМАНДА ПЕРЕВОДЧИКОВ</small></span></Link><nav className={`main-nav ${menu?'is-open':''}`} id="main-navigation" aria-label="Главная навигация"><Link href="/catalog" className={active==='home'||active==='catalog'?'active':''}>Библиотека</Link><Link href="/updates" className={active==='updates'?'active':''}>Обновления</Link><Link href="/about" className={active==='about'?'active':''}>Команда</Link></nav><div className="header-actions"><button className="search-trigger" onClick={()=>setSearch(true)} aria-label="Поиск по библиотеке"><Search size={19}/><span>Поиск</span><kbd>⌘ K</kbd></button><button className="icon-button theme-toggle" onClick={()=>{const next=!light;setLight(next);document.documentElement.dataset.theme=next?'light':'dark';writeStore('theme',next?'light':'dark');}} aria-label={light?'Тёмная тема':'Светлая тема'}>{light?<Moon size={19}/>:<Sun size={19}/>}</button><Link href="/shelf" className={`shelf-link ${active==='shelf'?'active':''}`}><Bookmark size={18}/><span>Моя полка</span>{shelf.length>0&&<b>{shelf.length}</b>}</Link><button className="icon-button mobile-menu" aria-label={menu?'Закрыть меню':'Открыть меню'} aria-controls="main-navigation" aria-expanded={menu} onClick={()=>setMenu(!menu)}>{menu?<X/>:<Menu/>}</button></div></div></header>{search&&<Modal label="Поиск новелл" onClose={()=>{setSearch(false);setQuery('');}} className="search-modal"><div className="search-field"><Search/><input autoFocus placeholder="Название, автор или оригинальное название…" aria-label="Поиск по названию и автору" value={query} onChange={e=>setQuery(e.target.value)}/><button className="icon-button" onClick={()=>setSearch(false)} aria-label="Закрыть поиск"><X/></button></div><div className="search-results"><p className="eyebrow">{query?`НАЙДЕНО: ${results.length}`:'ВСЕ НОВЕЛЛЫ'}</p>{results.map(b=><Link key={b.id} href={`/novel/${b.id}`} onClick={()=>setSearch(false)}><img src={b.cover} alt=""/><span><strong>{b.title}</strong><small>{b.author||b.originalTitle}</small></span><BookOpen size={18}/></Link>)}{!results.length&&<div className="empty-inline">Ничего не нашлось. Попробуйте другое название.</div>}</div><div className="search-footer"><span>14 новелл команды «Святые Рабы»</span><span><kbd>ESC</kbd> закрыть</span></div></Modal>}</>}
export function Footer(){return <footer className="site-footer"><div className="footer-top"><Link href="/" className="brand"><Emblem/><span>святые рабы<small>КОМАНДА ПЕРЕВОДЧИКОВ</small></span></Link><p>Читаем сами.<br/>Переводим для вас.</p><div><a href={TELEGRAM_URL} target="_blank" rel="noreferrer">Telegram</a><a href={TEAM_URL} target="_blank" rel="noreferrer">RanobeLib</a></div></div><div className="footer-bottom"><span>© {new Date().getFullYear()} Святые Рабы</span><span>Авторы произведений указаны на страницах новелл.</span><span>18+</span></div></footer>}
export function Cover({book,className=''}:{book:Book;className?:string}){return <img className={`${className} cover-${book.id}`} src={book.cover} alt={`Обложка «${book.title}»`} loading="lazy"/>}
export function BookCard({book,saved,progress,list=false}:{book:Book;saved:boolean;progress?:Reading;list?:boolean}){return <article className={`book-card ${list?'list-card':''}`}><div className="book-cover-wrap"><Link href={`/novel/${book.id}`} tabIndex={-1} aria-hidden="true"><Cover book={book}/><span className="cover-shade"/></Link><button className={`save-book ${saved?'is-saved':''}`} aria-label={saved?`Убрать «${book.title}» с полки`:`Сохранить «${book.title}» на полку`} aria-pressed={saved} onClick={()=>toggleShelf(book.id)}>{saved?<Check size={17}/>:<Bookmark size={17}/>}</button>{progress&&<div className="card-progress"><span style={{width:`${Math.min(100,progress.percent)}%`}}/></div>}</div><div className="book-info"><div className="book-genre">{book.genres.includes('Ужасы')?'Ужасы':book.genres.includes('Фэнтези')?'Фэнтези':book.genres[0]||'Новелла'}<span>·</span>{book.translationStatus==='Завершён'?'Перевод завершён':'Перевод идёт'}</div><Link href={`/novel/${book.id}`} className="book-title">{book.title}</Link><p className="book-author">{book.author||book.originalTitle}</p><div className="book-bottom"><span>{book.chapterCount?plural(book.chapterCount):'Скоро в библиотеке'}</span>{progress&&<Link href={`/read/${book.id}/${progress.chapterId}`}>Глава {progress.number}</Link>}</div></div></article>}
function Updates({books,compact=false}:{books:Book[];compact?:boolean}){const sorted=books.filter(b=>b.latestChapter).sort((a,b)=>(b.latestAt||'').localeCompare(a.latestAt||''));return <div className={`updates-list ${compact?'compact':''}`}>{sorted.slice(0,compact?4:14).map(b=><Link key={b.id} href={`/read/${b.id}/${b.latestChapter!.id}`} className="update-row"><Cover book={b}/><div className="update-book"><strong>{b.title}</strong><span>Глава {b.latestChapter!.number}<span className="dot-divider">·</span>{b.latestChapter!.name||'Новая глава'}</span></div><time dateTime={b.latestAt}>{displayDate(b.latestAt)}</time><BookOpen size={19}/></Link>)}</div>}
export default function Library({view,books}:{view:View;books:Book[]}) {
  const {shelf,progress}=useLibraryState();
  const [genre,setGenre]=useState('Все');
  const [sort,setSort]=useState('original');
  const [query,setQuery]=useState('');
  const [list,setList]=useState(false);
  const genres=['Все','Фэнтези','Ужасы','Мистика','Приключения'];
  const filtered=useMemo(()=>{
    const result=books.filter(b=>
      (view!=='shelf'||shelf.includes(b.id))&&
      (genre==='Все'||b.genres.includes(genre))&&
      (b.title+' '+b.author+' '+b.originalTitle).toLowerCase().includes(query.toLowerCase())
    );
    if(sort==='title')result.sort((a,b)=>a.title.localeCompare(b.title,'ru'));
    if(sort==='chapters')result.sort((a,b)=>b.chapterCount-a.chapterCount);
    if(sort==='updated')result.sort((a,b)=>(b.latestAt||'').localeCompare(a.latestAt||''));
    return result;
  },[books,view,shelf,genre,sort,query]);
  const recent=Object.values(progress).sort((a,b)=>b.updatedAt-a.updatedAt).slice(0,3);
  const continueReading=recent.length>0&&(
    <section className="continue-section">
      <div className="section-heading"><h2>Продолжить чтение</h2></div>
      <div className="continue-grid">
        {recent.map(r=>{
          const b=books.find(book=>book.id===r.id);
          return b?(
            <Link href={`/read/${b.id}/${r.chapterId}`} className="continue-card" key={r.id}>
              <Cover book={b}/>
              <div>
                <strong>{b.title}</strong>
                <span>Глава {r.number} · {Math.round(r.percent)}%</span>
                <div className="reading-track"><i style={{width:`${r.percent}%`}}/></div>
              </div>
              <BookOpen size={20}/>
            </Link>
          ):null;
        })}
      </div>
    </section>
  );

  return (
    <div className={`app-shell view-${view}`}>
      <Header books={books} active={view}/>
      <main className="main-container">
        {view==='home'&&(
          <>
            <LibraryHero books={books} progress={progress}/>
            {continueReading}
            <ArchiveCatalog books={books} shelf={shelf} progress={progress}/>
            <section className="recent-section">
              <div className="section-heading">
                <h2>Последние главы</h2>
                <Link href="/updates" className="text-link">Все обновления</Link>
              </div>
              <Updates books={books} compact/>
            </section>
            <TeamSection/>
            <CommunityPanel/>
            <Afterword books={books} progress={progress}/>
          </>
        )}

        {view==='catalog'&&(
          <ArchiveCatalog books={books} shelf={shelf} progress={progress} standalone/>
        )}

        {view==='shelf'&&(
          <>
            <div className="page-heading">
              <p className="eyebrow">ВАША БИБЛИОТЕКА</p>
              <h1>Моя полка</h1>
              <p>Сохранённые новеллы и место, на котором вы остановились.</p>
              <span className="local-note">Полка и прогресс сохраняются на этом устройстве.</span>
            </div>
            {continueReading}
            <section id="library" className="catalog-section">
              <div className="section-heading">
                <div className="heading-with-count"><h2>Сохранённое</h2><span>{shelf.length}</span></div>
                <div className="catalog-controls">
                  <div className="inline-search">
                    <Search size={17}/>
                    <input aria-label="Поиск в каталоге" placeholder="Найти новеллу" value={query} onChange={e=>setQuery(e.target.value)}/>
                    {query&&<button aria-label="Очистить поиск" onClick={()=>setQuery('')}><X size={15}/></button>}
                  </div>
                  <div className="select-wrap">
                    <select aria-label="Порядок новелл" value={sort} onChange={e=>setSort(e.target.value)}>
                      <option value="original">Порядок каталога</option>
                      <option value="updated">По обновлению</option>
                      <option value="title">По названию</option>
                      <option value="chapters">По числу глав</option>
                    </select>
                    <ChevronDown size={15}/>
                  </div>
                  <button className={`icon-button view-toggle ${list?'is-active':''}`} aria-label={list?'Показать сеткой':'Показать списком'} aria-pressed={list} onClick={()=>setList(!list)}>
                    <LibraryBig size={19}/>
                  </button>
                </div>
              </div>
              <div className="genre-tabs" aria-label="Жанры">
                {genres.map(g=>(
                  <button key={g} className={genre===g?'active':''} aria-pressed={genre===g} onClick={()=>setGenre(g)}>
                    {g==='Все'?'Все новеллы':g}
                  </button>
                ))}
              </div>
              <div className={`book-grid ${list?'list-view':''}`}>
                {filtered.map(b=><BookCard key={b.id} book={b} saved={shelf.includes(b.id)} progress={progress[b.id]} list={list}/>)}
              </div>
              {!filtered.length&&(
                <div className="empty-state">
                  <Bookmark size={38} strokeWidth={1}/>
                  <h3>У хороших историй будет своё место</h3>
                  <p>Нажмите на закладку у любой новеллы — она появится на вашей полке.</p>
                  <Link className="button primary" href="/catalog">Выбрать новеллу</Link>
                </div>
              )}
            </section>
          </>
        )}

        {view==='updates'&&(
          <>
            <div className="page-heading">
              <p className="eyebrow">ПРОДОЛЖЕНИЕ СЛЕДУЕТ</p>
              <h1>Свежие страницы.</h1>
              <p>Последняя опубликованная глава каждой нашей ветки.</p>
            </div>
            <Updates books={books}/>
            <p className="source-footnote">Даты публикации и состав веток — из каталога RanobeLib. Новые главы появляются после обновления каталога.</p>
          </>
        )}
        {view==='about'&&<AboutTeam/>}
      </main>
      <Footer/>
    </div>
  );
}
