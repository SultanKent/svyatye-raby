import Library from '../components/Library';
import {summaries} from '@/lib/catalog';
export const metadata={title:'Моя полка'};
export default function Page(){return <Library view="shelf" books={summaries}/>;}
