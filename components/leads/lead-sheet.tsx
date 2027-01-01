import { Check, Plus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetClose } from '@/components/ui/sheet';
import { describeError } from '@/features/leads/hooks';
import { leadRepository, LeadValidationError } from '@/features/leads/repository';
import type { Lead } from '@/features/leads/types';
import { canSaveDraft, draftToInput, emptyDraft, leadToDraft, LeadFormFields, type DraftIssues, type LeadDraft } from './lead-form';

/** Right-side sheet for adding a lead (lead === undefined) or editing one. Closes only after the write commits. */
export function LeadSheet({
  open,
  onOpenChange,
  lead,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lead?: Lead;
}) {
  const editing = lead !== undefined;
  const websiteOptional = lead?.mapsUrl !== undefined;
  const [draft, setDraft] = useState<LeadDraft>(() => emptyDraft());
  const [issues, setIssues] = useState<DraftIssues>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Reset whenever the sheet opens (or switches to another lead), adjusted during render.
  const [shownFor, setShownFor] = useState<{ open: boolean; lead?: Lead }>({ open: false });
  if (shownFor.open !== open || shownFor.lead !== lead) {
    setShownFor({ open, lead });
    if (open) {
      setDraft(lead ? leadToDraft(lead) : emptyDraft());
      setIssues({});
      setError(null);
    }
  }

  const save = async () => {
    setSaving(true);
    setIssues({});
    setError(null);
    try {
      const input = draftToInput(draft);
      if (lead?.id !== undefined) await leadRepository.update(lead.id, input);
      else await leadRepository.create(input);
      onOpenChange(false);
    } catch (err) {
      if (err instanceof LeadValidationError) setIssues(err.issues);
      setError(describeError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? 'Edit lead' : 'Add lead'}
      description={editing ? undefined : 'Enter the business details. Only name and website are required.'}
      footer={
        <>
          {error ? (
            <p role="alert" className="mr-auto min-w-0 truncate text-[11.5px] text-destructive" title={error}>
              {error}
            </p>
          ) : null}
          <SheetClose asChild>
            <Button variant="ghost">Cancel</Button>
          </SheetClose>
          <Button disabled={!canSaveDraft(draft, websiteOptional) || saving} onClick={() => void save()}>
            {editing ? <Check /> : <Plus />}
            {editing ? 'Save changes' : 'Save lead'}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (canSaveDraft(draft, websiteOptional) && !saving) void save();
        }}
      >
        <LeadFormFields draft={draft} onChange={setDraft} issues={issues} />
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}
