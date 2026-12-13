import {
  forwardRef,
  type InputHTMLAttributes,
} from 'react';

import { cn } from '../../utils/cn';

interface InputProps
  extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

export const Input = forwardRef<
  HTMLInputElement,
  InputProps
>(function Input(
  {
    invalid = false,
    className,
    ...props
  },
  ref
) {
  return (
    <input
      {...props}
      ref={ref}
      aria-invalid={
        invalid || props['aria-invalid']
      }
      className={cn(
        'h-10 w-full rounded-input border bg-background px-3 text-sm placeholder:text-muted disabled:opacity-50',
        invalid && 'border-danger',
        className
      )}
    />
  );
});