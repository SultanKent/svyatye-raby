import Library from '../components/Library';
import {summaries} from '@/lib/catalog';
export const metadata={title:'Все переводы'};
export default function Page(){return <Library view="catalog" books={summaries}/>;}
