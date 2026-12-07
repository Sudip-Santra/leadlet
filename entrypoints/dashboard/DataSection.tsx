import { Download, FileJson, LoaderCircle, Trash2, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Modal, ModalClose } from '@/components/ui/modal';
import { Select, type SelectOption } from '@/components/ui/select';
import { exportBackup, exportCsv } from '@/features/export/actions';
import { BackupError, readBackupFile, type RestoreRecord } from '@/features/export/backup';
import { describeError, useLeadCount } from '@/features/leads/hooks';
import { leadRepository, type RestoreMode, type RestorePreview } from '@/features/leads/repository';
import { Row, Section } from './settings-layout';

type Notice = { tone: 'ok' | 'error'; text: string } | null;

/** Settings → Data and Danger zone (PROJECT.md §11.3, §12). */
export function DataSection() {
  const count = useLeadCount();
  const usage = useStorageUsage(count);
  const [notice, setNotice] = useState<Notice>(null);
  const [busy, setBusy] = useState<'csv' | 'json' | 'read' | null>(null);
  const [restore, setRestore] = useState<{ records: RestoreRecord[]; preview: RestorePreview; fileName: string } | null>(null);
  const [clearing, setClearing] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const run = async (kind: 'csv' | 'json', fn: () => Promise<number>, what: string) => {
    setBusy(kind);
    setNotice(null);
    try {
      const n = await fn();
      setNotice({ tone: 'ok', text: `${what} downloaded with ${n} ${n === 1 ? 'lead' : 'leads'}.` });
    } catch (err) {
      setNotice({ tone: 'error', text: describeError(err) });
    } finally {
      setBusy(null);
    }
  };

  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy('read');
    setNotice(null);
    try {
      const records = await readBackupFile(file);
      const preview = await leadRepository.previewRestore(records);
      setRestore({ records, preview, fileName: file.name });
    } catch (err) {
      setNotice({ tone: 'error', text: err instanceof BackupError ? err.message : describeError(err) });
    } finally {
      setBusy(null);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const empty = count === 0;

  return (
    <>
      <Section
        title="Data"
        description="Leads are stored only in this browser profile. Uninstalling the extension or clearing browser data removes them, so keep a backup."
      >
        <Row label="Storage">
          <p className="pt-1.5 text-[12.5px]">
            {count ?? '–'} {count === 1 ? 'lead' : 'leads'}
            {usage ? <span className="text-muted-foreground"> · about {usage} used by Leadlet</span> : null}
          </p>
        </Row>
        <Row label="Export">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" disabled={empty || busy !== null} onClick={() => void run('csv', () => exportCsv(), 'CSV')}>
                {busy === 'csv' ? <LoaderCircle className="animate-spin" /> : <Download />}
                Download CSV
              </Button>
              <Button variant="outline" disabled={empty || busy !== null} onClick={() => void run('json', exportBackup, 'Backup')}>
                {busy === 'json' ? <LoaderCircle className="animate-spin" /> : <FileJson />}
                Back up (JSON)
              </Button>
            </div>
            <p className="text-[11.5px] text-muted-foreground">
              CSV opens in spreadsheets. The JSON backup is what you restore from. Both contain contact details in plain text, so store them somewhere safe.
            </p>
          </div>
        </Row>
        <Row label="Restore">
          <div className="flex flex-col gap-2">
            <div>
              <Button variant="outline" disabled={busy !== null} onClick={() => fileInput.current?.click()}>
                {busy === 'read' ? <LoaderCircle className="animate-spin" /> : <Upload />}
                Restore backup…
              </Button>
              <input
                ref={fileInput}
                type="file"
                accept=".json,application/json"
                className="hidden"
                aria-label="Backup file"
                onChange={(e) => void pickFile(e.target.files?.[0])}
              />
            </div>
            <p className="text-[11.5px] text-muted-foreground">Leadlet JSON backups up to 25 MB. You’ll see what changes before anything is written.</p>
          </div>
        </Row>
        {notice ? (
          <p role={notice.tone === 'error' ? 'alert' : 'status'} className={notice.tone === 'error' ? 'px-5 py-3 text-[12px] text-destructive' : 'px-5 py-3 text-[12px] text-muted-foreground'}>
            {notice.text}
          </p>
        ) : null}
      </Section>

      <Section title="Danger zone" description="Permanently delete every lead stored in this browser.">
        <div className="px-5 py-4">
          <Button variant="destructive" disabled={empty} onClick={() => setClearing(true)}>
            <Trash2 />
            Clear all data
          </Button>
        </div>
      </Section>

      <ConfirmDialog
        open={clearing}
        onOpenChange={setClearing}
        title="Delete all leads?"
        description={`All ${count ?? 0} ${count === 1 ? 'lead' : 'leads'} will be removed from this browser. This can’t be undone. Download a backup first if you might need them.`}
        confirmLabel="Delete everything"
        onConfirm={async () => {
          await leadRepository.clearAll();
          setNotice({ tone: 'ok', text: 'All leads were deleted.' });
        }}
      />

      {restore ? (
        <RestoreDialog
          {...restore}
          onClose={() => setRestore(null)}
          onDone={(text) => {
            setRestore(null);
            setNotice({ tone: 'ok', text });
          }}
        />
      ) : null}
    </>
  );
}

const MODE_OPTIONS: SelectOption<RestoreMode>[] = [
  { value: 'skip-existing', label: 'Add new, skip existing' },
  { value: 'replace-newer', label: 'Add new, replace if newer' },
  { value: 'replace-all', label: 'Replace everything' },
];

function RestoreDialog({
  records,
  preview,
  fileName,
  onClose,
  onDone,
}: {
  records: RestoreRecord[];
  preview: RestorePreview;
  fileName: string;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [mode, setMode] = useState<RestoreMode>('skip-existing');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const apply = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await leadRepository.restore(records, mode);
      const parts = [`${r.added} added`, r.replaced ? `${r.replaced} replaced` : '', r.skipped ? `${r.skipped} skipped` : ''].filter(Boolean);
      onDone(`Restore complete: ${parts.join(', ')}.`);
    } catch (err) {
      // The transaction rolled back; nothing was changed.
      setError(`${describeError(err)} Nothing was changed.`);
    } finally {
      setBusy(false);
    }
  };

  const stat = (label: string, value: number) => (
    <div className="flex justify-between gap-4 py-1">
      <span className="text-muted-foreground">{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title="Restore backup"
      description={fileName}
      className="max-w-[420px]"
      footer={
        <>
          <ModalClose asChild>
            <Button variant="ghost">Cancel</Button>
          </ModalClose>
          <Button variant={mode === 'replace-all' ? 'destructive' : 'primary'} disabled={busy || preview.total === 0} onClick={() => void apply()}>
            {busy ? <LoaderCircle className="animate-spin" /> : null}
            {mode === 'replace-all' ? 'Replace everything' : 'Restore'}
          </Button>
        </>
      }
    >
      <div className="mt-4 divide-y rounded-box border px-3 py-1 text-[12.5px]">
        {stat('Leads in file', preview.total)}
        {stat('New', preview.fresh)}
        {stat('Already saved (same website)', preview.duplicates)}
        {stat('…of which newer in the file', preview.newer)}
        {preview.inFileDuplicates ? stat('Repeated in the file (newest kept)', preview.inFileDuplicates) : null}
      </div>
      <div className="mt-4 flex flex-col gap-1.5">
        <span className="text-xs font-medium text-muted-foreground">When a website is already saved</span>
        <Select aria-label="Restore mode" value={mode} onValueChange={setMode} options={MODE_OPTIONS} />
        {mode === 'replace-all' ? (
          <p className="text-[11.5px] text-destructive">
            Deletes all current leads and replaces them with the file’s. Download a backup first if you might need them.
          </p>
        ) : mode === 'replace-newer' ? (
          <p className="text-[11.5px] text-muted-foreground">Saved leads are replaced only when the file’s copy was updated more recently.</p>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="mt-3 text-[11.5px] text-destructive">
          {error}
        </p>
      ) : null}
    </Modal>
  );
}

/** navigator.storage.estimate() needs no permission; refreshed when the lead count changes. */
function useStorageUsage(count: number | undefined): string | null {
  const [usage, setUsage] = useState<string | null>(null);
  useEffect(() => {
    void navigator.storage
      ?.estimate()
      .then(({ usage: bytes }) => setUsage(bytes === undefined ? null : formatBytes(bytes)))
      .catch(() => setUsage(null));
  }, [count]);
  return usage;
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
