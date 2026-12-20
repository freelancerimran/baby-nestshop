'use client';
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

export function Lightbox({ images, start = 0, onClose }: { images: string[]; start?: number; onClose: () => void }) {
  const [i, setI] = useState(start);
  const n = images.length;
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
      if (e.key === 'ArrowRight') setI((x) => (x + 1) % n);
      if (e.key === 'ArrowLeft') setI((x) => (x - 1 + n) % n);
    };
    window.addEventListener('keydown', k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = prev; };
  }, [n]);
  if (!n) return null;
  return (
    <div className="fixed inset-0 z-[70] flex animate-fadeIn items-center justify-center bg-ink-900/90 p-4" role="dialog" aria-modal="true" onClick={onClose}>
      <button className="absolute right-4 top-4 rounded-full bg-white/10 p-2.5 text-white hover:bg-white/20" aria-label="Close" onClick={onClose}><X size={22} /></button>
      {n > 1 && <button className="absolute left-3 rounded-full bg-white/10 p-3 text-white hover:bg-white/20" aria-label="Previous" onClick={(e) => { e.stopPropagation(); setI((x) => (x - 1 + n) % n); }}><ChevronLeft size={24} /></button>}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={images[i]} alt="" className="max-h-[90vh] max-w-full rounded-xl object-contain" onClick={(e) => e.stopPropagation()} />
      {n > 1 && <button className="absolute right-3 rounded-full bg-white/10 p-3 text-white hover:bg-white/20" aria-label="Next" onClick={(e) => { e.stopPropagation(); setI((x) => (x + 1) % n); }}><ChevronRight size={24} /></button>}
      {n > 1 && <span className="absolute bottom-4 rounded-full bg-white/10 px-3 py-1 text-xs text-white tnum">{i + 1} / {n}</span>}
    </div>
  );
}
