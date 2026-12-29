import { Bookmark, Heart, Leaf, ShieldAlert, Trash2, User as UserIcon } from 'lucide-react';
import { useState } from 'react';
import { STATIONS } from '../../data/nextbusSeed';
import {
  loadFavouriteRoutes,
  removeFavouriteRoute,
  saveFavouriteRoute,
} from '../../lib/featuresService';
import type { FavouriteRoute, VerifiedJourneyRecord } from '../../types/features';
import type { PageId } from '../../types/nextbus';
import { round2 } from '../../utils/ecoEngine';

interface ProfilePageProps {
  uid: string;
  displayName: string;
  email: string;
  journeys: VerifiedJourneyRecord[];
  onNavigate: (page: PageId) => void;
  onOpenRoute: (fromId: string, toId: string) => void;
}

export function ProfilePage({
  uid,
  displayName,
  email,
  journeys,
  onNavigate,
  onOpenRoute,
}: ProfilePageProps) {
  const [favs, setFavs] = useState<FavouriteRoute[]>(() => loadFavouriteRoutes(uid));
  const [favFrom, setFavFrom] = useState('rto');
  const [favTo, setFavTo] = useState('nehrunagar');

  const totalPoints = journeys.reduce((s, j) => s + j.pointsEarned, 0);
  const totalSavedKg = round2(journeys.reduce((s, j) => s + j.carbonSavedKg, 0));

  const handleAddFav = () => {
    if (favFrom === favTo) return;
    const a = STATIONS.find((s) => s.id === favFrom);
    const b = STATIONS.find((s) => s.id === favTo);
    const updated = saveFavouriteRoute(uid, {
      id: `fav_${Date.now()}`,
      fromStopId: favFrom,
      toStopId: favTo,
      label: `${a?.name || favFrom} → ${b?.name || favTo}`,
      createdAt: new Date().toISOString(),
    });
    setFavs(updated);
  };

  return (
    <div className="max-w-5xl mx-auto px-1 sm:px-0 py-2 space-y-4">
      {/* User Summary Card */}
      <section className="bg-white border border-[#D4D8D2] rounded-[8px] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-full bg-[#12355B] text-white inline-flex items-center justify-center shrink-0">
            <UserIcon className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-[20px] font-bold text-[#12355B]">{displayName || 'AmdavadGo Rider'}</h1>
            <p className="text-[12px] text-[#4B5563]">{email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('safety')}
          className="min-h-[42px] px-4 rounded-[6px] bg-[#B91C1C] text-white font-bold text-[13px] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ShieldAlert className="h-4 w-4" aria-hidden="true" />
          <span>Emergency SOS</span>
        </button>
      </section>

      {/* Quick Metrics */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('rewards')}
          className="bg-white border border-[#D4D8D2] hover:border-[#F28C28] rounded-[8px] p-4 text-left cursor-pointer"
        >
          <div className="text-[11px] font-semibold text-[#4B5563] inline-flex items-center gap-1">
            <Leaf className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" /> Green Points
          </div>
          <div className="font-mono text-[24px] font-bold text-[#12355B] mt-1">{totalPoints}</div>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('history')}
          className="bg-white border border-[#D4D8D2] hover:border-[#F28C28] rounded-[8px] p-4 text-left cursor-pointer"
        >
          <div className="text-[11px] font-semibold text-[#4B5563]">CO₂ Saved (est.)</div>
          <div className="font-mono text-[24px] font-bold text-[#15803D] mt-1">{totalSavedKg} kg</div>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('lostfound')}
          className="bg-white border border-[#D4D8D2] hover:border-[#F28C28] rounded-[8px] p-4 text-left cursor-pointer"
        >
          <div className="text-[11px] font-semibold text-[#4B5563]">Lost &amp; Found</div>
          <div className="text-[14px] font-bold text-[#12355B] mt-2">Open Portal →</div>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('feedback')}
          className="bg-white border border-[#D4D8D2] hover:border-[#F28C28] rounded-[8px] p-4 text-left cursor-pointer"
        >
          <div className="text-[11px] font-semibold text-[#4B5563]">Feedback History</div>
          <div className="text-[14px] font-bold text-[#12355B] mt-2">View Ratings →</div>
        </button>
      </section>

      {/* Favourite Routes + Recent Journeys */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="bg-white border border-[#D4D8D2] rounded-[8px] p-4 space-y-3">
          <h2 className="text-[16px] font-bold text-[#12355B] inline-flex items-center gap-1.5">
            <Heart className="h-4 w-4 text-[#F28C28]" aria-hidden="true" />
            <span>Favourite Routes</span>
          </h2>
          <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
            <select
              value={favFrom}
              onChange={(e) => setFavFrom(e.target.value)}
              className="min-h-[38px] px-2 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[12px]"
            >
              {STATIONS.slice(0, 30).map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <select
              value={favTo}
              onChange={(e) => setFavTo(e.target.value)}
              className="min-h-[38px] px-2 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[12px]"
            >
              {STATIONS.slice(0, 30).map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleAddFav}
              className="min-h-[38px] px-3 rounded-[6px] bg-[#12355B] text-white text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Save</span>
            </button>
          </div>
          {favs.length === 0 ? (
            <p className="text-[12px] text-[#4B5563]">Save your frequent BRTS routes for one-tap planning.</p>
          ) : (
            <div className="divide-y divide-[#E5E7E2]">
              {favs.map((f) => (
                <div key={f.id} className="py-2 flex items-center justify-between gap-2 text-[13px]">
                  <button
                    type="button"
                    onClick={() => onOpenRoute(f.fromStopId, f.toStopId)}
                    className="font-semibold text-[#12355B] hover:underline text-left cursor-pointer"
                  >
                    {f.label}
                  </button>
                  <button
                    type="button"
                    aria-label="Remove favourite route"
                    onClick={() => setFavs(removeFavouriteRoute(uid, f.id))}
                    className="h-7 w-7 inline-flex items-center justify-center text-[#B91C1C] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white border border-[#D4D8D2] rounded-[8px] p-4 space-y-3">
          <h2 className="text-[16px] font-bold text-[#12355B]">Recent Verified Journeys</h2>
          {journeys.length === 0 ? (
            <p className="text-[13px] text-[#4B5563]">No verified journeys yet.</p>
          ) : (
            <div className="divide-y divide-[#E5E7E2]">
              {journeys.slice(0, 5).map((j) => (
                <div key={j.id} className="py-2 flex items-center justify-between gap-2 text-[12px]">
                  <div>
                    <div className="font-semibold text-[#12355B]">
                      {j.serviceType} {j.routeCode} · {j.fromStopName} → {j.toStopName}
                    </div>
                    <div className="text-[11px] text-[#4B5563] font-mono">{j.journeyDate} · {j.distanceKm} km</div>
                  </div>
                  <span className="font-mono font-bold text-[#15803D]">+{j.pointsEarned} pts</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
