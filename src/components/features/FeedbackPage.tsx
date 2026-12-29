import { Star, Upload } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { STATIONS } from '../../data/nextbusSeed';
import { ROUTES } from '../../data/transitData';
import {
  loadFeedbackList,
  submitFeedbackEntry,
  uploadFeaturePhoto,
} from '../../lib/featuresService';
import type { FeedbackCategory, FeedbackEntry, ServiceType } from '../../types/features';

interface FeedbackPageProps {
  uid: string;
  authorName: string;
}

const FB_CATEGORIES: Array<{ id: FeedbackCategory; label: string }> = [
  { id: 'poor_service', label: 'Poor bus service' },
  { id: 'bus_delay', label: 'Bus delays' },
  { id: 'driver_behaviour', label: 'Driver behaviour' },
  { id: 'cleanliness', label: 'Cleanliness' },
  { id: 'overcrowding', label: 'Overcrowding' },
  { id: 'stop_maintenance', label: 'Bus stop maintenance' },
  { id: 'safety', label: 'Safety concern' },
  { id: 'other', label: 'Other' },
];

export function FeedbackPage({ uid, authorName }: FeedbackPageProps) {
  const [list, setList] = useState<FeedbackEntry[]>([]);
  const [serviceType, setServiceType] = useState<ServiceType>('BRTS');
  const [routeCode, setRouteCode] = useState('1');
  const [busNumber, setBusNumber] = useState('');
  const [stopName, setStopName] = useState(STATIONS[0]?.name || 'RTO Circle');
  const [rating, setRating] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [category, setCategory] = useState<FeedbackCategory>('bus_delay');
  const [description, setDescription] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [lastSubmitTs, setLastSubmitTs] = useState(0);

  useEffect(() => {
    void loadFeedbackList().then(setList);
  }, []);

  const routeOptions = useMemo(
    () => ROUTES.filter((r) => r.network === serviceType),
    [serviceType],
  );

  const avgByRoute = useMemo(() => {
    const map = new Map<string, { sum: number; count: number }>();
    for (const f of list) {
      const k = `${f.serviceType} ${f.routeCode}`;
      const prev = map.get(k) ?? { sum: 0, count: 0 };
      map.set(k, { sum: prev.sum + f.rating, count: prev.count + 1 });
    }
    return Array.from(map.entries())
      .map(([route, v]) => ({ route, avg: (v.sum / v.count).toFixed(1), count: v.count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [list]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (!description.trim()) {
      setNotice({ kind: 'err', text: 'Please enter a short description of your feedback.' });
      return;
    }
    if (Date.now() - lastSubmitTs < 30_000) {
      setNotice({ kind: 'err', text: 'Rate limit: please wait 30 seconds before submitting another review.' });
      return;
    }

    setBusy(true);
    try {
      let photoUrl: string | undefined;
      let photoMode: 'storage' | 'local_preview' | 'none' = 'none';
      if (photoFile) {
        const up = await uploadFeaturePhoto('feedback', uid, photoFile);
        if (up) {
          photoUrl = up.url;
          photoMode = up.mode;
        }
      }

      const entry: FeedbackEntry = {
        id: `fb_${Date.now()}`,
        uid,
        authorName: authorName || 'Passenger',
        serviceType,
        busNumber: busNumber.trim().slice(0, 24),
        routeCode,
        stopName,
        rating,
        category,
        description: description.trim().slice(0, 800),
        photoUrl,
        createdAt: new Date().toISOString(),
      };
      const res = await submitFeedbackEntry(entry, photoMode);
      setList((prev) => [entry, ...prev]);
      setLastSubmitTs(Date.now());
      setDescription('');
      setBusNumber('');
      setPhotoFile(null);
      setNotice({
        kind: 'ok',
        text: res.synced
          ? 'Feedback submitted! Thank you for helping improve Amdavad transit.'
          : 'Feedback saved locally (syncs once Firestore rules are deployed).',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-1 sm:px-0 py-2 space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-4">
        {/* Feedback Form */}
        <section className="bg-white border border-[#D4D8D2] rounded-[8px] p-4 space-y-3">
          <h1 className="text-[20px] font-bold text-[#12355B]">Feedback &amp; Ratings</h1>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <select
                value={serviceType}
                onChange={(e) => {
                  const next = e.target.value as ServiceType;
                  setServiceType(next);
                  const first = ROUTES.find((r) => r.network === next);
                  if (first) setRouteCode(first.code);
                }}
                className="min-h-[40px] px-2.5 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
              >
                <option value="BRTS">BRTS</option>
                <option value="AMTS">AMTS</option>
              </select>
              <select
                value={routeCode}
                onChange={(e) => setRouteCode(e.target.value)}
                className="min-h-[40px] px-2.5 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
              >
                {routeOptions.map((r) => (
                  <option key={r.id} value={r.code}>Route {r.code}</option>
                ))}
              </select>
              <input
                type="text"
                value={busNumber}
                onChange={(e) => setBusNumber(e.target.value)}
                placeholder="Bus no. (optional)"
                className="col-span-2 sm:col-span-1 min-h-[40px] px-2.5 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={stopName}
                onChange={(e) => setStopName(e.target.value)}
                className="min-h-[40px] px-2.5 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
              >
                {STATIONS.slice(0, 40).map((s) => (
                  <option key={s.id} value={s.name}>{s.name}</option>
                ))}
              </select>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as FeedbackCategory)}
                className="min-h-[40px] px-2.5 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
              >
                {FB_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </div>

            {/* 5-star interactive rating */}
            <div className="flex items-center gap-1.5">
              <span className="text-[12px] font-semibold text-[#12355B] mr-1">Your rating:</span>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  aria-label={`${star} star${star === 1 ? '' : 's'}`}
                  aria-pressed={rating === star}
                  onClick={() => setRating(star as 1 | 2 | 3 | 4 | 5)}
                  className="p-1 cursor-pointer"
                >
                  <Star
                    className={`h-6 w-6 ${
                      star <= rating ? 'fill-[#F28C28] text-[#F28C28]' : 'text-[#CBD0C8]'
                    }`}
                  />
                </button>
              ))}
              <span className="font-mono text-[13px] font-bold text-[#12355B] ml-1">{rating}/5</span>
            </div>

            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Share details about bus timeliness, cleanliness, driver behaviour, or stop condition..."
              className="w-full p-2.5 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#12355B] cursor-pointer">
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>{photoFile ? photoFile.name : 'Attach photo (optional)'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[42px] px-5 rounded-[6px] bg-[#F28C28] text-[#12355B] font-bold text-[13px] cursor-pointer disabled:opacity-60"
              >
                {busy ? 'Submitting...' : 'Submit Feedback'}
              </button>
            </div>
            {notice && (
              <div
                className={`p-2.5 rounded-[6px] text-[12px] font-semibold border ${
                  notice.kind === 'ok'
                    ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#14532D]'
                    : 'bg-[#FEE2E2] border-[#FCA5A5] text-[#7F1D1D]'
                }`}
              >
                {notice.text}
              </div>
            )}
          </form>
        </section>

        {/* Average Route Ratings */}
        <section className="bg-white border border-[#D4D8D2] rounded-[8px] p-4 space-y-3">
          <h2 className="text-[16px] font-bold text-[#12355B]">Average Route Ratings</h2>
          {avgByRoute.length === 0 ? (
            <p className="text-[13px] text-[#4B5563]">Submit the first rating for any BRTS or AMTS route.</p>
          ) : (
            <div className="divide-y divide-[#E5E7E2]">
              {avgByRoute.map((item) => (
                <div key={item.route} className="py-2.5 flex items-center justify-between text-[13px]">
                  <span className="font-bold text-[#12355B]">{item.route}</span>
                  <span className="inline-flex items-center gap-1 font-mono font-bold text-[#B45309]">
                    <Star className="h-4 w-4 fill-[#F28C28] text-[#F28C28]" aria-hidden="true" />
                    {item.avg} <span className="text-[#4B5563] font-normal">({item.count})</span>
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recent Feedback & Official Responses */}
      <section className="bg-white border border-[#D4D8D2] rounded-[8px] p-4 space-y-3">
        <h2 className="text-[16px] font-bold text-[#12355B]">Submitted Feedback &amp; Responses</h2>
        {list.length === 0 ? (
          <p className="text-[13px] text-[#4B5563]">No feedback submitted yet.</p>
        ) : (
          <div className="divide-y divide-[#E5E7E2]">
            {list.map((f) => (
              <div key={f.id} className="py-3 space-y-1.5 text-[13px]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-[#12355B] text-white font-mono text-[11px] font-bold">
                      {f.serviceType} {f.routeCode}
                    </span>
                    <span className="font-semibold text-[#12355B]">{f.stopName}</span>
                    <span className="text-[11px] text-[#4B5563]">· {f.category.replace(/_/g, ' ')}</span>
                  </div>
                  <span className="font-mono font-bold text-[#B45309]">{f.rating} ★</span>
                </div>
                <p className="text-[#1C1C1C]">{f.description}</p>
                {f.photoUrl && (
                  <img src={f.photoUrl} alt="Feedback attachment" className="h-24 rounded border border-[#E5E7E2] object-cover" />
                )}
                {f.response && (
                  <div className="mt-1 p-2.5 rounded-[6px] bg-[#EFF6FF] border border-[#93C5FD] text-[12px] text-[#12355B]">
                    <span className="font-bold">Admin reply: </span>
                    {f.response.message}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
