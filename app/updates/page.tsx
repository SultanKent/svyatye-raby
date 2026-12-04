import Library from '../components/Library';
import {summaries} from '@/lib/catalog';
export const metadata={title:'Обновления'};
export default function Page(){return <Library view="updates" books={summaries}/>;}
