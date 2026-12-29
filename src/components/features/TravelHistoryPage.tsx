import { Calendar, History, Map as MapIcon, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ServiceType, VerifiedJourneyRecord } from '../../types/features';
import type { Lang } from '../../types/nextbus';
import { round2 } from '../../utils/ecoEngine';
import { RouteMap } from '../nextbus/RouteMap';

interface TravelHistoryPageProps {
  lang: Lang;
  isDark: boolean;
  journeys: VerifiedJourneyRecord[];
}

export function TravelHistoryPage({ lang, isDark, journeys }: TravelHistoryPageProps) {
  const [fService, setFService] = useState<'ALL' | ServiceType>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selected, setSelected] = useState<VerifiedJourneyRecord | null>(null);

  const filtered = useMemo(() => {
    return journeys.filter((j) => {
      if (fService !== 'ALL' && j.serviceType !== fService) return false;
      if (dateFrom && j.journeyDate < dateFrom) return false;
      if (dateTo && j.journeyDate > dateTo) return false;
      return true;
    });
  }, [journeys, fService, dateFrom, dateTo]);

  const analytics = useMemo(() => {
    const total = journeys.length;
    const brts = journeys.filter((j) => j.serviceType === 'BRTS').length;
    const amts = journeys.filter((j) => j.serviceType === 'AMTS').length;
    const dist = round2(journeys.reduce((s, j) => s + j.distanceKm, 0));
    const fare = round2(journeys.reduce((s, j) => s + (j.fareInr ?? 0), 0));
    const co2 = round2(journeys.reduce((s, j) => s + j.carbonSavedKg, 0));

    const byMonth = new Map<string, number>();
    for (const j of journeys) {
      const m = j.journeyDate.slice(0, 7);
      byMonth.set(m, (byMonth.get(m) ?? 0) + 1);
    }
    const monthly = Array.from(byMonth.entries()).sort((a, b) => a[0].localeCompare(b[0])).slice(-6);
    const maxCount = Math.max(1, ...monthly.map(([, c]) => c));

    return { total, brts, amts, dist, fare, co2, monthly, maxCount };
  }, [journeys]);

  return (
    <div className="max-w-5xl mx-auto px-1 sm:px-0 py-2 space-y-4">
      {/* Analytics Overview */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {[
          { label: 'Total journeys', value: String(analytics.total) },
          { label: 'BRTS rides', value: String(analytics.brts) },
          { label: 'AMTS rides', value: String(analytics.amts) },
          { label: 'Distance', value: `${analytics.dist} km` },
          { label: 'Fare spent', value: `₹${analytics.fare}` },
          { label: 'CO₂ saved (est.)', value: `${analytics.co2} kg` },
        ].map((stat) => (
          <div key={stat.label} className="bg-white border border-[#D4D8D2] rounded-[8px] p-3">
            <div className="text-[11px] font-semibold text-[#4B5563]">{stat.label}</div>
            <div className="font-mono text-[20px] font-bold text-[#12355B] tabular-nums mt-0.5">
              {stat.value}
            </div>
          </div>
        ))}
      </section>

      {/* Monthly Travel Bar Summary */}
      {analytics.monthly.length > 0 && (
        <section className="bg-white border border-[#D4D8D2] rounded-[8px] p-4 space-y-2.5">
          <h2 className="text-[14px] font-bold text-[#12355B] inline-flex items-center gap-1.5">
            <Calendar className="h-4 w-4 text-[#F28C28]" aria-hidden="true" />
            <span>Monthly Travel Statistics</span>
          </h2>
          <div className="flex items-end gap-3 h-24 pt-2">
            {analytics.monthly.map(([m, count]) => (
              <div key={m} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                <span className="font-mono text-[11px] font-bold text-[#12355B]">{count}</span>
                <div
                  className="w-full max-w-[44px] rounded-t bg-[#F28C28]"
                  style={{ height: `${Math.max(10, Math.round((count / analytics.maxCount) * 56))}px` }}
                />
                <span className="font-mono text-[10px] text-[#4B5563] truncate">{m.slice(2)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Filter Bar */}
      <section className="bg-white border border-[#D4D8D2] rounded-[8px] p-3 flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-[6px] border border-[#CBD0C8] overflow-hidden">
          {(['ALL', 'BRTS', 'AMTS'] as const).map((svc) => (
            <button
              key={svc}
              type="button"
              aria-pressed={fService === svc}
              onClick={() => setFService(svc)}
              className={`min-h-[38px] px-3 text-[12px] font-semibold cursor-pointer ${
                fService === svc ? 'bg-[#12355B] text-white' : 'bg-[#F7F7F2] text-[#1C1C1C]'
              }`}
            >
              {svc}
            </button>
          ))}
        </div>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          aria-label="Filter from date"
          className="min-h-[38px] px-2.5 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[12px]"
        />
        <span className="text-[12px] text-[#4B5563]">to</span>
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          aria-label="Filter to date"
          className="min-h-[38px] px-2.5 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[12px]"
        />
        {(dateFrom || dateTo) && (
          <button
            type="button"
            onClick={() => {
              setDateFrom('');
              setDateTo('');
            }}
            className="text-[12px] font-semibold text-[#12355B] underline cursor-pointer ml-auto"
          >
            Clear dates
          </button>
        )}
      </section>

      {/* Journey List */}
      <section className="bg-white border border-[#D4D8D2] rounded-[8px] divide-y divide-[#E5E7E2]">
        <div className="p-3.5 flex items-center justify-between gap-2">
          <h1 className="text-[16px] font-bold text-[#12355B] inline-flex items-center gap-1.5">
            <History className="h-4 w-4 text-[#F28C28]" aria-hidden="true" />
            <span>Verified Travel History ({filtered.length})</span>
          </h1>
          <span className="text-[11px] text-[#4B5563]">Only verified tickets / RFID tap-outs are recorded</span>
        </div>

        {filtered.length === 0 ? (
          <p className="p-5 text-[13px] text-[#4B5563]">
            No completed verified journeys match these filters yet. Route searches are not logged automatically — complete an RFID tap-out or verify a ticket in Green Rewards.
          </p>
        ) : (
          filtered.map((j) => (
            <div key={j.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-[#12355B] text-white font-mono text-[11px] font-bold">
                    {j.serviceType} {j.routeCode}
                  </span>
                  <span className="font-bold text-[14px] text-[#12355B] truncate">
                    {j.fromStopName} → {j.toStopName}
                  </span>
                </div>
                <div className="text-[12px] text-[#4B5563] mt-0.5 font-mono">
                  {j.journeyDate} {j.journeyTime} · {j.distanceKm} km · {j.fareInr !== null ? `₹${j.fareInr}` : 'Fare N/A'} · -{j.carbonSavedKg} kg CO₂ (est.)
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(j)}
                className="min-h-[36px] px-3 rounded-[6px] border border-[#12355B] text-[#12355B] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>View on Map</span>
              </button>
            </div>
          ))
        )}
      </section>

      {/* Detailed Journey Map Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-black/50 p-4 flex items-center justify-center">
          <div className="bg-white border border-[#D4D8D2] rounded-[10px] w-full max-w-2xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-[16px] font-bold text-[#12355B]">
                  {selected.serviceType} {selected.routeCode} · {selected.fromStopName} → {selected.toStopName}
                </h3>
                <p className="text-[12px] text-[#4B5563] font-mono">
                  Bus {selected.busNumber} · Ticket {selected.ticketCode} · {selected.journeyDate} {selected.journeyTime}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="h-8 w-8 inline-flex items-center justify-center rounded hover:bg-[#F7F7F2] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="h-[300px] rounded-[8px] overflow-hidden">
              <RouteMap
                lang={lang}
                fromStopId={selected.fromStopId}
                toStopId={selected.toStopId}
                isDark={isDark}
              />
            </div>
            <div className="grid grid-cols-3 gap-2 text-center font-mono text-[12px]">
              <div className="p-2 rounded bg-[#F7F7F2] border border-[#E5E7E2]">
                <div className="text-[10px] font-sans text-[#4B5563]">Distance</div>
                <div className="font-bold text-[#12355B]">{selected.distanceKm} km</div>
              </div>
              <div className="p-2 rounded bg-[#DCFCE7] border border-[#86EFAC]">
                <div className="text-[10px] font-sans text-[#14532D]">CO₂ Saved (est.)</div>
                <div className="font-bold text-[#14532D]">{selected.carbonSavedKg} kg</div>
              </div>
              <div className="p-2 rounded bg-[#FFF8EB] border border-[#F28C28]/40">
                <div className="text-[10px] font-sans text-[#6B3A06]">Points Earned</div>
                <div className="font-bold text-[#12355B]">+{selected.pointsEarned}</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
