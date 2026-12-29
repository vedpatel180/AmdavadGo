import { Database, Lock, LogOut, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { STATIONS } from '../../data/nextbusSeed';
import {
  deleteAlertFromFirestore,
  saveAlertToFirestore,
  saveTripToFirestore,
  seedSampleDataToFirestore,
} from '../../lib/firestoreStore';
import type { ServiceAlert, TimetableTrip } from '../../types/nextbus';
import type { NextBusStrings } from '../../utils/nextbusI18n';

interface AdminPageProps {
  t: NextBusStrings;
  timetable: TimetableTrip[];
  alerts: ServiceAlert[];
  onDataUpdated: (timetable: TimetableTrip[], alerts: ServiceAlert[]) => void;
}

export function AdminPage({ t, timetable, alerts, onDataUpdated }: AdminPageProps) {
  // Token kept strictly in React memory (never localStorage)
  const [token, setToken] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<'loading' | 'env' | 'claimed' | 'unclaimed'>('loading');
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Alert creation form
  const [alertTitle, setAlertTitle] = useState('');
  const [alertMsg, setAlertMsg] = useState('');
  const [alertSev, setAlertSev] = useState<'info' | 'warning' | 'disruption'>('warning');
  const [alertStationId, setAlertStationId] = useState('');
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    fetch('/api/admin/status')
      .then((r) => r.json())
      .then((d: { mode?: 'env' | 'claimed' | 'unclaimed' }) => {
        setAuthMode(d.mode || 'claimed');
      })
      .catch(() => setAuthMode('claimed'));
  }, []);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const endpoint = authMode === 'unclaimed' ? '/api/admin/claim' : '/api/admin/login';

    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = (await resp.json()) as { token?: string; error?: string };
      if (!resp.ok || !data.token) {
        setAuthError(data.error || 'Authentication failed.');
      } else {
        setToken(data.token);
        setAuthMode('claimed');
        setPasswordInput('');
      }
    } catch {
      setAuthError('Network error.');
    }
  };

  const handleLogout = async () => {
    if (token) {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    setToken(null);
  };

  const handleUpdateTrip = async (tripId: string, patch: Partial<Pick<TimetableTrip, 'delayMins' | 'isAC' | 'active'>>) => {
    if (!token) return;
    setStatusMsg(null);
    const resp = await fetch(`/api/admin/trips/${tripId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(patch),
    });
    if (resp.ok) {
      const data = (await resp.json()) as { timetable: TimetableTrip[]; alerts: ServiceAlert[] };
      onDataUpdated(data.timetable, data.alerts);
      const updatedTrip = data.timetable.find((item) => item.id === tripId);
      if (updatedTrip) {
        saveTripToFirestore(updatedTrip)
          .then(() => setStatusMsg('Timetable updated and synced to Firestore.'))
          .catch(() => setStatusMsg('Timetable updated locally (Firestore write blocked — check database & rules in amdavadgo-6355a).'));
      } else {
        setStatusMsg('Timetable updated.');
      }
    } else if (resp.status === 401) {
      setToken(null);
      setAuthError('Session expired. Please sign in again.');
    }
  };

  const handleAddAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !alertTitle.trim() || !alertMsg.trim()) return;
    const resp = await fetch('/api/admin/alerts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        title: alertTitle.trim(),
        message: alertMsg.trim(),
        severity: alertSev,
        stationId: alertStationId || undefined,
      }),
    });
    if (resp.ok) {
      const data = (await resp.json()) as { alert?: ServiceAlert; alerts: ServiceAlert[] };
      onDataUpdated(timetable, data.alerts);
      setAlertTitle('');
      setAlertMsg('');
      if (data.alert) {
        saveAlertToFirestore(data.alert)
          .then(() => setStatusMsg('Service alert published and synced to Firestore.'))
          .catch(() => setStatusMsg('Service alert published locally (Firestore write blocked — check database & rules in amdavadgo-6355a).'));
      } else {
        setStatusMsg('Service alert published.');
      }
    }
  };

  const handleDeleteAlert = async (alertId: string) => {
    if (!token) return;
    const resp = await fetch(`/api/admin/alerts/${alertId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (resp.ok) {
      const data = (await resp.json()) as { alerts: ServiceAlert[] };
      onDataUpdated(timetable, data.alerts);
      deleteAlertFromFirestore(alertId)
        .then(() => setStatusMsg('Alert removed from app and Firestore.'))
        .catch(() => setStatusMsg('Alert removed locally (Firestore delete blocked — check rules).'));
    }
  };

  const handleSeedFirestore = async () => {
    setSeeding(true);
    setStatusMsg(null);
    try {
      const { written } = await seedSampleDataToFirestore();
      setStatusMsg(`Seeded ${written} sample documents into Firestore (amdavadgo-6355a).`);
    } catch {
      setStatusMsg('Could not seed Firestore yet. Enable Firestore Database and publish firestore.rules in amdavadgo-6355a first.');
    } finally {
      setSeeding(false);
    }
  };

  if (!token) {
    return (
      <div className="max-w-md mx-auto px-4 py-8 pb-24">
        <div className="bg-white border border-[#D4D8D2] rounded-[8px] p-5 space-y-4">
          <div className="flex items-center gap-2 text-[#12355B]">
            <Lock className="h-5 w-5" aria-hidden="true" />
            <h1 className="text-[20px] font-bold">{t.adminTitle}</h1>
          </div>

          {authMode === 'unclaimed' ? (
            <p className="text-[13px] text-[#4B5563]">
              First-run setup: create an admin password (minimum 6 characters) to protect timetable and alert edits. Stored securely as a salted hash on the server.
            </p>
          ) : (
            <p className="text-[13px] text-[#4B5563]">
              Enter the admin passcode to edit sample BRTS timetables and publish service alerts.
            </p>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-3">
            <div>
              <label htmlFor="admin-pass" className="block text-[12px] font-semibold text-[#12355B] mb-1">
                {authMode === 'unclaimed' ? 'New admin password' : 'Admin passcode'}
              </label>
              <input
                id="admin-pass"
                type="password"
                required
                minLength={authMode === 'unclaimed' ? 6 : 1}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                className="w-full min-h-[46px] px-3 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[15px]"
              />
            </div>

            {authError && (
              <div className="p-2.5 rounded-[4px] bg-[#FEE2E2] border border-[#FCA5A5] text-[12px] text-[#7F1D1D]">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authMode === 'loading'}
              className="w-full min-h-[46px] rounded-[6px] bg-[#12355B] text-white font-bold text-[14px] cursor-pointer"
            >
              {authMode === 'unclaimed' ? 'Set password & open Admin' : 'Sign in'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-4 pb-24 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-[#D4D8D2] rounded-[8px] p-4">
        <div>
          <h1 className="text-[20px] font-bold text-[#12355B]">{t.adminTitle}</h1>
          <p className="text-[12px] text-[#4B5563]">Connected to Firebase project: <span className="font-mono font-semibold text-[#12355B]">amdavadgo-6355a</span></p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeedFirestore}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-[6px] bg-[#F28C28] text-[#12355B] text-[13px] font-bold cursor-pointer disabled:opacity-60"
          >
            <Database className="h-4 w-4" aria-hidden="true" />
            <span>{seeding ? 'Seeding...' : 'Seed sample data to Firestore'}</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-[6px] border border-[#CBD0C8] text-[13px] font-semibold text-[#1C1C1C] cursor-pointer"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="px-3.5 py-2.5 rounded-[6px] bg-[#DCFCE7] border border-[#86EFAC] text-[13px] font-semibold text-[#14532D]">
          {statusMsg}
        </div>
      )}

      {/* Alerts Manager */}
      <section className="bg-white border border-[#D4D8D2] rounded-[8px] p-4 space-y-3">
        <h2 className="text-[16px] font-bold text-[#12355B]">Service Alerts</h2>

        <form onSubmit={handleAddAlert} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 border-b border-[#E5E7E2] pb-4">
          <input
            type="text"
            placeholder="Alert title"
            value={alertTitle}
            onChange={(e) => setAlertTitle(e.target.value)}
            required
            className="min-h-[42px] px-3 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={alertSev}
              onChange={(e) => setAlertSev(e.target.value as 'info' | 'warning' | 'disruption')}
              className="min-h-[42px] px-2 rounded-[6px] border border-[#CBD0C8] bg-white text-[13px]"
            >
              <option value="info">Info</option>
              <option value="warning">Warning</option>
              <option value="disruption">Disruption</option>
            </select>
            <select
              value={alertStationId}
              onChange={(e) => setAlertStationId(e.target.value)}
              className="min-h-[42px] px-2 rounded-[6px] border border-[#CBD0C8] bg-white text-[13px]"
            >
              <option value="">All stations</option>
              {STATIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <input
            type="text"
            placeholder="Short explanation for riders"
            value={alertMsg}
            onChange={(e) => setAlertMsg(e.target.value)}
            required
            className="sm:col-span-2 min-h-[42px] px-3 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
          />
          <button
            type="submit"
            className="sm:col-span-2 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-[6px] bg-[#F28C28] text-[#1C1C1C] font-bold text-[13px] cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Publish alert</span>
          </button>
        </form>

        <div className="divide-y divide-[#E5E7E2]">
          {alerts.map((al) => (
            <div key={al.id} className="py-2.5 flex items-start justify-between gap-2 text-[13px]">
              <div>
                <div className="font-bold text-[#1C1C1C]">{al.title}</div>
                <div className="text-[12px] text-[#4B5563]">{al.message}</div>
              </div>
              <button
                type="button"
                aria-label={`Delete alert ${al.title}`}
                onClick={() => handleDeleteAlert(al.id)}
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-[4px] border border-[#FCA5A5] text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer shrink-0"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Sample Timetable Editor (showing peak morning departures) */}
      <section className="bg-white border border-[#D4D8D2] rounded-[8px] p-4 space-y-3">
        <h2 className="text-[16px] font-bold text-[#12355B]">Sample Timetable (Morning Peak)</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px] border-collapse">
            <thead>
              <tr className="border-b border-[#CBD0C8] text-[12px] text-[#4B5563]">
                <th className="py-2 pr-3">Bus</th>
                <th className="py-2 pr-3">Start</th>
                <th className="py-2 pr-3">Dir</th>
                <th className="py-2 pr-3">Delay (m)</th>
                <th className="py-2 pr-3">AC</th>
                <th className="py-2">Active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7E2] font-mono tabular-nums">
              {timetable.slice(0, 14).map((trip) => (
                <tr key={trip.id}>
                  <td className="py-2 pr-3 font-bold text-[#12355B]">{trip.routeCode}</td>
                  <td className="py-2 pr-3">{trip.startTime}</td>
                  <td className="py-2 pr-3 font-sans text-[12px]">
                    {trip.direction === 'south' ? '→ Maninagar' : '→ RTO'}
                  </td>
                  <td className="py-2 pr-3">
                    <select
                      aria-label={`Delay for ${trip.id}`}
                      value={trip.delayMins}
                      onChange={(e) => handleUpdateTrip(trip.id, { delayMins: Number(e.target.value) })}
                      className="min-h-[34px] px-2 rounded-[4px] border border-[#CBD0C8] bg-white"
                    >
                      {[0, 3, 5, 8, 12, 15].map((d) => (
                        <option key={d} value={d}>
                          +{d}m
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2 pr-3">
                    <button
                      type="button"
                      onClick={() => handleUpdateTrip(trip.id, { isAC: !trip.isAC })}
                      className={`px-2 py-1 rounded-[4px] text-[11px] font-sans font-semibold border cursor-pointer ${
                        trip.isAC ? 'bg-[#12355B] text-white border-[#12355B]' : 'bg-[#F7F7F2] text-[#1C1C1C] border-[#CBD0C8]'
                      }`}
                    >
                      {trip.isAC ? 'AC' : 'Non-AC'}
                    </button>
                  </td>
                  <td className="py-2">
                    <button
                      type="button"
                      onClick={() => handleUpdateTrip(trip.id, { active: !trip.active })}
                      className={`px-2 py-1 rounded-[4px] text-[11px] font-sans font-semibold border cursor-pointer ${
                        trip.active ? 'bg-[#DCFCE7] text-[#14532D] border-[#86EFAC]' : 'bg-[#FEE2E2] text-[#7F1D1D] border-[#FCA5A5]'
                      }`}
                    >
                      {trip.active ? 'On' : 'Off'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
