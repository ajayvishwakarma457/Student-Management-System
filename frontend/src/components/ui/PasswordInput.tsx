import {
  forwardRef,
  useState,
  type ComponentPropsWithoutRef,
} from 'react';

import { Eye, EyeOff } from 'lucide-react';

import { Input } from './Input';
import { cn } from '../../utils/cn';

type PasswordInputProps = Omit<
  ComponentPropsWithoutRef<typeof Input>,
  'type'
>;

export const PasswordInput = forwardRef<
  HTMLInputElement,
  PasswordInputProps
>(function PasswordInput(
  { className, disabled, ...props },
  ref
) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <Input
        {...props}
        ref={ref}
        disabled={disabled}
        type={visible ? 'text' : 'password'}
        className={cn('pr-12', className)}
      />

      <button
        type="button"
        disabled={disabled}
        aria-label={
          visible ? 'Hide password' : 'Show password'
        }
        onClick={() => setVisible((value) => !value)}
        className="absolute inset-y-0 right-3 flex items-center text-muted"
      >
        {visible
          ? <EyeOff size={18} />
          : <Eye size={18} />}
      </button>
    </div>
  );
});