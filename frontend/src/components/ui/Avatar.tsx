import { useState } from 'react';
import { cn } from '../../utils/cn';

interface AvatarProps {
  name: string;
  src?: string;
  className?: string;
}

export function Avatar({
  name,
  src,
  className,
}: AvatarProps) {
  const [failedSrc, setFailedSrc] =
    useState<string | null>(null);

  const initials = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

  return (
    <div
      className={cn(
        'flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-100 font-semibold text-primary-700',
        className
      )}
    >
      {src && failedSrc !== src ? (
        <img
          src={src}
          alt={name}
          onError={() => setFailedSrc(src)}
          className="size-full object-cover"
        />
      ) : (
        <span aria-label={name}>
          {initials || '?'}
        </span>
      )}
    </div>
  );
}