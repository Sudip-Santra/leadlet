import { Plus } from 'lucide-react';
import { useState } from 'react';
import { INDUSTRY_OPTIONS, STATUS_OPTIONS } from '@/components/leads/options';
import { AccentPicker } from '@/components/theme/accent-picker';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { DataSection } from './DataSection';
import { Row, Section } from './settings-layout';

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

      <DataSection />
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
