import raw from '@/data/catalog.json';
import type {Novel,Book} from './types';
export const novels=raw as Novel[];
export function findNovel(id:string){return novels.find(n=>n.id===id);}
export const summaries:Book[]=novels.map(({chapters,...book})=>({...book,firstChapter:chapters.find(c=>c.readable&&!/иллюстрац/i.test(c.name))||chapters.find(c=>c.readable),latestChapter:[...chapters].filter(c=>c.readable).sort((a,b)=>(b.publishedAt||'').localeCompare(a.publishedAt||''))[0],latestAt:chapters.map(c=>c.publishedAt||'').sort().at(-1)}));
