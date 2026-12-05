import type {Metadata} from 'next';
import {findNovel, summaries} from '@/lib/catalog';
import {SITE_URL} from '@/lib/site';
import {notFound} from 'next/navigation';
import NovelView from '@/app/components/NovelView';

function cleanExcerpt(text: string, limit = 165) {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (!flat) return '';
  return flat.length > limit ? `${flat.slice(0, limit).replace(/\s+\S*$/, '')}…` : flat;
}

export async function generateMetadata({params}: {params: Promise<{id: string}>}): Promise<Metadata> {
  const {id} = await params;
  const book = findNovel(id);
  if (!book) return {title: 'Новелла'};

  const summary = cleanExcerpt(book.description);
  const description = summary
    ? `${book.title}${book.originalTitle ? ` (${book.originalTitle})` : ''} — читать перевод от «${book.sourceCredit}» онлайн (${book.chapterCount} глав). ${summary}`
    : `Читать новеллу «${book.title}» на русском языке в переводе команды «${book.sourceCredit}».`;

  return {
    title: `${book.title} — читать онлайн на русском`,
    description,
    keywords: [
      book.title,
      `${book.title} читать`,
      `${book.title} перевод`,
      `${book.title} Святые Рабы`,
      ...(book.originalTitle ? [book.originalTitle] : []),
      ...(book.author ? [book.author] : []),
      ...book.genres.slice(0, 5),
    ],
    alternates: {canonical: `/novel/${book.id}`},
    openGraph: {
      title: `${book.title} · перевод «${book.sourceCredit}»`,
      description,
      url: `${SITE_URL}/novel/${book.id}`,
      type: 'book',
      images: [{url: book.cover, alt: `Обложка «${book.title}»`}],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${book.title} · Святые Рабы`,
      description,
      images: [book.cover],
    },
  };
}

export default async function Page({params}: {params: Promise<{id: string}>}) {
  const {id} = await params;
  const book = findNovel(id);
  if (!book) notFound();

  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Book',
    name: book.title,
    ...(book.originalTitle ? {alternateName: book.originalTitle} : {}),
    ...(book.author ? {author: {'@type': 'Person', name: book.author}} : {}),
    translator: {'@type': 'Organization', name: book.sourceCredit},
    inLanguage: 'ru-RU',
    genre: book.genres,
    description: cleanExcerpt(book.description, 320),
    image: `${SITE_URL}${book.cover}`,
    url: `${SITE_URL}/novel/${book.id}`,
    numberOfPages: book.chapterCount,
  }).replace(/</g, '\\u003c');

  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html: jsonLd}}/>
    <NovelView book={book} books={summaries}/>
  </>;
}
