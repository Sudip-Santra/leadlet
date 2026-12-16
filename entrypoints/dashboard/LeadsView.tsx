import { ChevronDown, ChevronLeft, ChevronRight, Download, Eye, Inbox, MoreHorizontal, Pencil, Plus, Search, SearchX, Trash2, X } from 'lucide-react';
import * as Popover from '@radix-ui/react-popover';
import { useEffect, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { LeadSheet } from '@/components/leads/lead-sheet';
import { LeadViewSheet } from '@/components/leads/lead-view-sheet';
import { INDUSTRY_OPTIONS, STATUS_OPTIONS, type StatusValue } from '@/components/leads/options';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { menuItem, menuSurface } from '@/components/ui/menu';
import { Select, type SelectOption } from '@/components/ui/select';
import { INDUSTRIES, type IndustryKey } from '@/constants/industries';
import type { LeadStatus } from '@/constants/statuses';
import { describeError, useLeadCount, useLeadPage } from '@/features/leads/hooks';
import { exportCsv } from '@/features/export/actions';
import { leadRepository, type LeadFilter } from '@/features/leads/repository';
import type { Lead, LeadSort } from '@/features/leads/types';
import { SOCIAL_LABELS, SOCIAL_PLATFORMS } from '@/lib/socials';
import { isSafeHttpUrl, leadHost, telHref } from '@/lib/urls';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 25;

const SORT_OPTIONS: SelectOption<LeadSort>[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'name', label: 'Name A-Z' },
];
const STATUS_FILTER_OPTIONS: SelectOption<StatusValue | ''>[] = [{ value: '', label: 'All statuses' }, ...STATUS_OPTIONS];
const INDUSTRY_FILTER_OPTIONS: SelectOption<IndustryKey | ''>[] = [{ value: '', label: 'All industries' }, ...INDUSTRY_OPTIONS];

const COLUMNS = ['Client', 'Website', 'Phone', 'Email', 'Socials', 'Industry', 'Status', 'Date added', ''] as const;

const dateFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

export function LeadsView() {
  const [searchText, setSearchText] = useState('');
  const search = useDebounced(searchText.trim(), 200);
  const [statusFilter, setStatusFilter] = useState<StatusValue | ''>('');
  const [industryFilter, setIndustryFilter] = useState<IndustryKey | ''>('');
  const [sort, setSort] = useState<LeadSort>('newest');
  const [pageIndex, setPageIndex] = useState(0);

  const [sheet, setSheet] = useState<{ open: boolean; lead?: Lead }>({ open: false });
  const [view, setView] = useState<{ open: boolean; lead?: Lead }>({ open: false });
  const [deleting, setDeleting] = useState<Lead | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Any filter change goes back to the first page (adjusted during render, not in an effect).
  const filterKey = `${search}|${statusFilter}|${industryFilter}|${sort}`;
  const [pagedFor, setPagedFor] = useState(filterKey);
  if (pagedFor !== filterKey) {
    setPagedFor(filterKey);
    setPageIndex(0);
  }

  // Deep link from the popup's "View lead": #/?lead=<id> opens that lead's view sheet.
  useEffect(() => {
    const openFromHash = async () => {
      const id = Number(location.hash.match(/[?&]lead=(\d+)/)?.[1]);
      if (!id) return;
      history.replaceState(null, '', '#/');
      const lead = await leadRepository.getById(id).catch(() => undefined);
      if (lead) setView({ open: true, lead });
      else setError('That lead no longer exists.');
    };
    void openFromHash();
    const onHash = () => void openFromHash();
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const total = useLeadCount();
  const { rows, total: matching } = useLeadPage({
    status: statusFilter === '' ? undefined : (Number(statusFilter) as LeadStatus),
    industry: industryFilter || undefined,
    search: search || undefined,
    sort,
    offset: pageIndex * PAGE_SIZE,
    limit: PAGE_SIZE,
  });

  // After deletes, don't strand the user on an empty page past the end.
  const pageCount = matching === undefined ? 1 : Math.max(1, Math.ceil(matching / PAGE_SIZE));
  if (matching !== undefined && pageIndex > pageCount - 1) setPageIndex(pageCount - 1);

  const filtered = Boolean(search || statusFilter || industryFilter);
  const currentFilter: LeadFilter = {
    status: statusFilter === '' ? undefined : (Number(statusFilter) as LeadStatus),
    industry: industryFilter || undefined,
    search: search || undefined,
    sort,
  };
  const clearFilters = () => {
    setSearchText('');
    setStatusFilter('');
    setIndustryFilter('');
  };

  const changeStatus = async (lead: Lead, status: LeadStatus) => {
    if (lead.id === undefined) return;
    try {
      setError(null);
      await leadRepository.updateStatus(lead.id, status);
    } catch (err) {
      setError(describeError(err));
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-[-0.01em]">Leads</h1>
          <p className="text-xs text-muted-foreground">
            {total ?? '-'} {total === 1 ? 'record' : 'records'} · stored locally in this browser
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ExportMenu
            disabled={!total}
            filtered={filtered}
            filter={currentFilter}
            total={total ?? 0}
            shown={matching ?? 0}
            onError={(msg) => setError(msg)}
          />
          <Button onClick={() => setSheet({ open: true })}>
            <Plus />
            Add lead
          </Button>
        </div>
      </div>

      {error ? (
        <div role="alert" className="flex items-center gap-2 rounded-box border border-destructive/40 bg-destructive/5 px-3 py-2 text-[12.5px] text-destructive">
          <span className="min-w-0 flex-1">{error}</span>
          <Button variant="ghost" size="icon-sm" aria-label="Dismiss" onClick={() => setError(null)}>
            <X />
          </Button>
        </div>
      ) : null}

      <section className="overflow-hidden rounded-card border bg-background">
        <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2">
          <div className="relative min-w-56 flex-1 sm:max-w-80">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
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

        {/* Rows don't wait for the counts; whichever arrives first decides the empty state. */}
        {total === 0 || (!filtered && pageIndex === 0 && rows?.length === 0) ? (
          <EmptyState />
        ) : rows === undefined ? (
          <div className="h-40" aria-busy="true" />
        ) : filtered && (matching === 0 || (matching === undefined && rows.length === 0 && pageIndex === 0)) ? (
          <NoResults onClear={clearFilters} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12.5px]">
                <thead>
                  <tr className="border-b bg-surface">
                    {COLUMNS.map((c, i) => (
                      <th
                        key={c || i}
                        scope="col"
                        className="h-8 whitespace-nowrap px-3 text-xs font-medium text-muted-foreground"
                      >
                        {c || <span className="sr-only">Actions</span>}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows?.map((lead) => (
                    <LeadRow
                      key={lead.id}
                      lead={lead}
                      onStatus={(s) => void changeStatus(lead, s)}
                      onView={() => setView({ open: true, lead })}
                      onEdit={() => setSheet({ open: true, lead })}
                      onDelete={() => setDeleting(lead)}
                    />
                  ))}
                </tbody>
              </table>
            </div>
            {rows && matching ? (
              <Pagination
                pageIndex={pageIndex}
                pageCount={pageCount}
                total={matching}
                shown={rows.length}
                onPage={setPageIndex}
              />
            ) : null}
          </>
        )}
      </section>

      <LeadViewSheet
        open={view.open}
        lead={view.lead}
        onOpenChange={(open) => setView((v) => ({ ...v, open }))}
        onEdit={(lead) => {
          setView((v) => ({ ...v, open: false }));
          setSheet({ open: true, lead });
        }}
        onDelete={(lead) => {
          setView((v) => ({ ...v, open: false }));
          setDeleting(lead);
        }}
      />

      <LeadSheet open={sheet.open} lead={sheet.lead} onOpenChange={(open) => setSheet((s) => ({ ...s, open }))} />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete lead?"
        description={
          <>
            <span className="font-medium text-foreground">{deleting?.name}</span> will be removed from this browser. This
            can’t be undone.
          </>
        }
        confirmLabel="Delete"
        onConfirm={async () => {
          if (deleting?.id !== undefined) await leadRepository.remove(deleting.id);
        }}
      />
    </div>
  );
}

/** Clicks on links, buttons and other controls (or inside menus portalled out of the row) keep their own meaning. */
const INTERACTIVE = 'a, button, input, textarea, [role="combobox"], [role="menu"], [role="listbox"]';

function LeadRow({
  lead,
  onStatus,
  onView,
  onEdit,
  onDelete,
}: {
  lead: Lead;
  onStatus: (status: LeadStatus) => void;
  onView: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const socials = SOCIAL_PLATFORMS.flatMap((p) => (lead.socials?.[p] ?? []).map((url) => ({ platform: p, url })));

  // Clicking empty space in the row opens the view sheet. React bubbles portal events through
  // the component tree, so ignore targets that aren't really inside the row; and don't steal a
  // click that ends a text selection.
  const onRowClick = (e: MouseEvent<HTMLTableRowElement>) => {
    const target = e.target as Element;
    if (!e.currentTarget.contains(target) || target.closest(INTERACTIVE)) return;
    if (window.getSelection()?.toString()) return;
    onView();
  };

  return (
    <tr className="group cursor-pointer border-b last:border-b-0 hover:bg-surface" onClick={onRowClick}>
      <td className="max-w-56 px-3 py-1.5">
        <button
          type="button"
          onClick={onView}
          className="block max-w-full truncate text-left font-medium outline-none hover:underline focus-visible:underline"
          title={lead.name}
        >
          {lead.name}
        </button>
      </td>
      <td className="max-w-52 px-3 py-1.5">
        {lead.website || lead.mapsUrl ? (
          <ExternalLink
            href={lead.website ?? lead.mapsUrl ?? ''}
            className={cn('block truncate', !lead.website && 'text-muted-foreground')}
            title={lead.website ? undefined : 'No website · open the Google Maps listing'}
          >
            {leadHost(lead)}
          </ExternalLink>
        ) : null}
      </td>
      <td className="whitespace-nowrap px-3 py-1.5">
        <ListCell
          values={lead.phones}
          render={(p) => (
            <a href={telHref(p)} className="tabular-nums hover:text-primary hover:underline">
              {p}
            </a>
          )}
        />
      </td>
      <td className="max-w-60 px-3 py-1.5">
        <ListCell
          values={lead.emails}
          render={(e) => (
            <a href={`mailto:${e}`} className="truncate hover:text-primary hover:underline">
              {e}
            </a>
          )}
        />
      </td>
      <td className="px-3 py-1.5">
        {socials.length ? (
          <div className="flex flex-wrap gap-1">
            {socials.map(({ platform, url }) => (
              <ExternalLink key={url} href={url} title={url}>
                <Badge variant="outline" className="hover:border-primary hover:text-primary">
                  {SOCIAL_LABELS[platform]}
                </Badge>
              </ExternalLink>
            ))}
          </div>
        ) : (
          <Muted />
        )}
      </td>
      <td className="whitespace-nowrap px-3 py-1.5">{lead.industry ? INDUSTRIES[lead.industry] : <Muted />}</td>
      <td className="px-3 py-1.5">
        <Select
          aria-label={`Status of ${lead.name}`}
          className="h-7 w-36 border-transparent bg-transparent hover:border-border"
          value={`${lead.status}`}
          onValueChange={(v) => onStatus(Number(v) as LeadStatus)}
          options={STATUS_OPTIONS}
        />
      </td>
      <td className="whitespace-nowrap px-3 py-1.5 text-muted-foreground">{dateFormat.format(lead.createdAt)}</td>
      <td className="px-2 py-1.5 text-right">
        <RowActions name={lead.name} onView={onView} onEdit={onEdit} onDelete={onDelete} />
      </td>
    </tr>
  );
}

function ListCell({ values, render }: { values: string[] | undefined; render: (v: string) => ReactNode }) {
  const [first, ...rest] = values ?? [];
  if (first === undefined) return <Muted />;
  return (
    <span className="flex min-w-0 items-center gap-1.5" title={values?.join('\n')}>
      {render(first)}
      {rest.length ? <span className="shrink-0 text-[11.5px] text-muted-foreground">+{rest.length}</span> : null}
    </span>
  );
}

function ExternalLink({ href, className, title, children }: { href: string; className?: string; title?: string; children: ReactNode }) {
  if (!isSafeHttpUrl(href)) return <span className={className}>{children}</span>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" title={title} className={cn('hover:text-primary hover:underline', className)}>
      {children}
    </a>
  );
}

const actionItem = 'pr-2.5 hover:bg-muted focus-visible:bg-muted [&_svg]:size-3.5 [&_svg]:text-muted-foreground';

/** The row's ⋯ menu: View, Edit, Delete. Arrow keys move between items; Esc or a choice closes it. */
function RowActions({ name, onView, onEdit, onDelete }: { name: string; onView: () => void; onEdit: () => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  const choose = (action: () => void) => () => {
    setOpen(false);
    action();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]')];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const next =
      e.key === 'ArrowDown' ? (at + 1) % items.length
      : e.key === 'ArrowUp' ? (at - 1 + items.length) % items.length
      : e.key === 'Home' ? 0
      : e.key === 'End' ? items.length - 1
      : -1;
    if (next < 0) return;
    e.preventDefault();
    items[next]?.focus();
  };
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Actions for ${name}`}
          aria-haspopup="menu"
          title="Actions"
          className="opacity-60 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:bg-muted data-[state=open]:opacity-100"
        >
          <MoreHorizontal />
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          role="menu"
          aria-label={`Actions for ${name}`}
          align="end"
          sideOffset={4}
          className={cn(menuSurface, 'w-40')}
          onKeyDown={onKeyDown}
        >
          <button type="button" role="menuitem" className={cn(menuItem, actionItem)} onClick={choose(onView)}>
            <Eye />
            View lead
          </button>
          <button type="button" role="menuitem" className={cn(menuItem, actionItem)} onClick={choose(onEdit)}>
            <Pencil />
            Edit lead
          </button>
          <div role="separator" className="-mx-1 my-1 h-px bg-border" />
          <button
            type="button"
            role="menuitem"
            className={cn(menuItem, actionItem, 'text-destructive [&_svg]:text-destructive')}
            onClick={choose(onDelete)}
          >
            <Trash2 />
            Delete lead
          </button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function Muted() {
  return <span className="text-muted-foreground/60">-</span>;
}

function Pagination({
  pageIndex,
  pageCount,
  total,
  shown,
  onPage,
}: {
  pageIndex: number;
  pageCount: number;
  total: number;
  shown: number;
  onPage: (index: number) => void;
}) {
  const from = pageIndex * PAGE_SIZE + 1;
  return (
    <div className="flex h-11 items-center justify-between border-t px-3 text-xs text-muted-foreground">
      <span className="tabular-nums">
        {from}-{from + shown - 1} of {total}
      </span>
      {pageCount > 1 ? (
        <div className="flex items-center gap-1">
          <span className="mr-2 tabular-nums">
            Page {pageIndex + 1} of {pageCount}
          </span>
          <Button variant="outline" size="icon-sm" aria-label="Previous page" disabled={pageIndex === 0} onClick={() => onPage(pageIndex - 1)}>
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Next page"
            disabled={pageIndex >= pageCount - 1}
            onClick={() => onPage(pageIndex + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
      ) : null}
    </div>
  );
}

const exportItem = 'pr-2.5 hover:bg-muted focus-visible:bg-muted disabled:pointer-events-none disabled:opacity-50';

/** Export: all leads, or (when filters are on) a choice between all and the current view. */
function ExportMenu({
  disabled,
  filtered,
  filter,
  total,
  shown,
  onError,
}: {
  disabled: boolean;
  filtered: boolean;
  filter: LeadFilter;
  total: number;
  shown: number;
  onError: (message: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const run = (f?: LeadFilter) => {
    setOpen(false);
    exportCsv(f).catch((err: unknown) => onError(describeError(err)));
  };
  const trigger = (
    <Button variant="outline" disabled={disabled} onClick={filtered ? undefined : () => run()}>
      <Download />
      Export
      {filtered ? <ChevronDown className="-mr-0.5 text-muted-foreground" /> : null}
    </Button>
  );
  if (!filtered) return trigger;
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>{trigger}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} className={cn(menuSurface, 'w-56')}>
          <button type="button" className={cn(menuItem, exportItem)} onClick={() => run()}>
            All leads
            <span className="ml-auto tabular-nums text-muted-foreground">{total}</span>
          </button>
          <button type="button" className={cn(menuItem, exportItem)} disabled={shown === 0} onClick={() => run(filter)}>
            Current view
            <span className="ml-auto tabular-nums text-muted-foreground">{shown}</span>
          </button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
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

function NoResults({ onClear }: { onClear: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
      <span className="inline-flex size-10 items-center justify-center rounded-control bg-muted text-muted-foreground">
        <SearchX className="size-4.5" />
      </span>
      <div className="space-y-1">
        <p className="text-[14px] font-semibold">No matching leads</p>
        <p className="text-[12.5px] text-muted-foreground">Try a different search or clear the filters.</p>
      </div>
      <Button variant="outline" size="sm" onClick={onClear}>
        Clear filters
      </Button>
    </div>
  );
}
