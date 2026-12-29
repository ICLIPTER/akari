import { useId } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  label?: string;
  hideLabel?: boolean;
  placeholder?: string;
  id?: string;
  className?: string;
  selectClassName?: string;
  disabled?: boolean;
}

/** Accessible styled native select — keyboard, screen-reader and mobile friendly. */
export function Select({
  value,
  onChange,
  options,
  label,
  hideLabel = false,
  placeholder,
  id,
  className,
  selectClassName,
  disabled,
}: SelectProps) {
  const autoId = useId();
  const selectId = id ?? autoId;

  return (
    <div className={cn('flex w-full flex-col gap-1.5', className)}>
      {label && (
        <label
          htmlFor={selectId}
          className={cn('text-[14px] leading-none font-semibold text-mist-50', hideLabel && 'sr-only')}
        >
          {label}
        </label>
      )}
      <div className="relative">
        <select
          id={selectId}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          className={cn(
            'h-[42px] w-full cursor-pointer appearance-none rounded-lg border border-white/10 bg-ink-800 py-0 pr-9 pl-3.5 text-[13px] font-medium text-mist-100 transition-colors hover:border-white/15 focus:border-iris-400/70 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50',
            selectClassName,
          )}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled} className="bg-ink-800 text-mist-100">
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-mist-400"
        />
      </div>
    </div>
  );
}
