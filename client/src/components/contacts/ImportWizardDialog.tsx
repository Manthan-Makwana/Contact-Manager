import { useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import {
  commitImport,
  downloadImportTemplate,
  getApiErrorMessage,
  previewImportFile,
} from '@/lib/api';
import type {
  ImportCommitResponse,
  ImportPreviewResponse,
} from '@/types/contact';

interface ImportWizardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImportComplete: () => Promise<void>;
}

const TARGET_FIELD_LABELS: Record<string, string> = {
  ignore: 'Ignore column',
  firstName: 'First Name',
  lastName: 'Last Name',
  fullName: 'Full Name (split)',
  email: 'Primary Email',
  secondaryEmail: 'Secondary Email',
  phone: 'Primary Phone',
  secondaryPhone: 'Secondary Phone',
  company: 'Company',
  jobTitle: 'Job Title',
  category: 'Category',
  address: 'Address',
  birthday: 'Birthday',
  website: 'Website',
  tags: 'Tags',
  notes: 'Notes',
};

export function ImportWizardDialog({
  open,
  onOpenChange,
  onImportComplete,
}: ImportWizardDialogProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [step, setStep] = useState<'upload' | 'preview' | 'result'>('upload');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewData, setPreviewData] = useState<ImportPreviewResponse | null>(
    null
  );
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [duplicateStrategy, setDuplicateStrategy] = useState<
    'skip' | 'update' | 'create_anyway'
  >('skip');
  const [result, setResult] = useState<ImportCommitResponse | null>(null);

  const resetWizard = () => {
    setStep('upload');
    setError(null);
    setPreviewData(null);
    setMapping({});
    setDuplicateStrategy('skip');
    setResult(null);
  };

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen) {
      resetWizard();
    }
    onOpenChange(nextOpen);
  };

  const handleTemplateDownload = async (format: 'csv' | 'xlsx') => {
    try {
      const blob = await downloadImportTemplate(format);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `contactx-import-template.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to download template.'));
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setLoading(true);
    try {
      const res = await previewImportFile(file);
      setPreviewData(res);
      setMapping(res.suggestedMapping);
      setStep('preview');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to parse import file.'));
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  };

  const handleCommit = async () => {
    if (!previewData) return;
    setLoading(true);
    setError(null);
    try {
      const res = await commitImport({
        rows: previewData.rows,
        mapping,
        duplicateStrategy,
      });
      setResult(res);
      setStep('result');
      await onImportComplete();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to complete import.'));
    } finally {
      setLoading(false);
    }
  };

  const invalidPreviewCount =
    previewData?.preview.filter((r) => !r.isValid).length ?? 0;
  const duplicatePreviewCount =
    previewData?.preview.filter((r) => r.duplicateMatches.length > 0).length ?? 0;

  return (
    <Dialog.Root open={open} onOpenChange={handleClose}>
      <Dialog.Portal>
        <Dialog.Overlay className="cx-overlay fixed inset-0 z-50 bg-[#18181B]/25" />
        <Dialog.Content
          aria-describedby={undefined}
          className="cx-modal fixed left-1/2 top-1/2 z-50 flex max-h-[88vh] w-[calc(100vw-32px)] max-w-[760px] flex-col rounded-[8px] border border-[#E4E4E7] bg-white shadow-[0_16px_40px_rgba(24,24,27,0.14)] focus:outline-none"
        >
          <div className="flex items-center justify-between border-b border-[#E4E4E7] px-6 py-4">
            <div>
              <Dialog.Title className="text-[16px] font-semibold text-[#18181B]">
                Import Contacts
              </Dialog.Title>
              <p className="mt-0.5 text-[12.5px] text-[#71717A]">
                Supports CSV, Excel (.xlsx), and vCard (.vcf) up to 500 records.
              </p>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close import wizard"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[#71717A] hover:bg-[#F5F6F8] hover:text-[#18181B]"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </Dialog.Close>
          </div>

          <div className="flex-1 overflow-y-auto p-6">
            {error && (
              <div
                role="alert"
                className="mb-4 flex items-center gap-2 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[13px] text-[#DC2626]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {step === 'upload' && (
              <div className="space-y-5">
                <div className="flex flex-col items-center justify-center rounded-[8px] border border-dashed border-[#D4D4D8] bg-[#F9FAFB] px-6 py-12 text-center">
                  <div className="flex h-10 w-10 items-center justify-center rounded-[8px] border border-[#E4E4E7] bg-white text-[#52525B]">
                    <Upload className="h-5 w-5" strokeWidth={1.65} />
                  </div>
                  <h3 className="mt-3 text-[15px] font-medium text-[#18181B]">
                    Select a contact file to import
                  </h3>
                  <p className="mt-1 text-[13px] text-[#71717A]">
                    Accepted formats: .csv, .xlsx, .vcf (max 5 MB)
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,.xlsx,.vcf"
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                  <Button
                    variant="primary"
                    className="mt-4"
                    disabled={loading}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <FileSpreadsheet className="h-4 w-4" strokeWidth={1.75} />
                    {loading ? 'Analyzing file...' : 'Choose File'}
                  </Button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[#E4E4E7] bg-white px-4 py-3">
                  <div>
                    <div className="text-[13.5px] font-medium text-[#18181B]">
                      Need a structured template?
                    </div>
                    <div className="text-[12px] text-[#71717A]">
                      Download a pre-formatted header template before uploading.
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleTemplateDownload('csv')}
                    >
                      <Download className="h-3.5 w-3.5 text-[#71717A]" />
                      CSV Template
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleTemplateDownload('xlsx')}
                    >
                      <Download className="h-3.5 w-3.5 text-[#71717A]" />
                      Excel Template
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {step === 'preview' && previewData && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#E4E4E7] bg-[#F9FAFB] px-4 py-2.5 text-[13px]">
                  <div>
                    <span className="font-medium text-[#18181B]">
                      {previewData.fileName}
                    </span>{' '}
                    · {previewData.totalRows} row
                    {previewData.totalRows === 1 ? '' : 's'} detected
                  </div>
                  <div className="flex items-center gap-3 text-[12px]">
                    {duplicatePreviewCount > 0 && (
                      <span className="font-medium text-[#B45309]">
                        {duplicatePreviewCount} potential duplicate(s)
                      </span>
                    )}
                    {invalidPreviewCount > 0 && (
                      <span className="font-medium text-[#DC2626]">
                        {invalidPreviewCount} invalid row(s)
                      </span>
                    )}
                  </div>
                </div>

                {/* Field Mapping */}
                <div>
                  <h4 className="mb-2 text-[12px] font-medium uppercase tracking-[0.04em] text-[#71717A]">
                    Column Mapping
                  </h4>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {previewData.headers.map((header) => (
                      <div
                        key={header}
                        className="flex items-center justify-between gap-2 rounded-[6px] border border-[#E4E4E7] px-3 py-2"
                      >
                        <span className="truncate text-[13px] font-medium text-[#18181B]">
                          {header}
                        </span>
                        <select
                          aria-label={`Map ${header}`}
                          value={mapping[header] ?? 'ignore'}
                          onChange={(e) =>
                            setMapping((prev) => ({
                              ...prev,
                              [header]: e.target.value,
                            }))
                          }
                          className="h-8 rounded-[6px] border border-[#E4E4E7] bg-white px-2 text-[12.5px] text-[#18181B]"
                        >
                          {previewData.targetFields.map((tf) => (
                            <option key={tf} value={tf}>
                              {TARGET_FIELD_LABELS[tf] ?? tf}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Duplicate Strategy */}
                <div>
                  <h4 className="mb-2 text-[12px] font-medium uppercase tracking-[0.04em] text-[#71717A]">
                    Duplicate Handling
                  </h4>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {[
                      {
                        id: 'skip' as const,
                        label: 'Skip duplicates',
                        desc: 'Preserve existing records',
                      },
                      {
                        id: 'update' as const,
                        label: 'Update existing',
                        desc: 'Overwrite matching contacts',
                      },
                      {
                        id: 'create_anyway' as const,
                        label: 'Import as new',
                        desc: 'Keep separate when email differs',
                      },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDuplicateStrategy(opt.id)}
                        className={`rounded-[6px] border p-2.5 text-left transition-colors ${
                          duplicateStrategy === opt.id
                            ? 'border-[#2563EB] bg-[#EFF6FF]/60'
                            : 'border-[#E4E4E7] bg-white hover:bg-[#F5F6F8]'
                        }`}
                      >
                        <div className="text-[13px] font-medium text-[#18181B]">
                          {opt.label}
                        </div>
                        <div className="text-[11.5px] text-[#71717A]">
                          {opt.desc}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Preview Table */}
                <div>
                  <h4 className="mb-2 text-[12px] font-medium uppercase tracking-[0.04em] text-[#71717A]">
                    Preview (First {Math.min(10, previewData.preview.length)} rows)
                  </h4>
                  <div className="overflow-x-auto rounded-[8px] border border-[#E4E4E7]">
                    <table className="w-full border-collapse text-left text-[12.5px]">
                      <thead className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[#71717A]">
                        <tr>
                          <th className="px-3 py-2 font-medium">#</th>
                          <th className="px-3 py-2 font-medium">Name</th>
                          <th className="px-3 py-2 font-medium">Email</th>
                          <th className="px-3 py-2 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4E4E7]">
                        {previewData.preview.slice(0, 10).map((row) => (
                          <tr key={row.rowIndex}>
                            <td className="px-3 py-2 text-[#71717A] tabular-nums">
                              {row.rowIndex}
                            </td>
                            <td className="px-3 py-2 font-medium text-[#18181B]">
                              {String(row.mapped.firstName ?? '')}{' '}
                              {String(row.mapped.lastName ?? '')}
                            </td>
                            <td className="px-3 py-2 text-[#52525B]">
                              {String(row.mapped.email ?? '—')}
                            </td>
                            <td className="px-3 py-2">
                              {!row.isValid ? (
                                <span className="text-[#DC2626]">
                                  {row.errors.join(', ')}
                                </span>
                              ) : row.duplicateMatches.length > 0 ? (
                                <span className="text-[#B45309]">
                                  Duplicate: {row.duplicateMatches[0].name}
                                </span>
                              ) : (
                                <span className="text-[#15803D]">Ready</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {step === 'result' && result && (
              <div className="space-y-4">
                <div className="flex items-start gap-3 rounded-[8px] border border-[#E4E4E7] bg-[#F9FAFB] p-4">
                  <CheckCircle2
                    className="mt-0.5 h-5 w-5 shrink-0 text-[#15803D]"
                    strokeWidth={1.75}
                  />
                  <div>
                    <div className="text-[15px] font-semibold text-[#18181B]">
                      {result.message}
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-3 text-[13px] sm:grid-cols-4">
                      <div>
                        <span className="text-[#71717A]">Added:</span>{' '}
                        <strong className="tabular-nums">{result.importedCount}</strong>
                      </div>
                      <div>
                        <span className="text-[#71717A]">Updated:</span>{' '}
                        <strong className="tabular-nums">{result.updatedCount}</strong>
                      </div>
                      <div>
                        <span className="text-[#71717A]">Skipped:</span>{' '}
                        <strong className="tabular-nums">{result.skippedCount}</strong>
                      </div>
                      <div>
                        <span className="text-[#71717A]">Invalid:</span>{' '}
                        <strong className="tabular-nums">{result.invalidCount}</strong>
                      </div>
                    </div>
                  </div>
                </div>

                {result.invalidDetails.length > 0 && (
                  <div className="rounded-[8px] border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-[12.5px] text-[#DC2626]">
                    <div className="font-medium">Invalid Rows</div>
                    <ul className="mt-1.5 space-y-1">
                      {result.invalidDetails.map((item) => (
                        <li key={item.row}>
                          Row {item.row}: {item.errors.join(', ')}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-[#E4E4E7] px-6 py-4">
            {step === 'preview' && (
              <>
                <Button
                  variant="secondary"
                  onClick={resetWizard}
                  disabled={loading}
                >
                  Back
                </Button>
                <Button
                  variant="primary"
                  onClick={handleCommit}
                  disabled={loading}
                >
                  {loading
                    ? 'Importing...'
                    : `Import ${previewData?.totalRows ?? 0} Contacts`}
                </Button>
              </>
            )}
            {step === 'upload' && (
              <Button variant="secondary" onClick={() => handleClose(false)}>
                Close
              </Button>
            )}
            {step === 'result' && (
              <Button variant="primary" onClick={() => handleClose(false)}>
                Done
              </Button>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
