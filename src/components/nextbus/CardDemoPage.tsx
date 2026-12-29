import { CreditCard, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { STATIONS, STATION_MAP, getStationName } from '../../data/nextbusSeed';
import { saveVerifiedJourney } from '../../lib/featuresService';
import type { VerifiedJourneyRecord } from '../../types/features';
import type { Lang, RfidCardState } from '../../types/nextbus';
import { calculateTripEmissions, round2 } from '../../utils/ecoEngine';
import { computeFare } from '../../utils/nextbusEngine';
import type { NextBusStrings } from '../../utils/nextbusI18n';

interface CardDemoPageProps {
  lang: Lang;
  t: NextBusStrings;
  card: RfidCardState;
  onUpdateCard: (next: RfidCardState) => void;
  uid?: string;
  userName?: string;
  onJourneyCompleted?: (record: VerifiedJourneyRecord) => void;
}

export function CardDemoPage({
  lang,
  t,
  card,
  onUpdateCard,
  uid,
  userName,
  onJourneyCompleted,
}: CardDemoPageProps) {
  const [stationId, setStationId] = useState('rto');
  const [isAC, setIsAC] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleTapIn = () => {
    const st = STATION_MAP[stationId];
    if (!st) return;
    if (card.balanceInr < 5) {
      setFeedback('Demo balance too low (minimum ₹5). Use a demo top-up button below.');
      return;
    }
    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    onUpdateCard({
      ...card,
      activeTapInStopId: stationId,
      activeTapInTime: now,
    });
    setFeedback(`Simulated Tap In at ${getStationName(st, lang)}. Select exit station and Tap Out.`);
  };

  const handleTapOut = () => {
    if (!card.activeTapInStopId) return;
    const from = STATION_MAP[card.activeTapInStopId];
    const to = STATION_MAP[stationId];
    if (!from || !to) return;

    const fare = from.id === to.id ? 5 : computeFare(from.id, to.id, isAC);
    const nextBalance = Math.max(0, card.balanceInr - fare);
    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    onUpdateCard({
      ...card,
      balanceInr: nextBalance,
      activeTapInStopId: null,
      activeTapInTime: null,
      history: [
        {
          id: `tx_${Date.now()}`,
          type: 'ride',
          summary: `${from.name} → ${to.name} (${isAC ? 'AC' : 'Non-AC'} demo)`,
          amountInr: -fare,
          balanceAfterInr: nextBalance,
          timestamp: now,
        },
        ...card.history.slice(0, 14),
      ],
    });

    if (uid && from.id !== to.id) {
      const approxDist = round2(
        Math.max(
          1.2,
          Math.hypot((to.lat - from.lat) * 111, (to.lng - from.lng) * 102) * 1.25,
        ),
      );
      const calc = calculateTripEmissions(approxDist, 'BRTS');
      const nowDate = new Date();
      const ticketCode = `RFID-${String(nowDate.getTime()).slice(-6)}`;
      const record: VerifiedJourneyRecord = {
        id: `jr_${nowDate.getTime()}`,
        uid,
        userName: userName || 'Passenger',
        serviceType: 'BRTS',
        routeCode: '1',
        busNumber: card.cardId,
        fromStopId: from.id,
        fromStopName: from.name,
        toStopId: to.id,
        toStopName: to.name,
        journeyDate: nowDate.toISOString().slice(0, 10),
        journeyTime: nowDate.toTimeString().slice(0, 5),
        distanceKm: approxDist,
        fareInr: fare,
        ticketCode,
        verificationMethod: 'rfid_tap_out',
        pointsEarned: calc.pointsEarned,
        privateCarKg: calc.privateCarKg,
        publicTransitKg: calc.publicTransitKg,
        carbonSavedKg: calc.savedVsCarKg,
        createdAt: nowDate.toISOString(),
      };
      void saveVerifiedJourney(record).catch(() => {});
      onJourneyCompleted?.(record);
      setFeedback(
        `Simulated fare deducted: ₹${fare}. Remaining demo balance: ₹${nextBalance}. Logged verified ride (${ticketCode}) for +${calc.pointsEarned} Green Points!`,
      );
    } else {
      setFeedback(`Simulated fare deducted: ₹${fare}. Remaining demo balance: ₹${nextBalance}.`);
    }
  };

  const handleTopUp = (amount: number) => {
    const nextBalance = card.balanceInr + amount;
    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    onUpdateCard({
      ...card,
      balanceInr: nextBalance,
      history: [
        {
          id: `tx_${Date.now()}`,
          type: 'topup',
          summary: `Simulated top-up`,
          amountInr: amount,
          balanceAfterInr: nextBalance,
          timestamp: now,
        },
        ...card.history.slice(0, 14),
      ],
    });
    setFeedback(`Added ₹${amount} simulated credit. New demo balance: ₹${nextBalance}.`);
  };

  const handleResetDemo = () => {
    onUpdateCard({
      cardId: 'DEMO-0412',
      balanceInr: 120,
      activeTapInStopId: null,
      activeTapInTime: null,
      history: [],
    });
    setFeedback('Demo card reset to ₹120.');
  };

  const tapInStation = card.activeTapInStopId ? STATION_MAP[card.activeTapInStopId] : null;
  const previewFare =
    tapInStation && tapInStation.id !== stationId
      ? computeFare(tapInStation.id, stationId, isAC)
      : 5;

  return (
    <div className="max-w-2xl mx-auto px-4 py-4 pb-8 space-y-4">
      <div className="bg-white border border-[#D4D8D2] rounded-[8px] p-4 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="text-[22px] font-bold text-[#12355B]">{t.cardTitle}</h1>
            <p className="text-[13px] text-[#4B5563] mt-0.5">{t.cardSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={handleResetDemo}
            className="min-h-[40px] inline-flex items-center gap-1 px-2.5 rounded-[6px] border border-[#CBD0C8] text-[12px] font-semibold text-[#1C1C1C] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>

        {/* Simulated RFID Card */}
        <div className="nb-demo-card rounded-[10px] bg-[#12355B] text-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-[#F28C28]" aria-hidden="true" />
              <span className="font-bold tracking-tight">AmdavadGo Demo Card</span>
            </div>
            <span className="font-mono text-[12px] opacity-85">SIMULATED</span>
          </div>

          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="text-[12px] opacity-80">{t.balance}</div>
              <div className="font-mono text-[34px] font-bold leading-none tabular-nums mt-1">
                ₹{card.balanceInr}
              </div>
            </div>
            <div className="text-right font-mono text-[13px] opacity-90">
              <div>ID: {card.cardId}</div>
              <div className="text-[11px] opacity-75">
                {tapInStation ? `Tapped in: ${tapInStation.name}` : 'Ready to tap'}
              </div>
            </div>
          </div>
        </div>

        {/* Tap Simulator Controls */}
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2 items-end">
            <div>
              <label htmlFor="rfid-station" className="block text-[12px] font-semibold text-[#12355B] mb-1">
                {tapInStation ? 'Exit station (Tap Out)' : 'Boarding station (Tap In)'}
              </label>
              <select
                id="rfid-station"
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

            <button
              type="button"
              aria-pressed={isAC}
              onClick={() => setIsAC((v) => !v)}
              className={`min-h-[46px] px-4 rounded-[6px] border text-[13px] font-semibold cursor-pointer ${
                isAC
                  ? 'bg-[#12355B] text-white border-[#12355B]'
                  : 'bg-[#F7F7F2] text-[#1C1C1C] border-[#CBD0C8]'
              }`}
            >
              {isAC ? 'AC Coach' : 'Non-AC'}
            </button>
          </div>

          {!tapInStation ? (
            <button
              type="button"
              onClick={handleTapIn}
              className="w-full min-h-[48px] rounded-[6px] bg-[#12355B] hover:bg-[#0D2744] text-white font-bold text-[15px] cursor-pointer"
            >
              {t.tapIn}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleTapOut}
              className="w-full min-h-[48px] rounded-[6px] bg-[#F28C28] hover:bg-[#DE7B1A] text-[#1C1C1C] font-bold text-[15px] cursor-pointer"
            >
              {t.tapOut} (Deduct ₹{previewFare})
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleTopUp(50)}
              className="min-h-[44px] rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[#1C1C1C] text-[13px] font-semibold hover:bg-[#E8ECEF] cursor-pointer"
            >
              {t.topUp50}
            </button>
            <button
              type="button"
              onClick={() => handleTopUp(100)}
              className="min-h-[44px] rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[#1C1C1C] text-[13px] font-semibold hover:bg-[#E8ECEF] cursor-pointer"
            >
              {t.topUp100}
            </button>
          </div>

          {feedback && (
            <div className="p-3 rounded-[6px] bg-[#EFF6FF] border border-[#93C5FD] text-[13px] text-[#12355B] font-medium">
              {feedback}
            </div>
          )}
        </div>
      </div>

      {/* Demo Transaction History */}
      <div className="bg-white border border-[#D4D8D2] rounded-[8px] p-4">
        <h2 className="text-[15px] font-bold text-[#12355B] mb-2">Simulated tap history</h2>
        {card.history.length === 0 ? (
          <p className="text-[13px] text-[#4B5563]">No simulated taps yet. Try tapping in above.</p>
        ) : (
          <div className="divide-y divide-[#E5E7E2]">
            {card.history.map((item) => (
              <div key={item.id} className="py-2.5 flex items-center justify-between gap-2 text-[13px]">
                <div>
                  <div className="font-semibold text-[#1C1C1C]">{item.summary}</div>
                  <div className="text-[11px] font-mono text-[#4B5563]">{item.timestamp}</div>
                </div>
                <div className="text-right font-mono tabular-nums shrink-0">
                  <div className={`font-bold ${item.amountInr < 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'}`}>
                    {item.amountInr < 0 ? `-₹${Math.abs(item.amountInr)}` : `+₹${item.amountInr}`}
                  </div>
                  <div className="text-[11px] text-[#4B5563]">Bal ₹{item.balanceAfterInr}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
