import {findNovel,summaries} from '@/lib/catalog';
import {notFound} from 'next/navigation';
import NovelView from '@/app/components/NovelView';
export async function generateMetadata({params}:{params:Promise<{id:string}>}){const {id}=await params;return {title:findNovel(id)?.title||'Новелла'};}
export default async function Page({params}:{params:Promise<{id:string}>}){const {id}=await params;const book=findNovel(id);if(!book)notFound();return <NovelView book={book} books={summaries}/>;}
