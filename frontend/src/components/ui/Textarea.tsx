import {
  forwardRef,
  type TextareaHTMLAttributes,
} from 'react';

import { cn } from '../../utils/cn';

interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaProps
>(function Textarea(
  {
    invalid = false,
    className,
    rows = 4,
    ...props
  },
  ref
) {
  return (
    <textarea
      {...props}
      ref={ref}
      rows={rows}
      aria-invalid={
        invalid || props['aria-invalid']
      }
      className={cn(
        'w-full resize-y rounded-input border bg-background p-3 text-sm disabled:opacity-50',
        invalid && 'border-danger',
        className
      )}
    />
  );
});