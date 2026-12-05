import type {Metadata} from 'next';
import Library from '../components/Library';
import {summaries} from '@/lib/catalog';

export const metadata: Metadata = {
  title: 'О команде переводчиков',
  description: 'Участники команды «Святые Рабы»: переводчики, редакторы и заливщики. Контакты, Telegram и профиль на RanobeLib.',
  alternates: {canonical: '/about'},
};

export default function Page() {
  return <Library view="about" books={summaries}/>;
}
