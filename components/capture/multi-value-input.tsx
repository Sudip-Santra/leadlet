import { Plus, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { cn } from '@/lib/utils';

/** Editable list of strings (phones, emails, social links). Always renders at least one row. */
export function MultiValueInput({
  label,
  values,
  onChange,
  placeholder,
  type = 'text',
  addLabel,
  adornment,
  isInvalid,
  hint,
  error,
}: {
  label: string;
  values: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  type?: 'text' | 'email' | 'tel' | 'url';
  addLabel: string;
  /** Rendered inside the right edge of a row (e.g. detected platform). */
  adornment?: (value: string) => ReactNode;
  /** Marks a non-empty row invalid. */
  isInvalid?: (value: string) => boolean;
  hint?: ReactNode;
  error?: string;
}) {
  const rows = values.length ? values : [''];

  const update = (i: number, v: string) => onChange(rows.map((r, idx) => (idx === i ? v : r)));
  const remove = (i: number) => onChange(rows.filter((_, idx) => idx !== i));

  return (
    <Field
      label={label}
      hint={hint}
      error={error}
      action={
        <Button variant="link" size="xs" onClick={() => onChange([...rows, ''])} className="text-xs">
          <Plus />
          {addLabel}
        </Button>
      }
    >
      <div className="flex flex-col gap-1.5">
        {rows.map((value, i) => {
          const removable = rows.length > 1;
          const extra = value.trim() ? adornment?.(value) : null;
          return (
            <div key={i} className="relative">
              <Input
                type={type}
                value={value}
                placeholder={placeholder}
                aria-label={`${label} ${i + 1}`}
                aria-invalid={value.trim() !== '' && isInvalid?.(value) ? true : undefined}
                onChange={(e) => update(i, e.target.value)}
                className={cn(removable && 'pr-8', extra && (removable ? 'pr-28' : 'pr-22'))}
              />
              <div className="absolute inset-y-0 right-[3px] flex items-center gap-1">
                {extra}
                {removable ? (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove ${label.toLowerCase()} ${i + 1}`}
                    onClick={() => remove(i)}
                    className="text-muted-foreground"
                  >
                    <X />
                  </Button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </Field>
  );
}
