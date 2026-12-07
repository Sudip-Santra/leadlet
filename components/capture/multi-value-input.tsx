import { Plus, X } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/label';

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
        {rows.map((value, i) => (
          <Row
            key={i}
            value={value}
            type={type}
            placeholder={placeholder}
            label={`${label} ${i + 1}`}
            invalid={value.trim() !== '' && (isInvalid?.(value) ?? false)}
            extra={value.trim() ? adornment?.(value) : null}
            onChange={(v) => update(i, v)}
            onRemove={rows.length > 1 ? () => remove(i) : undefined}
          />
        ))}
      </div>
    </Field>
  );
}

function Row({
  value,
  type,
  placeholder,
  label,
  invalid,
  extra,
  onChange,
  onRemove,
}: {
  value: string;
  type: string;
  placeholder?: string;
  label: string;
  invalid: boolean;
  extra: ReactNode;
  onChange: (value: string) => void;
  onRemove?: () => void;
}) {
  // Text must not run under the badges/remove button, whose width varies.
  const trailing = useRef<HTMLDivElement>(null);
  const [padRight, setPadRight] = useState<number | undefined>(undefined);
  useLayoutEffect(() => {
    const el = trailing.current;
    if (!el) return;
    // Fires once on observe, then whenever the badges/remove button change width.
    const observer = new ResizeObserver(() => {
      const w = el.offsetWidth;
      setPadRight(w ? w + 8 : undefined);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="relative">
      <Input
        type={type}
        value={value}
        placeholder={placeholder}
        aria-label={label}
        aria-invalid={invalid || undefined}
        onChange={(e) => onChange(e.target.value)}
        style={padRight ? { paddingRight: padRight } : undefined}
      />
      <div ref={trailing} className="absolute inset-y-0 right-[3px] flex items-center gap-1">
        {extra}
        {onRemove ? (
          <Button variant="ghost" size="icon-sm" aria-label={`Remove ${label.toLowerCase()}`} onClick={onRemove} className="text-muted-foreground">
            <X />
          </Button>
        ) : null}
      </div>
    </div>
  );
}
