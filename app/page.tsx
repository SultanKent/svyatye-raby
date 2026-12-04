import Library from './components/Library';
import { summaries } from '@/lib/catalog';
export default function Home() { return <Library view="home" books={summaries} />; }
