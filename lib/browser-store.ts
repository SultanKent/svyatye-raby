"use client";
import type {Reading,ReaderSettings} from './types';
export function readStore<T>(key:string,fallback:T):T{try{const v=localStorage.getItem('sr:'+key);return v?JSON.parse(v):fallback;}catch{return fallback;}}
export function writeStore(key:string,value:unknown){try{localStorage.setItem('sr:'+key,JSON.stringify(value));window.dispatchEvent(new Event('sr:change'));}catch{}}
export const defaultSettings:ReaderSettings={theme:'paper',font:'serif',size:20,line:1.8,width:700,align:'left'};
export function getProgress():Record<string,Reading>{return readStore('progress',{});}
export function saveProgress(progress:Reading){writeStore('progress',{...getProgress(),[progress.id]:progress});}
export function getShelf():string[]{return readStore('shelf',[]);}
export function toggleShelf(id:string){const ids=getShelf();const next=ids.includes(id)?ids.filter(i=>i!==id):[...ids,id];writeStore('shelf',next);return next;}
export function plural(n:number,forms:string[]=['глава','главы','глав']){const a=n%100,b=n%10;return `${n.toLocaleString('ru-RU')} ${a>10&&a<20?forms[2]:b===1?forms[0]:b>=2&&b<=4?forms[1]:forms[2]}`;}
export function displayDate(s?:string|null){return s?new Date(s).toLocaleDateString('ru-RU',{day:'numeric',month:'short'}):'';}
