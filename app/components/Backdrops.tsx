'use client';

import {useEffect, useRef} from 'react';
import type {CSSProperties} from 'react';
import type {Book} from '@/lib/types';
import {thumb} from './Frame';

/* ==================================================================
   Фоны: стена обложек (главная, обновления, полка) и пепел (команда).
   Каждый сам следит за prefers-reduced-motion и кнопкой «пауза».
   ================================================================== */

function useReducedMotion() {
  const ref = useRef(false);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    ref.current = query.matches;
    const onChange = () => (ref.current = query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return ref;
}

/** Плавно ведёт CSS-переменные --mx/--my (в px) за курсором; на тач-экранах — медленно блуждает. */
function usePointerLight(host: React.RefObject<HTMLElement | null>, paused: boolean) {
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fine = window.matchMedia('(pointer:fine)').matches;
    let frame = 0;
    let x = element.clientWidth * .5, y = element.clientHeight * .45, tx = x, ty = y;
    let pointerSeen = false;
    const start = performance.now();
    const set = () => {
      element.style.setProperty('--mx', `${x.toFixed(1)}px`);
      element.style.setProperty('--my', `${y.toFixed(1)}px`);
      element.style.setProperty('--px', ((x / Math.max(1, element.clientWidth)) - .5).toFixed(3));
      element.style.setProperty('--py', ((y / Math.max(1, element.clientHeight)) - .5).toFixed(3));
    };
    set();
    if (reduce || paused) return;
    const tick = (now: number) => {
      if (!pointerSeen) {
        const t = (now - start) / 1000;
        tx = element.clientWidth * (.5 + Math.sin(t * .23) * .3);
        ty = element.clientHeight * (.45 + Math.sin(t * .31 + 1) * .22);
      }
      x += (tx - x) * .08;
      y += (ty - y) * .08;
      set();
      frame = requestAnimationFrame(tick);
    };
    const move = (event: PointerEvent) => {
      if (!fine) return;
      const rect = element.getBoundingClientRect();
      pointerSeen = true;
      tx = event.clientX - rect.left;
      ty = event.clientY - rect.top;
    };
    const leave = () => (pointerSeen = false);
    frame = requestAnimationFrame(tick);
    element.addEventListener('pointermove', move);
    element.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(frame);
      element.removeEventListener('pointermove', move);
      element.removeEventListener('pointerleave', leave);
    };
  }, [host, paused]);
}

/* ------------------------------------------------------------------
   1. Обложки — колонны обложек едут вверх и вниз, всё в тени,
      а вокруг курсора тень расступается.
   ------------------------------------------------------------------ */
export function CoverWall({books, paused, host}: {books: Book[]; paused: boolean; host: React.RefObject<HTMLElement | null>}) {
  usePointerLight(host, paused);
  const columns = 8;
  return <div className={`bd-covers${paused ? ' is-paused' : ''}`} aria-hidden="true">
    <div className="bd-covers-grid">
      {Array.from({length: columns}, (_, column) => {
        const list = Array.from({length: 6}, (_, i) => books[(column * 3 + i * 5) % books.length]);
        return <div className="bd-covers-col" key={column} style={{'--dur': `${70 + (column % 3) * 18}s`, '--dir': column % 2 ? 'reverse' : 'normal'} as CSSProperties}>
          {[...list, ...list].map((book, i) => <img key={i} src={thumb(book.cover)} alt="" loading={i < 6 ? 'eager' : 'lazy'} decoding="async" className={book.id === 'sin' ? 'cover-sin' : undefined}/>)}
        </div>;
      })}
    </div>
    <div className="bd-covers-shade"/>
    <div className="bd-grain"/>
  </div>;
}

/* ------------------------------------------------------------------
   2. Пепел — canvas с частицами пепла и редкими углями.
   ------------------------------------------------------------------ */
type Particle = {x: number; y: number; r: number; vy: number; vx: number; phase: number; ember: boolean; alpha: number};

export function Embers({paused}: {paused: boolean}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d');
    if (!element || !context) return;
    let width = 0, height = 0, frame = 0, visible = true;
    let particles: Particle[] = [];
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const mouse = {x: -9999, y: -9999};

    // Заготовка свечения угля — рисуем один раз, потом копируем.
    const glow = document.createElement('canvas');
    glow.width = glow.height = 64;
    const g = glow.getContext('2d')!;
    const gradient = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(255,170,120,1)');
    gradient.addColorStop(.18, 'rgba(230,90,60,.85)');
    gradient.addColorStop(.5, 'rgba(160,40,30,.25)');
    gradient.addColorStop(1, 'rgba(120,20,15,0)');
    g.fillStyle = gradient;
    g.fillRect(0, 0, 64, 64);

    const spawn = (anywhere: boolean): Particle => {
      const ember = Math.random() < .22;
      return {
        x: Math.random() * width,
        y: anywhere ? Math.random() * height : height + 20,
        r: ember ? 1.6 + Math.random() * 2.4 : .6 + Math.random() * 1.8,
        vy: -(ember ? .35 + Math.random() * .7 : .15 + Math.random() * .45),
        vx: (Math.random() - .5) * .15,
        phase: Math.random() * Math.PI * 2,
        ember,
        alpha: ember ? .7 + Math.random() * .3 : .22 + Math.random() * .4,
      };
    };
    const resize = () => {
      width = element.clientWidth;
      height = element.clientHeight;
      element.width = width * dpr;
      element.height = height * dpr;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(420, width * height / 3800));
      particles = Array.from({length: count}, () => spawn(true));
    };
    const draw = (t: number) => {
      context.clearRect(0, 0, width, height);
      for (const p of particles) {
        if (!pausedRef.current && !reduce.current) {
          p.phase += .01;
          p.x += p.vx + Math.sin(p.phase + t * .0004) * .25;
          p.y += p.vy;
          const dx = p.x - mouse.x, dy = p.y - mouse.y, d2 = dx * dx + dy * dy;
          if (d2 < 14000) {
            const f = (1 - d2 / 14000) * 1.6;
            p.x += dx / Math.sqrt(d2 + 1) * f;
            p.y += dy / Math.sqrt(d2 + 1) * f;
          }
          if (p.y < -30 || p.x < -30 || p.x > width + 30) Object.assign(p, spawn(false));
        }
        // Ближе к верху частицы гаснут.
        const fade = Math.min(1, p.y / (height * .25));
        if (p.ember) {
          const flicker = .75 + Math.sin(p.phase * 6) * .25;
          context.globalAlpha = p.alpha * fade * flicker;
          const s = p.r * 11;
          context.drawImage(glow, p.x - s / 2, p.y - s / 2, s, s);
        } else {
          context.globalAlpha = p.alpha * fade;
          context.fillStyle = '#d8cdb8';
          context.beginPath();
          context.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          context.fill();
        }
      }
      context.globalAlpha = 1;
    };
    const loop = (t: number) => {
      draw(t);
      frame = visible && !reduce.current ? requestAnimationFrame(loop) : 0;
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !frame) frame = requestAnimationFrame(loop);
    });
    const onMove = (event: PointerEvent) => {
      const rect = element.getBoundingClientRect();
      mouse.x = event.clientX - rect.left;
      mouse.y = event.clientY - rect.top;
    };
    const onLeave = () => {
      mouse.x = mouse.y = -9999;
    };
    resize();
    draw(0);
    observer.observe(element);
    frame = requestAnimationFrame(loop);
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove);
    document.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, [reduce]);

  return <div className="bd-embers" aria-hidden="true">
    <div className="bd-smoke bd-smoke-1"/>
    <div className="bd-smoke bd-smoke-2"/>
    <canvas ref={canvas}/>
    <div className="bd-embers-glow"/>
    <div className="bd-grain"/>
  </div>;
}
