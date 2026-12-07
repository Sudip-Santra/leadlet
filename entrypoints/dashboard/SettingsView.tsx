import { Download, FileJson, Plus, Trash2, Upload } from 'lucide-react';
import type { ReactNode } from 'react';
import { AccentPicker } from '@/components/theme/accent-picker';
import { INDUSTRY_OPTIONS, STATUS_OPTIONS } from '@/components/leads/options';
import { Combobox } from '@/components/ui/combobox';
import { Select } from '@/components/ui/select';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export function SettingsView() {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-lg font-semibold tracking-[-0.01em]">Settings</h1>
        <p className="text-xs text-muted-foreground">Preferences apply to the popup and dashboard on this browser.</p>
      </div>

      <Section title="Appearance" description="Pick an accent colour for buttons, highlights and focus rings. Switch light / dark from the top right.">
        <Row label="Accent colour">
          <AccentPicker />
        </Row>
        <Row label="Preview">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button>
                <Plus />
                Add to Leads
              </Button>
              <Button variant="soft">Soft</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="ghost">Ghost</Button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm">Small</Button>
              <Button size="xs" variant="outline">
                Extra small
              </Button>
              <Badge variant="accent">Badge</Badge>
              <Input className="w-48" placeholder="Focus me" />
            </div>
            <PreviewDropdowns />
          </div>
        </Row>
      </Section>

      <Section
        title="Data"
        description="Leads are stored only in this browser profile. Uninstalling the extension or clearing browser data removes them — keep a backup."
      >
        <div className="flex flex-wrap gap-2 px-5 py-4">
          <Button variant="outline" disabled>
            <Download />
            Download CSV
          </Button>
          <Button variant="outline" disabled>
            <FileJson />
            Back up (JSON)
          </Button>
          <Button variant="outline" disabled>
            <Upload />
            Restore backup
          </Button>
        </div>
      </Section>

      <Section title="Danger zone" description="Permanently delete every lead stored in this browser.">
        <div className="px-5 py-4">
          <Button variant="destructive" disabled>
            <Trash2 />
            Clear all data
          </Button>
        </div>
      </Section>
    </div>
  );
}

function PreviewDropdowns() {
  const [status, setStatus] = useState<(typeof STATUS_OPTIONS)[number]['value']>('0');
  const [industry, setIndustry] = useState<(typeof INDUSTRY_OPTIONS)[number]['value'] | ''>('');
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select aria-label="Preview status" className="w-40" value={status} onValueChange={setStatus} options={STATUS_OPTIONS} />
      <Combobox
        aria-label="Preview industry"
        className="w-48"
        value={industry}
        onValueChange={setIndustry}
        options={INDUSTRY_OPTIONS}
        placeholder="Industry"
        searchPlaceholder="Search industries…"
      />
    </div>
  );
}

function Section({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="rounded-card border bg-background">
      <header className="border-b px-5 py-3.5">
        <h2 className="text-[13px] font-semibold">{title}</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
      </header>
      <div className="divide-y">{children}</div>
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-3 px-5 py-4 sm:grid-cols-[160px_1fr]">
      <span className="pt-1.5 text-xs font-medium text-muted-foreground">{label}</span>
      <div>{children}</div>
    </div>
  );
}
