import type {Novel,Chapter,DocNode} from './types';
import {normalizeDocument} from './normalize-document';
export type ChapterContent={content:DocNode;novelId:number;chapterId:string;sourceUrl:string;cachedAt?:number};
export function chapterSourceUrl(book:Novel,chapter:Chapter){const query=new URLSearchParams({number:chapter.number,volume:chapter.volume});if(chapter.branchId!==null)query.set('branch_id',String(chapter.branchId));return `https://api.lib.social/api/manga/${book.slug}/chapter?${query}`;}
/** Exact version and ownership checks apply to both supported API transports. */
export function verifyChapter(book:Novel,chapter:Chapter,data:Record<string,any>|undefined):ChapterContent{
 if(!data||String(data.id)!==chapter.id||data.manga_id!==book.sourceId||(data.branch_id??null)!==chapter.branchId)throw new Error('Источник вернул другую версию главы. Загрузка остановлена, чтобы не смешивать переводы.');
 const teams=Array.isArray(data.teams)?data.teams.map((t:{id:number})=>t.id):[];
 const explicit=teams.includes(68189);
 const documentedAdmin=book.sourceId===274974&&chapter.attributionMethod==='team_admin_uploader'&&chapter.uploaderId===11190254&&teams.every((id:number)=>id===0||id===null);
 const ownerConfirmed=book.sourceId===264421&&chapter.attributionMethod==='owner_confirmed'&&chapter.ownerConfirmation==='2026-12-05, both translations ours'&&chapter.uploaderId===11639185&&teams.length===1&&teams[0]===68660;
 if(!explicit&&!documentedAdmin&&!ownerConfirmed)throw new Error('Принадлежность этой версии перевода изменилась. Главу нужно проверить перед переносом.');
 if(data.expired_type!==0||data.restricted_view?.is_open===false||data.bundle?.is_open===false||(data.publish_at&&new Date(data.publish_at).getTime()>Date.now()))throw new Error('Глава пока не доступна для открытого чтения.');
 let content=data.content;if(typeof content==='string'){try{content=JSON.parse(content);}catch{throw new Error('Источник вернул неподдерживаемый формат главы.');}}
 if(!content||content.type!=='doc'||!Array.isArray(content.content))throw new Error('У этой главы пока нет доступного текста.');
 return {content:normalizeDocument(content,data.attachments||[]),novelId:book.sourceId,chapterId:chapter.id,sourceUrl:chapter.sourceUrl,cachedAt:Date.now()};
}
