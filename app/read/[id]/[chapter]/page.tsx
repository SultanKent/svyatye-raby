import type {Metadata} from 'next';
import {findNovel} from '@/lib/catalog';
import {notFound} from 'next/navigation';
import Reader from '@/app/components/Reader';

export async function generateMetadata({params}: {params: Promise<{id: string; chapter: string}>}): Promise<Metadata> {
  const {id, chapter} = await params;
  const book = findNovel(id);
  const current = book?.chapters.find(c => c.id === chapter);
  if (!book || !current) return {title: 'Чтение'};
  const chapterTitle = current.name ? `Глава ${current.number}: ${current.name}` : `Глава ${current.number}`;
  return {
    title: `${chapterTitle} — ${book.title}`,
    description: `Читать «${book.title}», ${chapterTitle.toLocaleLowerCase('ru-RU')} в переводе «${book.sourceCredit}» онлайн.`,
    alternates: {canonical: `/read/${book.id}/${current.id}`},
  };
}

export default async function Page({params}: {params: Promise<{id: string; chapter: string}>}) {
  const {id, chapter} = await params;
  const book = findNovel(id);
  if (!book || !book.chapters.some(c => c.id === chapter)) notFound();
  return <Reader book={book} chapterId={chapter}/>;
}
