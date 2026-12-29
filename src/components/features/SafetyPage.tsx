import {
  AlertTriangle,
  MapPin,
  Phone,
  Plus,
  Radio,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { STATIONS } from '../../data/nextbusSeed';
import {
  deleteEmergencyContact,
  loadEmergencyAlerts,
  loadEmergencyContacts,
  loadIncidentReports,
  publishLiveLocation,
  recordEmergencyAlert,
  saveEmergencyContact,
  saveIncidentReport,
  stopLiveLocation,
} from '../../lib/featuresService';
import type {
  EmergencyAlertRecord,
  EmergencyContact,
  IncidentReport,
  ServiceType,
} from '../../types/features';

interface SafetyPageProps {
  uid: string;
  passengerName: string;
  activeRouteCode?: string;
}

const HELPLINES = [
  { name: 'National Emergency', number: '112', desc: 'Police, Fire & Ambulance (24×7)' },
  { name: 'Police Control Room', number: '100', desc: 'Ahmedabad City Police' },
  { name: 'Ambulance / Medical', number: '108', desc: 'Emergency Medical Response' },
  { name: 'Women Helpline', number: '181', desc: 'Abhayam Women Safety (Gujarat)' },
];

export function SafetyPage({ uid, passengerName, activeRouteCode }: SafetyPageProps) {
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [alerts, setAlerts] = useState<EmergencyAlertRecord[]>([]);
  const [incidents, setIncidents] = useState<IncidentReport[]>([]);
  const [loading, setLoading] = useState(true);

  // SOS confirmation countdown
  const [countdown, setCountdown] = useState<number | null>(null);
  const [sosMsg, setSosMsg] = useState('I need urgent help. Please check my location.');
  const [sosRoute, setSosRoute] = useState(activeRouteCode ? `BRTS ${activeRouteCode}` : '');
  const [sosBusNo, setSosBusNo] = useState('');
  const [sosBusy, setSosBusy] = useState(false);
  const [lastAlert, setLastAlert] = useState<EmergencyAlertRecord | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);

  // Live location sharing
  const [sharingLive, setSharingLive] = useState(false);
  const [liveCoords, setLiveCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [liveChannel, setLiveChannel] = useState<'rtdb' | 'local_preview' | null>(null);
  const watchIdRef = useRef<number | null>(null);

  // Add/Edit trusted contact
  const [editingId, setEditingId] = useState<string | null>(null);
  const [cName, setCName] = useState('');
  const [cRel, setCRel] = useState('Family');
  const [cPhone, setCPhone] = useState('');
  const [cStatus, setCStatus] = useState<string | null>(null);

  // Incident report form
  const [incCat, setIncCat] = useState<IncidentReport['category']>('unsafe_stop');
  const [incSev, setIncSev] = useState<IncidentReport['severity']>('medium');
  const [incService, setIncService] = useState<ServiceType>('BRTS');
  const [incRoute, setIncRoute] = useState('1');
  const [incStop, setIncStop] = useState(STATIONS[0]?.name || 'RTO Circle');
  const [incDesc, setIncDesc] = useState('');
  const [incNotice, setIncNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      loadEmergencyContacts(uid),
      loadEmergencyAlerts(uid),
      loadIncidentReports(uid),
    ]).then(([c, a, i]) => {
      if (!active) return;
      setContacts(c);
      setAlerts(a);
      setIncidents(i);
      setLoading(false);
    });
    return () => {
      active = false;
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, [uid]);

  // Countdown tick -> trigger SOS automatically at 0
  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      void dispatchEmergencySos();
      setCountdown(null);
      return;
    }
    const id = window.setTimeout(() => setCountdown((v) => (v !== null ? v - 1 : null)), 1000);
    return () => window.clearTimeout(id);
  }, [countdown]);

  const getCurrentCoords = (): Promise<{ lat: number | null; lng: number | null; note: string }> => {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        resolve({ lat: null, lng: null, note: 'GPS not supported on this device.' });
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
            note: 'GPS location captured.',
          }),
        () =>
          resolve({
            lat: null,
            lng: null,
            note: 'GPS permission denied or unavailable — alert prepared without coordinates.',
          }),
        { enableHighAccuracy: true, timeout: 7000 },
      );
    });
  };

  const dispatchEmergencySos = async () => {
    setSosBusy(true);
    setGpsStatus('Capturing GPS location...');
    const loc = await getCurrentCoords();
    setGpsStatus(loc.note);

    const mapsLink =
      loc.lat !== null && loc.lng !== null
        ? `https://www.google.com/maps?q=${loc.lat},${loc.lng}`
        : null;

    const record = await recordEmergencyAlert({
      id: `sos_${Date.now()}`,
      uid,
      passengerName,
      message: sosMsg.trim() || 'Emergency SOS triggered.',
      lat: loc.lat,
      lng: loc.lng,
      mapsLink,
      routeCode: sosRoute.trim() || undefined,
      busNumber: sosBusNo.trim() || undefined,
      contactCount: contacts.length,
      createdAt: new Date().toISOString(),
    });

    setLastAlert(record);
    setAlerts((prev) => [record, ...prev]);
    setSosBusy(false);
  };

  const toggleLiveSharing = () => {
    if (sharingLive) {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      void stopLiveLocation(uid);
      setSharingLive(false);
      setLiveChannel(null);
      return;
    }
    if (!navigator.geolocation) {
      setGpsStatus('Live GPS sharing is not supported in this browser.');
      return;
    }
    setSharingLive(true);
    setGpsStatus('Starting live location stream...');
    watchIdRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setLiveCoords({ lat, lng });
        const ch = await publishLiveLocation(uid, lat, lng);
        setLiveChannel(ch);
        setGpsStatus(
          ch === 'rtdb'
            ? 'Live location syncing to Firebase Realtime Database.'
            : 'Live GPS active in this browser (configure VITE_FIREBASE_DATABASE_URL for RTDB relay).',
        );
      },
      () => {
        setGpsStatus('Location permission denied. Enable GPS to share live location.');
        setSharingLive(false);
      },
      { enableHighAccuracy: true, maximumAge: 5000 },
    );
  };

  const handleSaveContact = async (e: FormEvent) => {
    e.preventDefault();
    const name = cName.trim();
    const phone = cPhone.trim();
    if (!name || phone.length < 7) {
      setCStatus('Enter a valid name and phone number.');
      return;
    }
    const contact: EmergencyContact = {
      id: editingId || `ec_${Date.now()}`,
      uid,
      name,
      relationship: cRel.trim() || 'Trusted Contact',
      phone,
      createdAt: new Date().toISOString(),
    };
    const res = await saveEmergencyContact(contact);
    setContacts((prev) => [contact, ...prev.filter((x) => x.id !== contact.id)]);
    setEditingId(null);
    setCName('');
    setCPhone('');
    setCStatus(res.synced ? 'Contact saved to Firestore.' : 'Contact saved on this device.');
  };

  const handleDeleteContact = async (id: string) => {
    await deleteEmergencyContact(uid, id);
    setContacts((prev) => prev.filter((x) => x.id !== id));
  };

  const handleSubmitIncident = async (e: FormEvent) => {
    e.preventDefault();
    if (!incDesc.trim()) {
      setIncNotice('Please describe the unsafe situation.');
      return;
    }
    const saved = await saveIncidentReport({
      id: `inc_${Date.now()}`,
      uid,
      category: incCat,
      severity: incSev,
      serviceType: incService,
      routeCode: incRoute.trim() || 'Unknown',
      stopName: incStop,
      description: incDesc.trim().slice(0, 600),
      createdAt: new Date().toISOString(),
      status: 'submitted',
      syncStatus: 'local',
    });
    setIncidents((prev) => [saved, ...prev]);
    setIncDesc('');
    setIncNotice(
      saved.syncStatus === 'synced'
        ? 'Incident report submitted to Firestore.'
        : 'Incident report saved locally (deploy Firestore rules to sync).',
    );
  };

  const buildShareText = (alert: EmergencyAlertRecord) => {
    const parts = [
      `SOS ALERT from ${alert.passengerName}`,
      alert.message,
      alert.routeCode ? `Route: ${alert.routeCode}` : '',
      alert.busNumber ? `Bus: ${alert.busNumber}` : '',
      alert.mapsLink ? `Location: ${alert.mapsLink}` : 'Location: unavailable',
      `Time: ${new Date(alert.createdAt).toLocaleString()}`,
    ].filter(Boolean);
    return parts.join('\n');
  };

  return (
    <div className="max-w-5xl mx-auto px-1 sm:px-0 py-2 space-y-5">
      {/* Primary SOS Card */}
      <section className="bg-white border border-[#FCA5A5] rounded-[8px] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-[22px] font-bold text-[#7F1D1D] inline-flex items-center gap-2">
              <ShieldAlert className="h-6 w-6 text-[#B91C1C]" aria-hidden="true" />
              <span>Emergency SOS &amp; Safety</span>
            </h1>
            <p className="text-[13px] text-[#4B5563]">
              Press SOS to trigger a 5-second cancelable countdown, capture GPS location, and alert your trusted contacts.
            </p>
          </div>

          <button
            type="button"
            disabled={sosBusy || countdown !== null}
            onClick={() => {
              setLastAlert(null);
              setCountdown(5);
            }}
            className="min-h-[54px] px-7 rounded-[8px] bg-[#B91C1C] hover:bg-[#991B1B] text-white font-bold text-[16px] inline-flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-60"
          >
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            <span>{sosBusy ? 'Sending SOS...' : 'Activate SOS'}</span>
          </button>
        </div>

        {/* Optional context inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            type="text"
            value={sosMsg}
            onChange={(e) => setSosMsg(e.target.value)}
            placeholder="Emergency message"
            aria-label="Emergency message"
            className="sm:col-span-1 min-h-[42px] px-3 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
          />
          <input
            type="text"
            value={sosRoute}
            onChange={(e) => setSosRoute(e.target.value)}
            placeholder="Route (e.g. BRTS 1)"
            aria-label="Current route"
            className="min-h-[42px] px-3 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
          />
          <input
            type="text"
            value={sosBusNo}
            onChange={(e) => setSosBusNo(e.target.value)}
            placeholder="Bus number (optional)"
            aria-label="Current bus number"
            className="min-h-[42px] px-3 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
          />
        </div>

        {/* Cancelable 5-second countdown confirmation */}
        {countdown !== null && (
          <div
            role="alertdialog"
            aria-live="assertive"
            className="p-4 rounded-[8px] bg-[#FEE2E2] border-2 border-[#B91C1C] flex flex-wrap items-center justify-between gap-3"
          >
            <div>
              <p className="font-bold text-[#7F1D1D] text-[15px]">
                Activating Emergency SOS in <span className="font-mono text-[20px]">{countdown}</span>s...
              </p>
              <p className="text-[12px] text-[#7F1D1D]">
                Press Cancel immediately if this was accidental.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCountdown(null)}
              className="min-h-[42px] px-4 rounded-[6px] bg-white border border-[#7F1D1D] text-[#7F1D1D] font-bold text-[13px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>Cancel SOS</span>
            </button>
          </div>
        )}

        {/* Honest delivery status banner */}
        {lastAlert && (
          <div
            role="status"
            className={`p-4 rounded-[8px] border space-y-2 text-[13px] ${
              lastAlert.deliveryStatus === 'confirmed_firestore'
                ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#78350F]'
                : 'bg-[#FEF2F2] border-[#FCA5A5] text-[#7F1D1D]'
            }`}
          >
            <div className="font-bold">
              {lastAlert.deliveryStatus === 'confirmed_firestore'
                ? 'SOS logged — complete direct notification below'
                : 'Offline / local SOS saved — send directly now'}
            </div>
            <p className="text-[12px] leading-snug">{lastAlert.deliveryNote}</p>
            {lastAlert.mapsLink && (
              <a
                href={lastAlert.mapsLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[12px] font-bold underline"
              >
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Open GPS Location ({lastAlert.lat}, {lastAlert.lng})</span>
              </a>
            )}
            <div className="flex flex-wrap gap-2 pt-1">
              {contacts.map((c) => (
                <a
                  key={c.id}
                  href={`sms:${encodeURIComponent(c.phone)}?body=${encodeURIComponent(buildShareText(lastAlert))}`}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-[6px] bg-[#12355B] text-white font-semibold text-[12px]"
                >
                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>SMS {c.name}</span>
                </a>
              ))}
              <a
                href={`https://wa.me/?text=${encodeURIComponent(buildShareText(lastAlert))}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-[6px] bg-[#15803D] text-white font-semibold text-[12px]"
              >
                <span>Share via WhatsApp</span>
              </a>
            </div>
          </div>
        )}

        {/* Live Location Sharing */}
        <div className="pt-2 border-t border-[#E5E7E2] flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-[13px] font-bold text-[#12355B] inline-flex items-center gap-1.5">
              <Radio className={`h-4 w-4 ${sharingLive ? 'text-[#B91C1C]' : 'text-[#4B5563]'}`} aria-hidden="true" />
              <span>Live Location Sharing</span>
            </div>
            <p className="text-[12px] text-[#4B5563]">
              {gpsStatus || 'Share continuous GPS coordinates until you stop sharing.'}
              {liveCoords && ` (${liveCoords.lat}, ${liveCoords.lng})`}
              {liveChannel === 'rtdb' && ' · RTDB Live'}
            </p>
          </div>
          <button
            type="button"
            onClick={toggleLiveSharing}
            className={`min-h-[42px] px-4 rounded-[6px] font-semibold text-[13px] border cursor-pointer ${
              sharingLive
                ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                : 'bg-[#F7F7F2] text-[#12355B] border-[#12355B] hover:bg-[#12355B] hover:text-white'
            }`}
          >
            {sharingLive ? 'Stop Sharing Location' : 'Share Live Location'}
          </button>
        </div>
      </section>

      {/* Emergency Helplines */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {HELPLINES.map((h) => (
          <a
            key={h.number}
            href={`tel:${h.number}`}
            className="bg-white border border-[#D4D8D2] hover:border-[#F28C28] rounded-[8px] p-3.5 flex items-center justify-between gap-2 transition-colors"
          >
            <div className="min-w-0">
              <div className="text-[13px] font-bold text-[#12355B] truncate">{h.name}</div>
              <div className="text-[11px] text-[#4B5563] truncate">{h.desc}</div>
            </div>
            <span className="font-mono text-[18px] font-bold text-[#B91C1C] shrink-0">{h.number}</span>
          </a>
        ))}
      </section>

      {/* Trusted Contacts + Incident Reporting */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="bg-white border border-[#D4D8D2] rounded-[8px] p-4 space-y-3">
          <h2 className="text-[16px] font-bold text-[#12355B]">Trusted Emergency Contacts</h2>
          <form onSubmit={handleSaveContact} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={cName}
              onChange={(e) => setCName(e.target.value)}
              placeholder="Name"
              className="min-h-[40px] px-3 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
            />
            <input
              type="text"
              value={cRel}
              onChange={(e) => setCRel(e.target.value)}
              placeholder="Relationship"
              className="min-h-[40px] px-3 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
            />
            <input
              type="tel"
              value={cPhone}
              onChange={(e) => setCPhone(e.target.value)}
              placeholder="Phone number"
              className="min-h-[40px] px-3 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
            />
            <button
              type="submit"
              className="sm:col-span-3 min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-[6px] bg-[#12355B] text-white font-semibold text-[13px] cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{editingId ? 'Update contact' : 'Add trusted contact'}</span>
            </button>
          </form>
          {cStatus && <p className="text-[12px] text-[#4B5563]">{cStatus}</p>}

          <div className="divide-y divide-[#E5E7E2] border-t border-[#E5E7E2]">
            {loading ? (
              <p className="py-3 text-[12px] text-[#4B5563]">Loading contacts...</p>
            ) : contacts.length === 0 ? (
              <p className="py-3 text-[12px] text-[#4B5563]">No trusted contacts added yet.</p>
            ) : (
              contacts.map((c) => (
                <div key={c.id} className="py-2.5 flex items-center justify-between gap-2 text-[13px]">
                  <div className="min-w-0">
                    <div className="font-semibold text-[#12355B] truncate">
                      {c.name} <span className="text-[11px] font-normal text-[#4B5563]">· {c.relationship}</span>
                    </div>
                    <div className="font-mono text-[12px] text-[#4B5563]">{c.phone}</div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(c.id);
                        setCName(c.name);
                        setCRel(c.relationship);
                        setCPhone(c.phone);
                      }}
                      className="px-2 py-1 text-[11px] font-semibold rounded border border-[#CBD0C8] cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${c.name}`}
                      onClick={() => handleDeleteContact(c.id)}
                      className="h-8 w-8 inline-flex items-center justify-center rounded text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Report Unsafe Situation */}
        <section className="bg-white border border-[#D4D8D2] rounded-[8px] p-4 space-y-3">
          <h2 className="text-[16px] font-bold text-[#12355B] inline-flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
            <span>Report Unsafe Situation</span>
          </h2>
          <form onSubmit={handleSubmitIncident} className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <select
                value={incService}
                onChange={(e) => setIncService(e.target.value as ServiceType)}
                className="min-h-[40px] px-2.5 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
              >
                <option value="BRTS">BRTS</option>
                <option value="AMTS">AMTS</option>
              </select>
              <select
                value={incCat}
                onChange={(e) => setIncCat(e.target.value as IncidentReport['category'])}
                className="min-h-[40px] px-2.5 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
              >
                <option value="unsafe_stop">Unsafe stop / lighting</option>
                <option value="reckless_driving">Reckless driving</option>
                <option value="harassment">Harassment</option>
                <option value="theft">Theft / pickpocket</option>
                <option value="medical">Medical emergency</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={incRoute}
                onChange={(e) => setIncRoute(e.target.value)}
                placeholder="Route"
                className="min-h-[40px] px-2.5 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
              />
              <select
                value={incStop}
                onChange={(e) => setIncStop(e.target.value)}
                className="min-h-[40px] px-2.5 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
              >
                {STATIONS.slice(0, 30).map((s) => (
                  <option key={s.id} value={s.name}>{s.name}</option>
                ))}
              </select>
              <select
                value={incSev}
                onChange={(e) => setIncSev(e.target.value as IncidentReport['severity'])}
                className="min-h-[40px] px-2.5 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
            <textarea
              rows={3}
              value={incDesc}
              onChange={(e) => setIncDesc(e.target.value)}
              placeholder="Describe what happened (avoid sharing private personal details)..."
              className="w-full p-2.5 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
            />
            <button
              type="submit"
              className="w-full min-h-[42px] rounded-[6px] bg-[#F28C28] text-[#12355B] font-bold text-[13px] cursor-pointer"
            >
              Submit Safety Report
            </button>
          </form>
          {incNotice && <p className="text-[12px] text-[#4B5563]">{incNotice}</p>}
        </section>
      </div>

      {/* Previous SOS Alerts & Incident History */}
      <section className="bg-white border border-[#D4D8D2] rounded-[8px] p-4 space-y-3">
        <h2 className="text-[16px] font-bold text-[#12355B]">Previous Emergency Alerts &amp; Reports</h2>
        {alerts.length === 0 && incidents.length === 0 ? (
          <p className="text-[13px] text-[#4B5563]">No emergency alerts or incident reports yet.</p>
        ) : (
          <div className="divide-y divide-[#E5E7E2]">
            {alerts.map((a) => (
              <div key={a.id} className="py-2.5 text-[13px] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-[#B91C1C]">SOS Alert</span> · {a.message}
                  <div className="text-[11px] text-[#4B5563] font-mono">
                    {new Date(a.createdAt).toLocaleString()} {a.routeCode ? `· ${a.routeCode}` : ''}
                  </div>
                </div>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#FEF3C7] text-[#78350F]">
                  {a.deliveryStatus === 'confirmed_firestore' ? 'Logged (Firestore)' : 'Saved locally'}
                </span>
              </div>
            ))}
            {incidents.map((inc) => (
              <div key={inc.id} className="py-2.5 text-[13px] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-[#12355B]">{inc.serviceType} {inc.routeCode}</span> · {inc.description}
                  <div className="text-[11px] text-[#4B5563]">
                    {inc.stopName} · {new Date(inc.createdAt).toLocaleDateString()}
                  </div>
                </div>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#F7F7F2] border border-[#D4D8D2]">
                  {inc.syncStatus === 'synced' ? 'Synced' : 'Local'}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
