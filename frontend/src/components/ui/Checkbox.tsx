import {
  forwardRef,
  type InputHTMLAttributes,
} from 'react';

import { cn } from '../../utils/cn';

interface CheckboxProps
  extends Omit<
    InputHTMLAttributes<HTMLInputElement>,
    'type'
  > {
  label: string;
}

export const Checkbox = forwardRef<
  HTMLInputElement,
  CheckboxProps
>(function Checkbox(
  { label, className, ...props },
  ref
) {
  return (
    <label className="inline-flex items-center gap-2 text-sm">
      <input
        {...props}
        ref={ref}
        type="checkbox"
        className={cn(
          'size-4 rounded accent-primary-600',
          className
        )}
      />

      <span>{label}</span>
    </label>
  );
});