import {findNovel} from '@/lib/catalog';
import {notFound} from 'next/navigation';
import Reader from '@/app/components/Reader';
export async function generateMetadata({params}:{params:Promise<{id:string,chapter:string}>}){const {id,chapter}=await params;const book=findNovel(id);const current=book?.chapters.find(c=>c.id===chapter);return {title:current?`Глава ${current.number} — ${book?.title}`:'Чтение'};}
export default async function Page({params}:{params:Promise<{id:string,chapter:string}>}){const {id,chapter}=await params;const book=findNovel(id);if(!book||!book.chapters.some(c=>c.id===chapter))notFound();return <Reader book={book} chapterId={chapter}/>;}
