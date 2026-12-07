import { Download, Inbox, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { canSaveDraft, emptyDraft, LeadFormFields, type LeadDraft } from '@/components/leads/lead-form';
import { INDUSTRY_OPTIONS, STATUS_OPTIONS, type StatusValue } from '@/components/leads/options';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { Select, type SelectOption } from '@/components/ui/select';
import { Sheet, SheetClose } from '@/components/ui/sheet';
import type { IndustryKey } from '@/constants/industries';

type SortValue = 'newest' | 'oldest' | 'name';
const SORT_OPTIONS: SelectOption<SortValue>[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'name', label: 'Name A–Z' },
];
const STATUS_FILTER_OPTIONS: SelectOption<StatusValue | ''>[] = [{ value: '', label: 'All statuses' }, ...STATUS_OPTIONS];
const INDUSTRY_FILTER_OPTIONS: SelectOption<IndustryKey | ''>[] = [{ value: '', label: 'All industries' }, ...INDUSTRY_OPTIONS];

const COLUMNS = ['Client', 'Website', 'Phone', 'Email', 'Socials', 'Industry', 'Status', 'Date added', ''] as const;

// Placeholder until the repository lands (roadmap phase 4).
const TOTAL: number = 0;

export function LeadsView() {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusValue | ''>('');
  const [industryFilter, setIndustryFilter] = useState<IndustryKey | ''>('');
  const [sort, setSort] = useState<SortValue>('newest');
  const [adding, setAdding] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-[-0.01em]">Leads</h1>
          <p className="text-xs text-muted-foreground">
            {TOTAL} {TOTAL === 1 ? 'record' : 'records'} · stored locally in this browser
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" disabled={TOTAL === 0}>
            <Download />
            Export
          </Button>
          <Button onClick={() => setAdding(true)}>
            <Plus />
            Add lead
          </Button>
        </div>
      </div>

      <section className="overflow-hidden rounded-card border bg-background">
        <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2">
          <div className="relative min-w-56 flex-1 sm:max-w-80">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, website, email, phone…"
              aria-label="Search leads"
              className="pl-7.5"
            />
          </div>
          <Select
            aria-label="Filter by status"
            className="w-40"
            value={statusFilter}
            onValueChange={setStatusFilter}
            options={STATUS_FILTER_OPTIONS}
          />
          <Combobox
            aria-label="Filter by industry"
            className="w-48"
            value={industryFilter}
            onValueChange={setIndustryFilter}
            options={INDUSTRY_FILTER_OPTIONS}
            searchPlaceholder="Search industries…"
          />
          <Select aria-label="Sort" className="ml-auto w-36" value={sort} onValueChange={setSort} options={SORT_OPTIONS} />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12.5px]">
            <thead>
              <tr className="border-b bg-surface">
                {COLUMNS.map((c) => (
                  <th key={c} scope="col" className="h-8 whitespace-nowrap px-3 text-xs font-medium text-muted-foreground">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
          </table>
        </div>

        <EmptyState />
      </section>

      <AddLeadSheet open={adding} onOpenChange={setAdding} />
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-4 px-6 py-20 text-center">
      <span className="inline-flex size-12 items-center justify-center rounded-control bg-primary-subtle text-primary">
        <Inbox className="size-5.5" />
      </span>
      <div className="space-y-1.5">
        <p className="text-[15px] font-semibold">No leads yet</p>
        <p className="max-w-[460px] text-[13px] text-muted-foreground">
          Visit a business website and click the Leadlet icon in your toolbar, <span className="whitespace-nowrap">or use Add lead.</span>
        </p>
      </div>
    </div>
  );
}

function AddLeadSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [draft, setDraft] = useState<LeadDraft>(() => emptyDraft());

  const handleOpenChange = (next: boolean) => {
    if (next) setDraft(emptyDraft());
    onOpenChange(next);
  };

  return (
    <Sheet
      open={open}
      onOpenChange={handleOpenChange}
      title="Add lead"
      description="Enter the business details. Only name and website are required."
      footer={
        <>
          <SheetClose asChild>
            <Button variant="ghost">Cancel</Button>
          </SheetClose>
          <Button disabled={!canSaveDraft(draft)} title="Saving arrives with the database step">
            <Plus />
            Save lead
          </Button>
        </>
      }
    >
      <LeadFormFields draft={draft} onChange={setDraft} />
    </Sheet>
  );
}
