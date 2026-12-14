import { useEffect, useMemo, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import QRCode from 'qrcode';
import { Download, Printer, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { buildVCardString } from '@/lib/format';
import type { Contact } from '@/types/contact';

interface QrShareDialogProps {
  contact: Contact | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function QrShareDialog({
  contact,
  open,
  onOpenChange,
}: QrShareDialogProps) {
  const [includePhone, setIncludePhone] = useState(true);
  const [includeEmail, setIncludeEmail] = useState(true);
  const [includeCompany, setIncludeCompany] = useState(true);
  const [includeAddress, setIncludeAddress] = useState(true);
  const [includeWebsite, setIncludeWebsite] = useState(true);
  const [includeBirthday, setIncludeBirthday] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const vcard = useMemo(() => {
    if (!contact) return '';
    return buildVCardString(contact, {
      includePhone,
      includeEmail,
      includeCompany,
      includeAddress,
      includeWebsite,
      includeBirthday,
    });
  }, [
    contact,
    includePhone,
    includeEmail,
    includeCompany,
    includeAddress,
    includeWebsite,
    includeBirthday,
  ]);

  useEffect(() => {
    if (!open || !vcard) return;
    QRCode.toDataURL(vcard, {
      width: 240,
      margin: 2,
      color: { dark: '#18181B', light: '#FFFFFF' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));

    if (canvasRef.current) {
      QRCode.toCanvas(canvasRef.current, vcard, {
        width: 400,
        margin: 2,
        color: { dark: '#18181B', light: '#FFFFFF' },
      }).catch(() => {});
    }
  }, [open, vcard]);

  if (!contact) return null;

  const fullName = `${contact.firstName} ${contact.lastName}`.trim();

  const handleDownloadPng = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `${fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-qr.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handlePrint = () => {
    if (!qrDataUrl) return;
    const win = window.open('', '_blank', 'width=480,height=620');
    if (!win) {
      window.print();
      return;
    }
    win.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>${fullName} — ContactX QR</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; padding: 32px; text-align: center; color: #18181B; }
            h1 { font-size: 20px; margin: 0 0 4px; }
            p { font-size: 13px; color: #71717A; margin: 0 0 20px; }
            img { width: 240px; height: 240px; border: 1px solid #E4E4E7; border-radius: 8px; padding: 8px; }
            pre { text-align: left; background: #F9FAFB; border: 1px solid #E4E4E7; border-radius: 6px; padding: 12px; font-size: 11px; margin-top: 20px; white-space: pre-wrap; }
          </style>
        </head>
        <body>
          <h1>${fullName}</h1>
          <p>${[contact.jobTitle, contact.company].filter(Boolean).join(' · ')}</p>
          <img src="${qrDataUrl}" alt="Contact QR Code" />
          <pre>${vcard}</pre>
          <script>window.onload = function() { window.print(); }</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="cx-overlay fixed inset-0 z-50 bg-[#18181B]/25" />
        <Dialog.Content
          aria-describedby={undefined}
          className="cx-modal fixed left-1/2 top-1/2 z-50 w-[calc(100vw-32px)] max-w-[560px] rounded-[8px] border border-[#E4E4E7] bg-white shadow-[0_16px_40px_rgba(24,24,27,0.14)] focus:outline-none"
        >
          <div className="flex items-center justify-between border-b border-[#E4E4E7] px-6 py-4">
            <Dialog.Title className="text-[16px] font-semibold text-[#18181B]">
              Share Contact via QR Code
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close QR dialog"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[#71717A] hover:bg-[#F5F6F8] hover:text-[#18181B]"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </Dialog.Close>
          </div>

          <div className="grid gap-6 p-6 sm:grid-cols-[220px_1fr]">
            <div className="flex flex-col items-center">
              <div className="flex h-[216px] w-[216px] items-center justify-center rounded-[8px] border border-[#E4E4E7] bg-white p-3">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR code for ${fullName}`}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <span className="text-[12px] text-[#A1A1AA]">Generating...</span>
                )}
              </div>
              <canvas ref={canvasRef} className="hidden" />
              <p className="mt-2.5 text-center text-[12px] text-[#71717A]">
                Generated locally as vCard 3.0
              </p>
            </div>

            <div className="space-y-4 min-w-0">
              <div>
                <div className="text-[12px] font-medium uppercase tracking-[0.04em] text-[#71717A]">
                  Fields to include
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                  <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[#18181B]">
                    <Checkbox
                      checked={includeEmail}
                      onCheckedChange={setIncludeEmail}
                    />
                    <span>Email</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[#18181B]">
                    <Checkbox
                      checked={includePhone}
                      onCheckedChange={setIncludePhone}
                    />
                    <span>Phone</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[#18181B]">
                    <Checkbox
                      checked={includeCompany}
                      onCheckedChange={setIncludeCompany}
                    />
                    <span>Company</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[#18181B]">
                    <Checkbox
                      checked={includeAddress}
                      onCheckedChange={setIncludeAddress}
                    />
                    <span>Address</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[#18181B]">
                    <Checkbox
                      checked={includeWebsite}
                      onCheckedChange={setIncludeWebsite}
                    />
                    <span>Website</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[#18181B]">
                    <Checkbox
                      checked={includeBirthday}
                      onCheckedChange={setIncludeBirthday}
                    />
                    <span>Birthday</span>
                  </label>
                </div>
              </div>

              <div>
                <div className="text-[12px] font-medium uppercase tracking-[0.04em] text-[#71717A]">
                  vCard Preview
                </div>
                <pre className="mt-1.5 max-h-[130px] overflow-auto rounded-[6px] border border-[#E4E4E7] bg-[#F9FAFB] p-2.5 text-[11px] leading-4 text-[#52525B]">
                  {vcard}
                </pre>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-[#E4E4E7] px-6 py-4">
            <Button variant="secondary" onClick={handlePrint}>
              <Printer className="h-3.5 w-3.5 text-[#71717A]" strokeWidth={1.75} />
              Print
            </Button>
            <Button variant="primary" onClick={handleDownloadPng}>
              <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
              Download PNG
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
