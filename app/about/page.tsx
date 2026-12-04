import Library from '../components/Library';
import {summaries} from '@/lib/catalog';
export const metadata={title:'О команде'};
export default function Page(){return <Library view="about" books={summaries}/>;}
