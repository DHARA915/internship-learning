import { forwardRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Input, type InputProps } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

interface PasswordInputProps extends Omit<InputProps, 'type'> {
  /** Show the eye button to reveal the password (default true). */
  toggle?: boolean;
}

/** Password field with an optional show / hide toggle. */
export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(({ className, toggle = true, ...props }, ref) => {
  const [visible, setVisible] = useState(false);
  if (!toggle) return <Input ref={ref} type="password" className={className} {...props} />;
  return (
    <div className="relative">
      <Input ref={ref} type={visible ? 'text' : 'password'} className={cn('pr-10', className)} {...props} />
      <Button variant="bare"
        type="button"
        onClick={() => setVisible((previousVisible) => !previousVisible)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 grid w-10 place-items-center text-muted-foreground transition-colors hover:text-foreground"
      >
        {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </Button>
    </div>
  );
});
PasswordInput.displayName = 'PasswordInput';
