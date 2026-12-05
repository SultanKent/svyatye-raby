import type {Metadata} from 'next';
import Library from '../components/Library';
import {summaries} from '@/lib/catalog';

export const metadata: Metadata = {
  title: 'Свежие главы и обновления',
  description: 'Последние вышедшие главы переводов команды «Святые Рабы» — следите за обновлениями любимых новелл.',
  alternates: {canonical: '/updates'},
};

export default function Page() {
  return <Library view="updates" books={summaries}/>;
}
