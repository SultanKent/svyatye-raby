'use client';
import type {Novel,Chapter} from './types';
import {verifyChapter,chapterSourceUrl,type ChapterContent} from './verify-chapter';
const CACHE='svyatye-raby-chapters-v2';
async function cachedChapter(book:Novel,chapter:Chapter){try{const cache=await caches.open(CACHE);const match=await cache.match(`/__chapter-cache/${book.id}/${chapter.id}`);if(match){const data=await match.json() as ChapterContent;if(data.novelId===book.sourceId&&data.chapterId===chapter.id&&data.content?.type==='doc'&&Date.now()-(data.cachedAt||0)<86400000)return data;}}catch{}return null;}
async function rememberChapter(book:Novel,chapter:Chapter,data:ChapterContent){try{const cache=await caches.open(CACHE);await cache.put(`/__chapter-cache/${book.id}/${chapter.id}`,new Response(JSON.stringify({...data,cachedAt:Date.now()}),{headers:{'Content-Type':'application/json'}}));const entries=await cache.keys();for(const entry of entries.slice(0,Math.max(0,entries.length-60)))await cache.delete(entry);}catch{}}
/** Prefer our own copy. The source also explicitly supports anonymous browser CORS. */
export async function loadChapter(book:Novel,chapter:Chapter,signal:AbortSignal):Promise<ChapterContent>{
 const cached=await cachedChapter(book,chapter);if(signal.aborted)throw new DOMException('Aborted','AbortError');if(cached)return cached;
 const localController=new AbortController();const sourceController=new AbortController();
 let timer:ReturnType<typeof setTimeout>|undefined;let sourceStarted=false;let sourceResolve:(data:ChapterContent)=>void;let sourceReject:(error:unknown)=>void;
 const sourcePromise=new Promise<ChapterContent>((resolve,reject)=>{sourceResolve=resolve;sourceReject=reject;});
 const startSource=async()=>{if(sourceStarted||signal.aborted)return;sourceStarted=true;try{const response=await fetch(chapterSourceUrl(book,chapter),{mode:'cors',credentials:'omit',headers:{'Accept':'application/json'},signal:sourceController.signal});if(!response.ok)throw new Error('Источник временно не отдаёт главу. Попробуйте немного позже.');const result=await response.json() as {data?:Record<string,unknown>};sourceResolve(verifyChapter(book,chapter,result.data));}catch(error){sourceReject(error);}};
 const abort=()=>{clearTimeout(timer);localController.abort();sourceController.abort();sourceReject(new DOMException('Aborted','AbortError'));};
 if(signal.aborted)throw new DOMException('Aborted','AbortError');signal.addEventListener('abort',abort,{once:true});
 const localPromise=fetch(`/api/read/${book.id}/${chapter.id}`,{signal:localController.signal}).then(async response=>{const data=await response.json() as ChapterContent&{error?:string};if(!response.ok){void startSource();throw new Error(data.error||'Глава не загрузилась.');}return data;}).catch(error=>{if(!signal.aborted)void startSource();throw error;});
 timer=setTimeout(()=>void startSource(),1200);
 const deadline=setTimeout(()=>{sourceController.abort();sourceReject(new Error('Источник отвечает слишком долго. Попробуйте ещё раз немного позже.'));},35000);
 try{const data=await Promise.any([localPromise,sourcePromise]);if(signal.aborted)throw new DOMException('Aborted','AbortError');void rememberChapter(book,chapter,data);return data;}
 catch(error){if(signal.aborted)throw new DOMException('Aborted','AbortError');if(error instanceof AggregateError){const last=error.errors.at(-1);throw new Error(last instanceof Error?last.message:'Глава временно не загрузилась. Попробуйте позже.');}throw error;}
 finally{clearTimeout(timer);clearTimeout(deadline);signal.removeEventListener('abort',abort);localController.abort();sourceController.abort();}
}
