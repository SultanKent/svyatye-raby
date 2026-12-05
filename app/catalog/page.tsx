import type {Metadata} from 'next';
import Library from '../components/Library';
import {summaries} from '@/lib/catalog';

export const metadata: Metadata = {
  title: 'Все переводы новелл',
  description: 'Каталог всех 14 новелл в переводе команды «Святые Рабы»: фэнтези, культивация, мистика, ужасы, психология и детектив.',
  alternates: {canonical: '/catalog'},
};

export default function Page() {
  return <Library view="catalog" books={summaries}/>;
}
