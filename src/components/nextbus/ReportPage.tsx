import { Camera, CheckCircle2, ShieldAlert, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { STATIONS, STATION_MAP, getStationName } from '../../data/nextbusSeed';
import type { BarrierDraftResult, BarrierReport, Lang } from '../../types/nextbus';
import type { NextBusStrings } from '../../utils/nextbusI18n';

interface ReportPageProps {
  lang: Lang;
  t: NextBusStrings;
  barrierReports: BarrierReport[];
  onSubmitted: (reports: BarrierReport[], created?: BarrierReport) => void;
}

/** Generate a clean synthetic sample broken-ramp photo on canvas for instant project demos */
function createSampleBarrierImage(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 380;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Pavement
  ctx.fillStyle = '#D4D7DB';
  ctx.fillRect(0, 0, 640, 380);
  // Ramp slope
  ctx.fillStyle = '#B8BEC7';
  ctx.beginPath();
  ctx.moveTo(80, 320);
  ctx.lineTo(540, 320);
  ctx.lineTo(480, 120);
  ctx.lineTo(140, 120);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#6B7280';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Tactile yellow strip
  ctx.fillStyle = '#EAB308';
  ctx.fillRect(140, 290, 340, 22);

  // Simulated crack & obstruction cones
  ctx.strokeStyle = '#1F2937';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(220, 160);
  ctx.lineTo(295, 220);
  ctx.lineTo(380, 210);
  ctx.stroke();

  // Construction barricade blocking half the ramp
  ctx.fillStyle = '#F28C28';
  ctx.fillRect(230, 145, 210, 40);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(265, 145, 28, 40);
  ctx.fillRect(345, 145, 28, 40);
  ctx.fillStyle = '#12355B';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('SAMPLE: RAMP BLOCKED / REPAIR', 155, 65);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = '#374151';
  ctx.fillText('College demo photo — no real faces or people shown', 135, 92);

  return canvas.toDataURL('image/png');
}

export function ReportPage({ lang, t, barrierReports, onSubmitted }: ReportPageProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [stationId, setStationId] = useState('anjali');
  const [privacyConfirmed, setPrivacyConfirmed] = useState(false);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [photoMime, setPhotoMime] = useState<string>('image/png');
  const [riderNote, setRiderNote] = useState('');

  // Draft state (editable and confirmed by rider before saving)
  const [draftLoading, setDraftLoading] = useState(false);
  const [draftMsg, setDraftMsg] = useState<string | null>(null);
  const [faceWarning, setFaceWarning] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<BarrierReport['category']>('broken_ramp');
  const [severity, setSeverity] = useState<BarrierReport['severity']>('medium');
  const [description, setDescription] = useState('');
  const [suggestedAction, setSuggestedAction] = useState('');

  const [submitBusy, setSubmitBusy] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setErrorMsg('Please select a photo smaller than 4 MB.');
      return;
    }
    setErrorMsg(null);
    setPhotoMime(file.type || 'image/jpeg');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUseSample = () => {
    setErrorMsg(null);
    setPrivacyConfirmed(true);
    setPhotoMime('image/png');
    setPhotoDataUrl(createSampleBarrierImage());
    if (!riderNote) setRiderNote('Barricade and cracked tiles blocking the west ramp.');
  };

  const handleDraftWithAI = async () => {
    if (!photoDataUrl) {
      setErrorMsg('Choose or generate a photo first.');
      return;
    }
    setDraftLoading(true);
    setErrorMsg(null);
    setDraftMsg(null);
    setFaceWarning(false);

    try {
      const resp = await fetch('/api/ai/barrier-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: photoDataUrl,
          mimeType: photoMime,
          stationId,
          riderNote,
        }),
      });
      const data = (await resp.json()) as Partial<BarrierDraftResult> & { error?: string; unavailable?: boolean };
      if (!resp.ok || data.error) {
        // Fallback manual editable draft so the flow still works without AI
        setTitle(title || 'Blocked / damaged wheelchair ramp');
        setCategory('broken_ramp');
        setSeverity('high');
        setDescription(description || riderNote || 'Obstacle detected along station ramp approach. Please review and confirm details.');
        setSuggestedAction(suggestedAction || 'Inspect ramp surface and clear temporary obstruction.');
        setDraftMsg(data.error || 'AI unavailable — filled a manual editable draft for you to review.');
      } else {
        setTitle(data.title || '');
        setCategory(data.category || 'other');
        setSeverity(data.severity || 'medium');
        setDescription(data.description || '');
        setSuggestedAction(data.suggestedAction || '');
        setFaceWarning(Boolean(data.possibleFaceWarning));
        setDraftMsg('AI drafted the report below. Please review, edit if needed, and confirm to submit.');
      }
    } catch {
      setDraftMsg('Network error reaching AI. You can fill in the report manually below.');
    } finally {
      setDraftLoading(false);
    }
  };

  const handleConfirmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!privacyConfirmed) {
      setErrorMsg('Please confirm the privacy checkbox (no faces photographed).');
      return;
    }
    if (!title.trim() || !description.trim()) {
      setErrorMsg('Please provide a report title and description before submitting.');
      return;
    }
    setSubmitBusy(true);
    setErrorMsg(null);
    setSubmittedSuccess(null);

    try {
      const resp = await fetch('/api/barrier-reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stationId,
          category,
          severity,
          title: title.trim(),
          description: description.trim(),
          suggestedAction: suggestedAction.trim(),
          hasPhoto: Boolean(photoDataUrl),
          photoDataUrl: photoDataUrl && photoDataUrl.length < 280_000 ? photoDataUrl : undefined,
        }),
      });
      const data = (await resp.json()) as { report?: BarrierReport; barrierReports?: BarrierReport[]; error?: string };
      if (!resp.ok || !data.barrierReports) {
        setErrorMsg(data.error || 'Could not submit report.');
      } else {
        onSubmitted(data.barrierReports, data.report);
        setSubmittedSuccess('Anonymous barrier report submitted.');
        setTitle('');
        setDescription('');
        setSuggestedAction('');
        setRiderNote('');
        setPhotoDataUrl(null);
        setDraftMsg(null);
      }
    } catch {
      setErrorMsg('Network error while submitting report.');
    } finally {
      setSubmitBusy(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-4 pb-24 space-y-4">
      <div className="bg-white border border-[#D4D8D2] rounded-[8px] p-4 space-y-4">
        <div>
          <h1 className="text-[22px] font-bold text-[#12355B]">{t.reportTitle}</h1>
          <p className="text-[13px] text-[#4B5563] mt-0.5">{t.reportSubtitle}</p>
        </div>

        {/* Mandatory Privacy Notice */}
        <div className="p-3 rounded-[6px] bg-[#FFF8EB] border border-[#F28C28] text-[13px] text-[#1C1C1C] flex items-start gap-2.5">
          <ShieldAlert className="h-5 w-5 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-2">
            <p className="font-semibold">{t.privacyNoFaces}</p>
            <label className="inline-flex items-start gap-2 cursor-pointer text-[13px]">
              <input
                type="checkbox"
                checked={privacyConfirmed}
                onChange={(e) => setPrivacyConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#12355B]"
              />
              <span>I confirm this photo contains no faces or personal details, and I agree to attach it anonymously.</span>
            </label>
          </div>
        </div>

        {/* Station & Photo Upload */}
        <div className="space-y-3">
          <div>
            <label htmlFor="report-station" className="block text-[12px] font-semibold text-[#12355B] mb-1">
              Station
            </label>
            <select
              id="report-station"
              value={stationId}
              onChange={(e) => setStationId(e.target.value)}
              className="w-full min-h-[46px] px-3 rounded-[6px] border border-[#CBD0C8] bg-white text-[14px] font-medium"
            >
              {STATIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {getStationName(s, lang)}
                </option>
              ))}
            </select>
          </div>

          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFilePicked}
            className="sr-only"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                if (!privacyConfirmed) {
                  setErrorMsg('Confirm the privacy checkbox above before opening your camera or photos.');
                  return;
                }
                fileRef.current?.click();
              }}
              className="min-h-[46px] inline-flex items-center justify-center gap-2 px-3 rounded-[6px] bg-[#12355B] text-white text-[13px] font-semibold cursor-pointer"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>{t.uploadPhoto}</span>
            </button>
            <button
              type="button"
              onClick={handleUseSample}
              className="min-h-[46px] inline-flex items-center justify-center gap-2 px-3 rounded-[6px] border border-[#12355B] bg-white text-[#12355B] text-[13px] font-semibold cursor-pointer"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              <span>{t.sampleBarrierBtn}</span>
            </button>
          </div>

          {photoDataUrl && (
            <div className="rounded-[6px] overflow-hidden border border-[#CBD0C8] bg-[#F7F7F2]">
              <img src={photoDataUrl} alt="Barrier photo preview" className="w-full max-h-56 object-contain" />
            </div>
          )}

          <div>
            <label htmlFor="report-note" className="block text-[12px] font-semibold text-[#12355B] mb-1">
              Short note (optional)
            </label>
            <input
              id="report-note"
              type="text"
              value={riderNote}
              onChange={(e) => setRiderNote(e.target.value)}
              placeholder="e.g. West side ramp blocked by barricade"
              className="w-full min-h-[44px] px-3 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[14px]"
            />
          </div>

          <button
            type="button"
            disabled={draftLoading || !photoDataUrl}
            onClick={handleDraftWithAI}
            className="w-full min-h-[46px] rounded-[6px] bg-[#F28C28] hover:bg-[#DE7B1A] disabled:opacity-50 text-[#1C1C1C] font-bold text-[14px] cursor-pointer"
          >
            {draftLoading ? 'Drafting report...' : t.draftWithAI}
          </button>

          {faceWarning && (
            <div className="p-3 rounded-[6px] bg-[#FEE2E2] border border-[#FCA5A5] text-[12px] font-semibold text-[#7F1D1D]">
              Warning: A human face may be visible in this photo. Please crop or retake without faces before submitting.
            </div>
          )}

          {draftMsg && (
            <div className="p-3 rounded-[6px] bg-[#EFF6FF] border border-[#93C5FD] text-[12px] text-[#12355B]">
              {draftMsg}
            </div>
          )}
        </div>

        {/* Review & Confirm Form */}
        <form onSubmit={handleConfirmSubmit} className="border-t border-[#E5E7E2] pt-4 space-y-3">
          <h2 className="text-[15px] font-bold text-[#12355B]">Review &amp; confirm report</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label htmlFor="br-cat" className="block text-[12px] font-semibold text-[#4B5563] mb-1">
                Category
              </label>
              <select
                id="br-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as BarrierReport['category'])}
                className="w-full min-h-[44px] px-3 rounded-[6px] border border-[#CBD0C8] bg-white text-[13px]"
              >
                <option value="broken_ramp">Broken ramp</option>
                <option value="blocked_path">Blocked path</option>
                <option value="elevator_out">Elevator out of order</option>
                <option value="lighting">Poor lighting</option>
                <option value="missing_sign">Missing signage</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div>
              <label htmlFor="br-sev" className="block text-[12px] font-semibold text-[#4B5563] mb-1">
                Severity
              </label>
              <select
                id="br-sev"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as BarrierReport['severity'])}
                className="w-full min-h-[44px] px-3 rounded-[6px] border border-[#CBD0C8] bg-white text-[13px]"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="br-title" className="block text-[12px] font-semibold text-[#4B5563] mb-1">
              Report title
            </label>
            <input
              id="br-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Short summary of the barrier"
              className="w-full min-h-[44px] px-3 rounded-[6px] border border-[#CBD0C8] bg-white text-[14px]"
            />
          </div>

          <div>
            <label htmlFor="br-desc" className="block text-[12px] font-semibold text-[#4B5563] mb-1">
              Description
            </label>
            <textarea
              id="br-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe exact location and accessibility impact"
              className="w-full p-3 rounded-[6px] border border-[#CBD0C8] bg-white text-[14px]"
            />
          </div>

          <div>
            <label htmlFor="br-action" className="block text-[12px] font-semibold text-[#4B5563] mb-1">
              Suggested action
            </label>
            <input
              id="br-action"
              type="text"
              value={suggestedAction}
              onChange={(e) => setSuggestedAction(e.target.value)}
              placeholder="e.g. Install temporary metal ramp plate"
              className="w-full min-h-[44px] px-3 rounded-[6px] border border-[#CBD0C8] bg-white text-[14px]"
            />
          </div>

          {errorMsg && (
            <div className="p-3 rounded-[6px] bg-[#FEE2E2] border border-[#FCA5A5] text-[13px] text-[#7F1D1D]">
              {errorMsg}
            </div>
          )}

          {submittedSuccess && (
            <div className="p-3 rounded-[6px] bg-[#DCFCE7] border border-[#86EFAC] text-[13px] font-semibold text-[#14532D] inline-flex items-center gap-2 w-full">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{submittedSuccess}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitBusy}
            className="w-full min-h-[48px] rounded-[6px] bg-[#12355B] hover:bg-[#0D2744] disabled:opacity-50 text-white font-bold text-[15px] cursor-pointer"
          >
            {submitBusy ? 'Submitting...' : t.confirmSubmit}
          </button>
        </form>
      </div>

      {/* Recent Anonymous Reports */}
      <div className="bg-white border border-[#D4D8D2] rounded-[8px] p-4 space-y-3">
        <h2 className="text-[16px] font-bold text-[#12355B]">Recent barrier reports (anonymous)</h2>
        {barrierReports.length === 0 ? (
          <p className="text-[13px] text-[#4B5563]">No barrier reports submitted yet.</p>
        ) : (
          <div className="divide-y divide-[#E5E7E2]">
            {barrierReports.map((r) => (
              <article key={r.id} className="py-3 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[14px] font-bold text-[#1C1C1C]">{r.title}</span>
                  <span
                    className={`px-2 py-0.5 rounded-[4px] text-[11px] font-bold uppercase ${
                      r.severity === 'high'
                        ? 'bg-[#FEE2E2] text-[#7F1D1D]'
                        : r.severity === 'medium'
                          ? 'bg-[#FEF3C7] text-[#78350F]'
                          : 'bg-[#E5E7E2] text-[#1C1C1C]'
                    }`}
                  >
                    {r.severity}
                  </span>
                </div>
                <div className="text-[12px] font-semibold text-[#12355B]">
                  {STATION_MAP[r.stationId]?.name || r.stationId} · {r.category.replace('_', ' ')} · {r.status}
                </div>
                <p className="text-[13px] text-[#4B5563]">{r.description}</p>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
