import type {Metadata} from 'next';
import Library from '../components/Library';
import {summaries} from '@/lib/catalog';

export const metadata: Metadata = {
  title: 'Моя полка',
  description: 'Сохранённые новеллы и закладки чтения.',
  alternates: {canonical: '/shelf'},
  robots: {index: false, follow: true},
};

export default function Page() {
  return <Library view="shelf" books={summaries}/>;
}
