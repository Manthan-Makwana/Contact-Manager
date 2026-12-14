import { cn } from '@/lib/format';

interface CategoryBadgeProps {
  category: string;
  className?: string;
}

export function CategoryBadge({ category, className }: CategoryBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-[6px] border border-[#E4E4E7] bg-[#F9FAFB] px-2 py-0.5 text-[12px] font-medium text-[#52525B] leading-4 whitespace-nowrap',
        className
      )}
    >
      {category || 'Other'}
    </span>
  );
}
