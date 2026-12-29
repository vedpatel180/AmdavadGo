import { Camera, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import type { StopScanResult } from '../types/transit';
import type { Translations } from '../utils/i18n';
import { RouteBadge } from './RouteBadge';

interface StopScannerModalProps {
  open: boolean;
  onClose: () => void;
  onOpenStopDepartures: (stopId: string) => void;
  t: Translations;
}

/** Generate a realistic civic Ahmedabad bus stop signboard PNG on canvas for instant testing */
function generateSampleSignboardDataUrl(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 760;
  canvas.height = 440;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Frame background
  ctx.fillStyle = '#F4F5F6';
  ctx.fillRect(0, 0, 760, 440);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(28, 28, 704, 384);
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, 704, 384);

  // Header bar (Janmarg Crimson)
  ctx.fillStyle = '#B91C1C';
  ctx.fillRect(28, 28, 704, 96);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('NEHRUNAGAR BRTS / AMTS', 58, 82);
  ctx.font = '600 18px sans-serif';
  ctx.fillText('PLATFORM P2 · WEST / NORTHBOUND · LOW-FLOOR BAY', 58, 110);

  // Route table
  const rows = [
    { net: 'BRTS', code: '1', dest: 'Maninagar -> RTO -> Ranip', freq: 'Every 4 min', last: '23:15', color: '#B91C1C' },
    { net: 'BRTS', code: '2', dest: 'Bopal -> Iskcon -> Kalupur Stn', freq: 'Every 5 min', last: '23:10', color: '#B91C1C' },
    { net: 'BRTS', code: '5', dest: 'Vasna -> Sola Bhagwat -> Sabarmati', freq: 'Every 7 min', last: '22:30', color: '#B91C1C' },
    { net: 'AMTS', code: '40', dest: 'Science City -> Shivranjani -> Vasna', freq: 'Every 9 min', last: '22:15', color: '#D97706' },
  ];

  rows.forEach((r, idx) => {
    const y = 160 + idx * 60;
    ctx.fillStyle = r.color;
    ctx.fillRect(58, y - 24, 92, 34);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(`${r.net} ${r.code}`, 68, y - 1);

    ctx.fillStyle = '#111315';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(r.dest, 170, y - 1);

    ctx.fillStyle = '#475569';
    ctx.font = '600 16px monospace';
    ctx.fillText(`${r.freq} | Last: ${r.last}`, 510, y - 1);

    if (idx < rows.length - 1) {
      ctx.strokeStyle = '#E2E4E7';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(58, y + 20);
      ctx.lineTo(702, y + 20);
      ctx.stroke();
    }
  });

  return canvas.toDataURL('image/png');
}

export function StopScannerModal({
  open,
  onClose,
  onOpenStopDepartures,
  t,
}: StopScannerModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<StopScanResult | null>(null);

  if (!open) return null;

  const scanDataUrl = async (dataUrl: string, mimeType: string) => {
    setPreviewUrl(dataUrl);
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const resp = await fetch('/api/scan-stop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: dataUrl, mimeType }),
      });
      const data = (await resp.json()) as Partial<StopScanResult> & { error?: string };
      if (!resp.ok || data.error) {
        setError(data.error || 'Could not analyze the signboard photo.');
      } else {
        setResult(data as StopScanResult);
      }
    } catch {
      setError('Network error while scanning the bus stop board.');
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setError('Please choose an image smaller than 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        scanDataUrl(reader.result, file.type || 'image/jpeg');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleTrySample = () => {
    const sampleUrl = generateSampleSignboardDataUrl();
    if (sampleUrl) {
      scanDataUrl(sampleUrl, 'image/png');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.scannerTitle}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close scanner modal"
        className="fixed inset-0 bg-black/45 cursor-default"
      />

      <div className="relative z-10 w-full max-w-[460px] max-h-[90vh] overflow-y-auto civic-scroll bg-white dark:bg-[#181A1E] border border-[#D4D7DC] dark:border-[#30343D] rounded-[6px]">
        <div className="px-4 py-3 border-b border-[#E2E4E7] dark:border-[#2A2D33] flex items-start justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-bold text-[#111315] dark:text-[#F3F4F6]">
              {t.scannerTitle}
            </h2>
            <p className="text-[11px] text-[#525866] dark:text-[#9CA3AF]">{t.scannerSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scanner"
            className="h-8 w-8 inline-flex items-center justify-center rounded-[4px] border border-[#E2E4E7] dark:border-[#323640] text-[#374151] dark:text-[#E5E7EB] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            className="sr-only"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="h-10 inline-flex items-center justify-center gap-1.5 px-3 rounded-[4px] bg-[#111315] dark:bg-[#F3F4F6] text-white dark:text-[#111315] text-[12px] font-semibold cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.uploadPhoto}</span>
            </button>

            <button
              type="button"
              onClick={handleTrySample}
              className="h-10 inline-flex items-center justify-center gap-1.5 px-3 rounded-[4px] border border-[#D4D7DC] dark:border-[#3A3F4A] bg-white dark:bg-[#202329] text-[#111315] dark:text-[#F3F4F6] text-[12px] font-semibold cursor-pointer"
            >
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.trySampleBoard}</span>
            </button>
          </div>

          {previewUrl && (
            <div className="border border-[#E2E4E7] dark:border-[#2F333C] rounded-[4px] overflow-hidden bg-[#F4F5F6] dark:bg-[#121315]">
              <img
                src={previewUrl}
                alt="Uploaded bus stop board preview"
                className="w-full max-h-48 object-contain"
              />
            </div>
          )}

          {loading && (
            <div className="py-4 text-center text-[12px] font-medium text-[#525866] dark:text-[#9CA3AF]">
              {t.analyzingBoard}
            </div>
          )}

          {error && (
            <div className="p-3 rounded-[4px] bg-[#FEF2F2] dark:bg-[#2A1517] border border-[#FECACA] dark:border-[#5C2328] text-[12px] text-[#991B1B] dark:text-[#FCA5A5]">
              {error}
            </div>
          )}

          {result && (
            <div className="border border-[#E2E4E7] dark:border-[#2F333C] rounded-[4px] overflow-hidden">
              <div className="px-3 py-2.5 bg-[#F4F5F6] dark:bg-[#14161A] border-b border-[#E2E4E7] dark:border-[#2F333C] flex items-center justify-between gap-2">
                <div>
                  <div className="text-[13px] font-bold text-[#111315] dark:text-[#F3F4F6]">
                    {result.stopName}
                  </div>
                  <div className="text-[11px] text-[#525866] dark:text-[#9CA3AF]">
                    {result.networkDetected} · Confidence: {result.confidence}
                  </div>
                </div>
                {result.matchedStopId && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenStopDepartures(result.matchedStopId!);
                      onClose();
                    }}
                    className="px-2.5 py-1 rounded-[3px] bg-[#B91C1C] text-white text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                  >
                    {t.viewStopBoard}
                  </button>
                )}
              </div>

              {result.buses.length > 0 && (
                <div className="divide-y divide-[#ECEDEF] dark:divide-[#24272F]">
                  {result.buses.map((bus, i) => (
                    <div key={i} className="px-3 py-2 flex items-center justify-between gap-2 text-[12px]">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <RouteBadge network={bus.network} code={bus.routeCode} size="sm" />
                          <span className="font-medium text-[#111315] dark:text-[#F3F4F6] truncate">
                            {bus.destination}
                          </span>
                        </div>
                        {bus.frequencyMins && (
                          <div className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
                            {bus.frequencyMins}
                          </div>
                        )}
                      </div>
                      <div className="text-right font-mono text-[11px] tabular-nums text-[#374151] dark:text-[#CBD5E1] shrink-0">
                        Last {bus.lastBusTonight}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {result.rawSummary && (
                <p className="px-3 py-2 text-[11px] text-[#525866] dark:text-[#9CA3AF] border-t border-[#ECEDEF] dark:border-[#24272F]">
                  {result.rawSummary}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
