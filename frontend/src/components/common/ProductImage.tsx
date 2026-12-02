import { Package } from 'lucide-react';
import { cn } from '@/lib/utils';

// Deterministic pastel tile used as a product image placeholder.
// Earthy hues matching the Qbitslabs luxury palette.
const hues = [145, 35, 25, 80, 160, 45, 170, 30];

export function ProductImage({ name, className }: { name: string; className?: string }) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  const hue = hues[hash % hues.length];
  return (
    <div
      className={cn('flex items-center justify-center rounded-md bg-muted', className)}
      style={{ backgroundColor: `hsl(${hue} 45% 92%)` }}
      aria-hidden
    >
      <Package className="h-1/2 w-1/2" style={{ color: `hsl(${hue} 40% 45%)` }} />
    </div>
  );
}
