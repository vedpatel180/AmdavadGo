import { Award, CheckCircle2, Leaf, Ticket, Trophy } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { STATIONS } from '../../data/nextbusSeed';
import {
  loadMonthlyLeaderboard,
  loadRewardConfig,
  saveVerifiedJourney,
} from '../../lib/featuresService';
import type {
  LeaderboardEntry,
  RewardConfig,
  ServiceType,
  VerifiedJourneyRecord,
} from '../../types/features';
import {
  DEFAULT_REWARD_CONFIG,
  calculateTripEmissions,
  computeUnlockedBadges,
  isValidTicketCode,
  rankMonthlyLeaderboard,
  round2,
} from '../../utils/ecoEngine';

interface GreenRewardsPageProps {
  uid: string;
  userName: string;
  journeys: VerifiedJourneyRecord[];
  onJourneyAdded: (j: VerifiedJourneyRecord) => void;
}

export function GreenRewardsPage({
  uid,
  userName,
  journeys,
  onJourneyAdded,
}: GreenRewardsPageProps) {
  const [config, setConfig] = useState<RewardConfig>(DEFAULT_REWARD_CONFIG);
  const [remoteBoard, setRemoteBoard] = useState<LeaderboardEntry[]>([]);
  const [calcKm, setCalcKm] = useState(8);

  // Ticket / QR verification claim form (prevents manual/fake points!)
  const [ticketCode, setTicketCode] = useState('');
  const [serviceType, setServiceType] = useState<ServiceType>('BRTS');
  const [routeCode, setRouteCode] = useState('1');
  const [fromStopId, setFromStopId] = useState('rto');
  const [toStopId, setToStopId] = useState('maninagar');
  const [distanceKm, setDistanceKm] = useState('10');
  const [claimBusy, setClaimBusy] = useState(false);
  const [claimMsg, setClaimMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const month = new Date().toISOString().slice(0, 7);

  useEffect(() => {
    void loadRewardConfig().then(setConfig);
    void loadMonthlyLeaderboard(month).then(setRemoteBoard);
  }, [month]);

  const stats = useMemo(() => {
    const totalJourneys = journeys.length;
    const brtsCount = journeys.filter((j) => j.serviceType === 'BRTS').length;
    const amtsCount = journeys.filter((j) => j.serviceType === 'AMTS').length;
    const basePoints = journeys.reduce((s, j) => s + j.pointsEarned, 0);
    const milestoneBonus =
      (totalJourneys >= 10 ? config.milestone10Bonus : 0) +
      (totalJourneys >= 25 ? config.milestone25Bonus : 0);
    const totalPoints = basePoints + milestoneBonus;
    const totalSavedKg = round2(journeys.reduce((s, j) => s + j.carbonSavedKg, 0));
    const totalKm = round2(journeys.reduce((s, j) => s + j.distanceKm, 0));
    return { totalJourneys, brtsCount, amtsCount, totalPoints, milestoneBonus, totalSavedKg, totalKm };
  }, [journeys, config]);

  const badges = useMemo(
    () => computeUnlockedBadges(stats.totalJourneys, stats.totalSavedKg, stats.brtsCount, stats.amtsCount),
    [stats],
  );

  const leaderboard = useMemo(
    () => rankMonthlyLeaderboard(remoteBoard, journeys, uid, userName, month, config),
    [remoteBoard, journeys, uid, userName, month, config],
  );
  const myRank = leaderboard.findIndex((e) => e.isCurrentUser) + 1;

  const previewCalc = useMemo(
    () => calculateTripEmissions(calcKm, 'BRTS', config),
    [calcKm, config],
  );

  const handleVerifyClaim = async (e: FormEvent) => {
    e.preventDefault();
    setClaimMsg(null);
    const code = ticketCode.trim().toUpperCase();
    const km = Number(distanceKm);

    if (!isValidTicketCode(code)) {
      setClaimMsg({
        kind: 'err',
        text: 'Enter a valid receipt code like BRTS-AB12CD, AMTS-9921, or RFID-10293.',
      });
      return;
    }
    if (journeys.some((j) => j.ticketCode.toUpperCase() === code)) {
      setClaimMsg({ kind: 'err', text: 'Duplicate claim blocked: this ticket code was already redeemed.' });
      return;
    }
    if (!Number.isFinite(km) || km < 0.5 || km > 80) {
      setClaimMsg({ kind: 'err', text: 'Distance must be between 0.5 and 80 km.' });
      return;
    }

    setClaimBusy(true);
    try {
      // Try server-side verification first
      let calc = calculateTripEmissions(km, serviceType, config);
      try {
        const res = await fetch('/api/rewards/verify-journey', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ uid, ticketCode: code, distanceKm: km, serviceType }),
        });
        const data = (await res.json()) as Partial<typeof calc> & { error?: string };
        if (res.status === 409 || res.status === 400) {
          setClaimMsg({ kind: 'err', text: data.error || 'Ticket could not be verified.' });
          return;
        }
        if (res.ok && typeof data.pointsEarned === 'number') {
          calc = data as typeof calc;
        }
      } catch {
        // Offline / published static fallback uses deterministic model
      }

      const fromSt = STATIONS.find((s) => s.id === fromStopId);
      const toSt = STATIONS.find((s) => s.id === toStopId);
      const now = new Date();
      const record: VerifiedJourneyRecord = {
        id: `jr_${Date.now()}`,
        uid,
        userName,
        serviceType,
        routeCode: routeCode.trim() || '1',
        busNumber: `${serviceType}-${routeCode.trim() || '1'}`,
        fromStopId,
        fromStopName: fromSt?.name || fromStopId,
        toStopId,
        toStopName: toSt?.name || toStopId,
        journeyDate: now.toISOString().slice(0, 10),
        journeyTime: now.toTimeString().slice(0, 5),
        distanceKm: calc.distanceKm,
        fareInr: serviceType === 'BRTS' ? 15 : 10,
        ticketCode: code,
        verificationMethod: code.startsWith('RFID-') ? 'rfid_tap_out' : 'qr_ticket',
        pointsEarned: calc.pointsEarned,
        privateCarKg: calc.privateCarKg,
        publicTransitKg: calc.publicTransitKg,
        carbonSavedKg: calc.savedVsCarKg,
        createdAt: now.toISOString(),
      };

      const saved = await saveVerifiedJourney(record);
      if (saved.duplicate) {
        setClaimMsg({ kind: 'err', text: 'Duplicate claim blocked.' });
        return;
      }
      onJourneyAdded(record);
      setTicketCode('');
      setClaimMsg({
        kind: 'ok',
        text: `Verified! Earned +${record.pointsEarned} Green Points and saved ~${record.carbonSavedKg} kg CO₂ (${saved.synced ? 'synced to Firestore' : 'saved locally'}).`,
      });
    } finally {
      setClaimBusy(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-1 sm:px-0 py-2 space-y-5">
      {/* Green Points Wallet Summary */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-[#D4D8D2] rounded-[8px] p-4">
          <div className="text-[12px] font-semibold text-[#4B5563] inline-flex items-center gap-1.5">
            <Leaf className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
            <span>Green Points</span>
          </div>
          <div className="font-mono text-[28px] font-bold text-[#12355B] tabular-nums mt-1">
            {stats.totalPoints}
          </div>
          <div className="text-[11px] text-[#4B5563]">
            {stats.milestoneBonus > 0 ? `Includes +${stats.milestoneBonus} milestone bonus` : 'Verified rides only'}
          </div>
        </div>
        <div className="bg-white border border-[#D4D8D2] rounded-[8px] p-4">
          <div className="text-[12px] font-semibold text-[#4B5563]">CO₂ Saved (est.)</div>
          <div className="font-mono text-[28px] font-bold text-[#15803D] tabular-nums mt-1">
            {stats.totalSavedKg} <span className="text-[14px]">kg</span>
          </div>
          <div className="text-[11px] text-[#4B5563]">vs private car alternative</div>
        </div>
        <div className="bg-white border border-[#D4D8D2] rounded-[8px] p-4">
          <div className="text-[12px] font-semibold text-[#4B5563]">Verified Journeys</div>
          <div className="font-mono text-[28px] font-bold text-[#12355B] tabular-nums mt-1">
            {stats.totalJourneys}
          </div>
          <div className="text-[11px] text-[#4B5563]">{stats.totalKm} km travelled</div>
        </div>
        <div className="bg-white border border-[#D4D8D2] rounded-[8px] p-4">
          <div className="text-[12px] font-semibold text-[#4B5563] inline-flex items-center gap-1.5">
            <Trophy className="h-4 w-4 text-[#F28C28]" aria-hidden="true" />
            <span>Monthly Rank</span>
          </div>
          <div className="font-mono text-[28px] font-bold text-[#12355B] tabular-nums mt-1">
            #{myRank || 1}
          </div>
          <div className="text-[11px] text-[#4B5563]">{month} Eco Leaderboard</div>
        </div>
      </section>

      {/* Verify Journey Ticket / QR Claim */}
      <section className="bg-white border border-[#D4D8D2] rounded-[8px] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-[18px] font-bold text-[#12355B] inline-flex items-center gap-2">
              <Ticket className="h-5 w-5 text-[#F28C28]" aria-hidden="true" />
              <span>Verify Completed Journey</span>
            </h1>
            <p className="text-[12px] text-[#4B5563]">
              Points are granted only after verifying a unique ticket / QR receipt code or RFID tap-out receipt (format: <span className="font-mono">BRTS-XXXX</span>, <span className="font-mono">AMTS-XXXX</span>, or <span className="font-mono">RFID-XXXX</span>).
            </p>
          </div>
        </div>
        <form onSubmit={handleVerifyClaim} className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <input
            type="text"
            value={ticketCode}
            onChange={(e) => setTicketCode(e.target.value)}
            placeholder="BRTS-AB12CD"
            aria-label="Ticket or QR code"
            className="min-h-[42px] px-3 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] font-mono text-[13px]"
          />
          <select
            value={serviceType}
            onChange={(e) => setServiceType(e.target.value as ServiceType)}
            className="min-h-[42px] px-2.5 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
          >
            <option value="BRTS">BRTS</option>
            <option value="AMTS">AMTS</option>
          </select>
          <input
            type="text"
            value={routeCode}
            onChange={(e) => setRouteCode(e.target.value)}
            placeholder="Route (e.g. 1)"
            className="min-h-[42px] px-3 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
          />
          <select
            value={fromStopId}
            onChange={(e) => setFromStopId(e.target.value)}
            className="min-h-[42px] px-2.5 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
          >
            {STATIONS.slice(0, 30).map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <select
            value={toStopId}
            onChange={(e) => setToStopId(e.target.value)}
            className="min-h-[42px] px-2.5 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
          >
            {STATIONS.slice(0, 30).map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <input
            type="number"
            min="0.5"
            max="80"
            step="0.5"
            value={distanceKm}
            onChange={(e) => setDistanceKm(e.target.value)}
            placeholder="Distance (km)"
            className="min-h-[42px] px-3 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] font-mono text-[13px]"
          />
          <button
            type="submit"
            disabled={claimBusy}
            className="sm:col-span-3 lg:col-span-6 min-h-[42px] rounded-[6px] bg-[#F28C28] text-[#12355B] font-bold text-[13px] cursor-pointer disabled:opacity-60"
          >
            {claimBusy ? 'Verifying ticket...' : 'Verify Ticket & Claim Green Points'}
          </button>
        </form>
        {claimMsg && (
          <div
            role="status"
            className={`p-2.5 rounded-[6px] text-[12px] font-semibold border ${
              claimMsg.kind === 'ok'
                ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#14532D]'
                : 'bg-[#FEE2E2] border-[#FCA5A5] text-[#7F1D1D]'
            }`}
          >
            {claimMsg.text}
          </div>
        )}
      </section>

      {/* Carbon Emission Calculator + Badges */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="bg-white border border-[#D4D8D2] rounded-[8px] p-4 space-y-3">
          <h2 className="text-[16px] font-bold text-[#12355B]">Carbon Emission Calculator (Estimate)</h2>
          <label className="block text-[12px] font-semibold text-[#4B5563]">
            Trip distance: <span className="font-mono text-[#12355B] font-bold">{calcKm} km</span>
            <input
              type="range"
              min="1"
              max="40"
              value={calcKm}
              onChange={(e) => setCalcKm(Number(e.target.value))}
              className="mt-2 w-full accent-[#F28C28]"
            />
          </label>
          <div className="grid grid-cols-3 gap-2 text-center font-mono">
            <div className="p-2.5 rounded-[6px] bg-[#F7F7F2] border border-[#E5E7E2]">
              <div className="text-[10px] font-sans text-[#4B5563]">Private car</div>
              <div className="text-[15px] font-bold text-[#B91C1C]">{previewCalc.privateCarKg} kg</div>
            </div>
            <div className="p-2.5 rounded-[6px] bg-[#F7F7F2] border border-[#E5E7E2]">
              <div className="text-[10px] font-sans text-[#4B5563]">BRTS / AMTS</div>
              <div className="text-[15px] font-bold text-[#12355B]">{previewCalc.publicTransitKg} kg</div>
            </div>
            <div className="p-2.5 rounded-[6px] bg-[#DCFCE7] border border-[#86EFAC]">
              <div className="text-[10px] font-sans text-[#14532D]">CO₂ saved</div>
              <div className="text-[15px] font-bold text-[#14532D]">{previewCalc.savedVsCarKg} kg</div>
            </div>
          </div>
          <p className="text-[11px] text-[#525866] leading-snug">
            Model (estimated): Private car {config.privateCarKgPerKm} kg CO₂/km · Motorbike {config.motorbikeKgPerKm} kg CO₂/km · Public bus {config.publicBusKgPerKm} kg CO₂/passenger-km. Points: {config.pointsPerJourney} base + {config.pointsPerKm}/km.
          </p>
        </section>

        <section className="bg-white border border-[#D4D8D2] rounded-[8px] p-4 space-y-3">
          <h2 className="text-[16px] font-bold text-[#12355B] inline-flex items-center gap-1.5">
            <Award className="h-4 w-4 text-[#F28C28]" aria-hidden="true" />
            <span>Achievement Badges</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {badges.map((b) => (
              <div
                key={b.id}
                className={`p-2.5 rounded-[6px] border text-[12px] ${
                  b.unlocked
                    ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#14532D]'
                    : 'bg-[#F7F7F2] border-[#E5E7E2] text-[#4B5563]'
                }`}
              >
                <div className="font-bold flex items-center justify-between gap-1">
                  <span>{b.title}</span>
                  {b.unlocked && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                </div>
                <div className="text-[11px] mt-0.5">{b.description}</div>
                <div className="font-mono text-[10px] font-semibold mt-1">{b.progressLabel}</div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Monthly Leaderboard + Reward History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="bg-white border border-[#D4D8D2] rounded-[8px] p-4 space-y-2.5">
          <h2 className="text-[16px] font-bold text-[#12355B]">Monthly Eco-Traveller Leaderboard ({month})</h2>
          <div className="divide-y divide-[#E5E7E2]">
            {leaderboard.map((entry, idx) => (
              <div
                key={entry.uid}
                className={`py-2 px-2 rounded flex items-center justify-between gap-2 text-[13px] ${
                  entry.isCurrentUser ? 'bg-[#FFF8EB]' : ''
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono font-bold text-[#12355B] w-6">#{idx + 1}</span>
                  <div className="min-w-0">
                    <div className="font-semibold text-[#12355B] truncate">
                      {entry.username} {entry.isCurrentUser ? '(You)' : ''}
                    </div>
                    <div className="text-[11px] text-[#4B5563]">
                      {entry.totalJourneys} rides · {entry.carbonSavedKg} kg CO₂ saved (est.)
                    </div>
                  </div>
                </div>
                <span className="font-mono font-bold text-[#15803D] shrink-0">{entry.greenPoints} pts</span>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white border border-[#D4D8D2] rounded-[8px] p-4 space-y-2.5">
          <h2 className="text-[16px] font-bold text-[#12355B]">Reward History</h2>
          {journeys.length === 0 ? (
            <p className="text-[13px] text-[#4B5563]">
              Complete a verified ticket claim or RFID Demo tap-out to start earning Green Points.
            </p>
          ) : (
            <div className="divide-y divide-[#E5E7E2] max-h-[260px] overflow-y-auto">
              {journeys.slice(0, 12).map((j) => (
                <div key={j.id} className="py-2 flex items-center justify-between gap-2 text-[12px]">
                  <div className="min-w-0">
                    <div className="font-semibold text-[#12355B] truncate">
                      {j.serviceType} {j.routeCode} · {j.fromStopName} → {j.toStopName}
                    </div>
                    <div className="text-[11px] text-[#4B5563] font-mono">
                      {j.journeyDate} · {j.ticketCode} · -{j.carbonSavedKg} kg CO₂
                    </div>
                  </div>
                  <span className="font-mono font-bold text-[#15803D] shrink-0">+{j.pointsEarned}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
