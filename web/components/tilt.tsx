"use client";

// A card that leans toward the pointer. Touch and reduced motion keep the
// highlight (CSS :hover) but never tilt.
import { type PointerEvent, type ReactNode, type CSSProperties } from "react";

const MAX_DEGREES = 6;

function move(e: PointerEvent<HTMLDivElement>) {
  if (e.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const card = e.currentTarget;
  const r = card.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width - 0.5;
  const y = (e.clientY - r.top) / r.height - 0.5;
  card.style.transform = `perspective(900px) rotateX(${(-y * MAX_DEGREES).toFixed(2)}deg) rotateY(${(x * MAX_DEGREES).toFixed(2)}deg) translateY(-4px)`;
}

function leave(e: PointerEvent<HTMLDivElement>) {
  e.currentTarget.style.transform = "";
}

export function Tilt({ className = "", style, children }: { className?: string; style?: CSSProperties; children: ReactNode }) {
  return (
    <div className={`card tilt ${className}`} style={style} onPointerMove={move} onPointerLeave={leave}>
      {children}
    </div>
  );
}
