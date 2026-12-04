import type {CSSProperties, ReactNode} from 'react';
import atmospheres from '@/data/atmospheres.json';

/** РЈРіР»РѕРІРѕР№ РѕСЂРЅР°РјРµРЅС‚ СЂР°РјРєРё: РґРІРѕР№РЅРѕР№ СѓРіРѕР»РѕРє Рё СЂРѕРјР±. */
export function Corner({className}: {className: string}) {
  return <svg className={`mc-corner ${className}`} viewBox="0 0 44 44" fill="none" aria-hidden="true">
    <path d="M1 43V1h42" stroke="currentColor" strokeWidth="1.2"/>
    <path d="M7 37V7h30" stroke="currentColor" strokeWidth=".8" opacity=".55"/>
    <rect x="-3.2" y="-3.2" width="6.4" height="6.4" transform="translate(7 7) rotate(45)" fill="currentColor"/>
  </svg>;
}

export function Corners() {
  return <><Corner className="tl"/><Corner className="tr"/><Corner className="bl"/><Corner className="br"/></>;
}

export function bookAccent(id: string) {
  return atmospheres[id as keyof typeof atmospheres]?.accent || '#b06d77';
}

/** Р Р°РјРєР° РІРѕРєСЂСѓРі РѕР±Р»РѕР¶РєРё: С†РІРµС‚ Р±РµСЂС‘С‚СЃСЏ РёР· Р°С‚РјРѕСЃС„РµСЂС‹ РєРЅРёРіРё. */
export function Frame({children, accent, className = '', small = false}: {children: ReactNode; accent: string; className?: string; small?: boolean}) {
  return <span className={`frame${small ? ' frame-small' : ''} ${className}`.trim()} style={{'--f-accent': accent} as CSSProperties}>
    {!small && <Corners/>}
    <span className="frame-pic">{children}</span>
  </span>;
}

/** Уменьшенная копия обложки для мелких мест (стена, списки, размытые фоны). */
export function thumb(src: string) {
  return src.replace('/covers/', '/covers/thumb/');
}

