import {env} from 'cloudflare:workers';
import {findNovel} from '@/lib/catalog';
import seeded from '@/data/seeded.json';
import {verifyChapter,chapterSourceUrl,type ChapterContent} from '@/lib/verify-chapter';
export const dynamic='force-dynamic';
const seeds=seeded as unknown as Record<string,ChapterContent>;
const memory=new Map<string,ChapterContent>();
function json(data:unknown,status=200){return Response.json(data,{status,headers:{'Cache-Control':status===200?'private, max-age=3600':'no-store','X-Content-Type-Options':'nosniff'}});}
export async function GET(_request:Request,{params}:{params:Promise<{id:string;chapter:string}>}){
 const {id,chapter:chapterId}=await params;const book=findNovel(id);const chapter=book?.chapters.find(c=>c.id===chapterId);
 if(!book||!chapter)return json({error:'Такой главы нет в нашей библиотеке.'},404);
 if(!chapter.readable)return json({error:'Эта глава пока не опубликована в открытом доступе.'},403);
 const key=`translations/v2/${book.sourceId}/${chapterId}.json`;
 const preload=seeds[chapterId];if(preload&&preload.novelId===book.sourceId)return json(preload);
 const inMemory=memory.get(key);if(inMemory&&Date.now()-(inMemory.cachedAt||0)<86400000)return json(inMemory);
 let bucket:R2Bucket|undefined;
 try{bucket=(env as unknown as {BUCKET?:R2Bucket}).BUCKET;const object=await bucket?.get(key);if(object){const cached=await object.json<ChapterContent>();if(cached.novelId===book.sourceId&&cached.chapterId===chapterId&&Date.now()-(cached.cachedAt||0)<86400000){if(memory.size>40)memory.clear();memory.set(key,cached);return json(cached);}}}catch{/* A cache miss never blocks a public chapter. */}
 try{
  const response=await fetch(chapterSourceUrl(book,chapter),{headers:{'Site-Id':'3','Accept':'application/json'},signal:AbortSignal.timeout(20000)});
  if(!response.ok)return json({error:response.status===404?'Глава временно отсутствует у источника. Попробуйте другую главу.':'Источник временно не отдаёт главу. Попробуйте ещё раз немного позже.'},503);
  const payload=await response.json() as {data?:Record<string,unknown>};let result:ChapterContent;
  try{result=verifyChapter(book,chapter,payload.data);}catch(error){return json({error:error instanceof Error?error.message:'Версию главы нужно проверить.'},409);}
  if(memory.size>40)memory.clear();memory.set(key,result);
  try{await bucket?.put(key,JSON.stringify(result),{httpMetadata:{contentType:'application/json'}});}catch{/* Reading remains available if cache storage is temporarily unavailable. */}
  return json(result);
 }catch(error){console.error('chapter-fetch-failed',error instanceof Error?error.message:String(error));return json({error:'Не удалось связаться с источником текста. Попробуйте позже.'},503);}
}
