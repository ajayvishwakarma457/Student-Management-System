import {
  forwardRef,
  type SelectHTMLAttributes,
} from 'react';

import { cn } from '../../utils/cn';

export interface SelectOption {
  label: string;
  value: string;
  disabled?: boolean;
}

interface SelectProps
  extends SelectHTMLAttributes<HTMLSelectElement> {
  options: readonly SelectOption[];
  placeholder?: string;
  invalid?: boolean;
}

export const Select = forwardRef<
  HTMLSelectElement,
  SelectProps
>(function Select(
  {
    options,
    placeholder,
    invalid = false,
    className,
    ...props
  },
  ref
) {
  return (
    <select
      {...props}
      ref={ref}
      aria-invalid={
        invalid || props['aria-invalid']
      }
      className={cn(
        'h-10 w-full rounded-input border bg-background px-3 text-sm disabled:opacity-50',
        invalid && 'border-danger',
        className
      )}
    >
      {placeholder && (
        <option value="" disabled>
          {placeholder}
        </option>
      )}

      {options.map((option) => (
        <option
          key={option.value}
          value={option.value}
          disabled={option.disabled}
        >
          {option.label}
        </option>
      ))}
    </select>
  );
});