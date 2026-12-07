import { leadRepository, type LeadFilter } from '@/features/leads/repository';
import { downloadText } from '@/lib/download';
import { backupFilename, serializeBackup } from './backup';
import { csvFilename, leadsToCsv } from './csv';

/** Downloads leads as CSV: all by default, or the dashboard's current filters. Returns the row count. */
export async function exportCsv(filter?: LeadFilter): Promise<number> {
  const leads = await leadRepository.exportLeads(filter);
  downloadText(leadsToCsv(leads), csvFilename(), 'text/csv;charset=utf-8');
  return leads.length;
}

/** Downloads a full JSON backup. Returns the record count. */
export async function exportBackup(): Promise<number> {
  const leads = await leadRepository.exportLeads();
  downloadText(serializeBackup(leads), backupFilename(), 'application/json');
  return leads.length;
}
