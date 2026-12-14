import { useState } from 'react';
import { cn, getAvatarTone, getInitials } from '@/lib/format';

interface AvatarProps {
  firstName: string;
  lastName: string;
  avatarUrl?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'h-8 w-8 text-[12px]',
  md: 'h-9 w-9 text-[12px]',
  lg: 'h-12 w-12 text-[15px]',
  xl: 'h-14 w-14 text-[16px]',
};

export function Avatar({
  firstName,
  lastName,
  avatarUrl,
  size = 'md',
  className,
}: AvatarProps) {
  const [imgError, setImgError] = useState(false);
  const initials = getInitials(firstName, lastName);
  const tone = getAvatarTone(`${firstName}${lastName}`);

  if (avatarUrl && !imgError) {
    return (
      <img
        src={avatarUrl}
        alt={`${firstName} ${lastName}`}
        onError={() => setImgError(true)}
        className={cn(
          'shrink-0 rounded-full border border-[#E4E4E7] object-cover select-none',
          SIZE_CLASSES[size],
          className
        )}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full border font-medium select-none',
        SIZE_CLASSES[size],
        tone,
        className
      )}
    >
      {initials}
    </div>
  );
}
