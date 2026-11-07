import { useId } from 'react';

export function DrawingDimension({ x1, y1, x2, y2, label, fontSize = 16, offset = 18 }: { x1: number; y1: number; x2: number; y2: number; label: string; fontSize?: number; offset?: number }) {
  const id = useId().replace(/:/g, '');
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const degrees = angle * 180 / Math.PI;
  const rotation = degrees > 90 ? degrees - 180 : degrees < -90 ? degrees + 180 : degrees;
  const tx = (x1 + x2) / 2 - Math.sin(angle) * offset;
  const ty = (y1 + y2) / 2 + Math.cos(angle) * offset;
  return <g>
    <defs><marker id={id} viewBox="0 0 8 8" refX="4" refY="4" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 L8 4 L0 8Z" className="fill-primary" /></marker></defs>
    <line x1={x1} y1={y1} x2={x2} y2={y2} className="stroke-primary" strokeWidth={fontSize / 12} markerStart={`url(#${id})`} markerEnd={`url(#${id})`} />
    {[{ x: x1, y: y1 }, { x: x2, y: y2 }].map((p, i) => <line key={i} x1={p.x - Math.sin(angle) * 5 * fontSize / 16} y1={p.y + Math.cos(angle) * 5 * fontSize / 16} x2={p.x + Math.sin(angle) * 5 * fontSize / 16} y2={p.y - Math.cos(angle) * 5 * fontSize / 16} className="stroke-primary" strokeWidth={fontSize / 16} />)}
    <text x={tx} y={ty} textAnchor="middle" dominantBaseline="middle" direction="rtl" unicodeBidi="plaintext" className="fill-primary" fontSize={fontSize} fontWeight={700} transform={`rotate(${rotation} ${tx} ${ty})`}>{label}</text>
  </g>;
}