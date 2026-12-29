import { CheckCircle2, MessageSquare, Search, Send, Upload, X } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  loadLostFoundItems,
  loadLostFoundMessages,
  markLostFoundRecovered,
  saveLostFoundItem,
  sendLostFoundMessage,
  uploadFeaturePhoto,
} from '../../lib/featuresService';
import type {
  LostFoundCategory,
  LostFoundItem,
  LostFoundKind,
  LostFoundMessage,
  ServiceType,
} from '../../types/features';

interface LostFoundPageProps {
  uid: string;
  displayName: string;
}

const CATEGORIES: Array<{ id: LostFoundCategory; label: string }> = [
  { id: 'wallet', label: 'Wallet / Purse' },
  { id: 'phone', label: 'Phone / Mobile' },
  { id: 'bag', label: 'Bag / Backpack' },
  { id: 'documents', label: 'ID / Documents' },
  { id: 'keys', label: 'Keys' },
  { id: 'electronics', label: 'Electronics' },
  { id: 'other', label: 'Other' },
];

export function LostFoundPage({ uid, displayName }: LostFoundPageProps) {
  const [items, setItems] = useState<LostFoundItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState<LostFoundKind | null>(null);

  // Filters
  const [searchQ, setSearchQ] = useState('');
  const [fKind, setFKind] = useState<'all' | LostFoundKind>('all');
  const [fCat, setFCat] = useState<'all' | LostFoundCategory>('all');
  const [fRoute, setFRoute] = useState('');
  const [fStatus, setFStatus] = useState<'all' | 'open' | 'recovered'>('all');
  const [mineOnly, setMineOnly] = useState(false);

  // Form fields
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<LostFoundCategory>('bag');
  const [description, setDescription] = useState('');
  const [serviceType, setServiceType] = useState<ServiceType>('BRTS');
  const [busNumber, setBusNumber] = useState('');
  const [routeCode, setRouteCode] = useState('1');
  const [location, setLocation] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [contactPref, setContactPref] = useState<'in_app_message' | 'station_desk'>('in_app_message');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formMsg, setFormMsg] = useState<string | null>(null);

  // Secure In-App Messaging modal (never exposes personal phone/email!)
  const [chatItem, setChatItem] = useState<LostFoundItem | null>(null);
  const [messages, setMessages] = useState<LostFoundMessage[]>([]);
  const [msgText, setMsgText] = useState('');

  useEffect(() => {
    void loadLostFoundItems().then((list) => {
      setItems(list);
      setLoading(false);
    });
  }, []);

  const filtered = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return items.filter((it) => {
      if (fKind !== 'all' && it.kind !== fKind) return false;
      if (fCat !== 'all' && it.category !== fCat) return false;
      if (fStatus !== 'all' && it.status !== fStatus) return false;
      if (mineOnly && it.ownerUid !== uid) return false;
      if (fRoute.trim() && !it.routeCode.toLowerCase().includes(fRoute.trim().toLowerCase())) return false;
      if (
        q &&
        !`${it.itemName} ${it.description} ${it.location} ${it.busNumber} ${it.routeCode}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, searchQ, fKind, fCat, fStatus, fRoute, mineOnly, uid]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!showForm || !itemName.trim() || !location.trim()) {
      setFormMsg('Item name and location are required.');
      return;
    }
    setSubmitting(true);
    setFormMsg(null);
    try {
      let photoUrl: string | undefined;
      let photoStorageMode: LostFoundItem['photoStorageMode'] = 'none';
      if (photoFile) {
        const uploaded = await uploadFeaturePhoto('lostFound', uid, photoFile);
        if (uploaded) {
          photoUrl = uploaded.url;
          photoStorageMode = uploaded.mode;
        }
      }

      const item: LostFoundItem = {
        id: `lf_${Date.now()}`,
        kind: showForm,
        ownerUid: uid,
        ownerDisplayName: displayName || 'Passenger',
        itemName: itemName.trim().slice(0, 100),
        category,
        description: description.trim().slice(0, 500),
        photoUrl,
        photoStorageMode,
        serviceType,
        busNumber: busNumber.trim().slice(0, 24),
        routeCode: routeCode.trim().slice(0, 20),
        location: location.trim().slice(0, 100),
        date,
        contactPreference: contactPref,
        status: 'open',
        createdAt: new Date().toISOString(),
      };
      const res = await saveLostFoundItem(item);
      setItems((prev) => [item, ...prev]);
      setShowForm(null);
      setItemName('');
      setDescription('');
      setBusNumber('');
      setLocation('');
      setPhotoFile(null);
      setFormMsg(
        res.synced
          ? 'Report published securely to Firestore (no personal phone/email shared).'
          : 'Report saved locally (deploy Firestore rules to share across users).',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const openChat = async (item: LostFoundItem) => {
    setChatItem(item);
    const list = await loadLostFoundMessages(item.id);
    setMessages(list);
  };

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!chatItem || !msgText.trim()) return;
    const msg: LostFoundMessage = {
      id: `lfm_${Date.now()}`,
      itemId: chatItem.id,
      senderUid: uid,
      senderName: displayName || 'Passenger',
      text: msgText.trim().slice(0, 500),
      createdAt: new Date().toISOString(),
    };
    await sendLostFoundMessage(msg);
    setMessages((prev) => [...prev, msg]);
    setMsgText('');
  };

  const handleRecovered = async (item: LostFoundItem) => {
    await markLostFoundRecovered(item);
    setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, status: 'recovered' } : x)));
  };

  return (
    <div className="max-w-5xl mx-auto px-1 sm:px-0 py-2 space-y-4">
      {/* Header + Actions */}
      <section className="bg-white border border-[#D4D8D2] rounded-[8px] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-[#12355B]">Lost &amp; Found Portal</h1>
          <p className="text-[13px] text-[#4B5563]">
            Privacy-first reporting for BRTS &amp; AMTS. Personal phone numbers and emails are never publicly displayed.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowForm(showForm === 'lost' ? null : 'lost')}
            className="min-h-[40px] px-3.5 rounded-[6px] bg-[#12355B] text-white font-semibold text-[13px] cursor-pointer"
          >
            Report Lost Item
          </button>
          <button
            type="button"
            onClick={() => setShowForm(showForm === 'found' ? null : 'found')}
            className="min-h-[40px] px-3.5 rounded-[6px] bg-[#F28C28] text-[#12355B] font-bold text-[13px] cursor-pointer"
          >
            Report Found Item
          </button>
        </div>
      </section>

      {formMsg && (
        <div className="p-3 rounded-[6px] bg-[#EFF6FF] border border-[#93C5FD] text-[12px] text-[#12355B] font-semibold">
          {formMsg}
        </div>
      )}

      {/* Lost / Found Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white border border-[#12355B] rounded-[8px] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-bold text-[#12355B]">
              {showForm === 'lost' ? 'Report a Lost Item' : 'Report a Found Item'}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(null)}
              className="h-8 w-8 inline-flex items-center justify-center rounded hover:bg-[#F7F7F2] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="Item name (e.g. Black leather wallet)"
              required
              className="min-h-[42px] px-3 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as LostFoundCategory)}
              className="min-h-[42px] px-2.5 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
            >
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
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
              placeholder="Route (e.g. 1, 137)"
              className="min-h-[42px] px-3 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
            />
            <input
              type="text"
              value={busNumber}
              onChange={(e) => setBusNumber(e.target.value)}
              placeholder="Bus number (optional)"
              className="min-h-[42px] px-3 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
            />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="min-h-[42px] px-3 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
            />
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder={showForm === 'lost' ? 'Last seen location' : 'Found location'}
              required
              className="sm:col-span-2 min-h-[42px] px-3 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
            />
            <select
              value={contactPref}
              onChange={(e) => setContactPref(e.target.value as 'in_app_message' | 'station_desk')}
              className="min-h-[42px] px-2.5 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
            >
              <option value="in_app_message">Secure in-app message</option>
              <option value="station_desk">Station help desk</option>
            </select>
          </div>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe distinguishing marks (do NOT write phone numbers, emails, or ID numbers)..."
            className="w-full p-2.5 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-[12px] font-semibold text-[#12355B] cursor-pointer">
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>{photoFile ? photoFile.name : 'Upload item photo (JPG/PNG/WebP)'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
              />
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[40px] px-5 rounded-[6px] bg-[#F28C28] text-[#12355B] font-bold text-[13px] cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : `Submit ${showForm === 'lost' ? 'Lost' : 'Found'} Report`}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter Bar */}
      <section className="bg-white border border-[#D4D8D2] rounded-[8px] p-3 grid grid-cols-2 sm:grid-cols-6 gap-2">
        <div className="col-span-2 relative">
          <Search className="h-4 w-4 text-[#6B7280] absolute left-2.5 top-3" aria-hidden="true" />
          <input
            type="search"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="Search items, locations..."
            className="w-full min-h-[40px] pl-8 pr-3 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
          />
        </div>
        <select
          value={fKind}
          onChange={(e) => setFKind(e.target.value as 'all' | LostFoundKind)}
          className="min-h-[40px] px-2 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[12px]"
        >
          <option value="all">Lost &amp; Found</option>
          <option value="lost">Lost only</option>
          <option value="found">Found only</option>
        </select>
        <select
          value={fCat}
          onChange={(e) => setFCat(e.target.value as 'all' | LostFoundCategory)}
          className="min-h-[40px] px-2 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[12px]"
        >
          <option value="all">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </select>
        <select
          value={fStatus}
          onChange={(e) => setFStatus(e.target.value as 'all' | 'open' | 'recovered')}
          className="min-h-[40px] px-2 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[12px]"
        >
          <option value="all">All statuses</option>
          <option value="open">Open</option>
          <option value="recovered">Recovered</option>
        </select>
        <button
          type="button"
          aria-pressed={mineOnly}
          onClick={() => setMineOnly((v) => !v)}
          className={`min-h-[40px] px-2 rounded-[6px] border text-[12px] font-semibold cursor-pointer ${
            mineOnly ? 'bg-[#12355B] text-white border-[#12355B]' : 'bg-[#F7F7F2] text-[#1C1C1C] border-[#CBD0C8]'
          }`}
        >
          My Reports
        </button>
      </section>

      {/* Item Cards */}
      {loading ? (
        <p className="text-[13px] text-[#4B5563]">Loading Lost &amp; Found reports...</p>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#D4D8D2] rounded-[8px] p-6 text-center text-[13px] text-[#4B5563]">
          No items match your filters yet. Use the buttons above to report a lost or found item.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((item) => (
            <article key={item.id} className="bg-white border border-[#D4D8D2] rounded-[8px] overflow-hidden flex flex-col">
              {item.photoUrl && (
                <img
                  src={item.photoUrl}
                  alt={item.itemName}
                  className="w-full h-36 object-cover border-b border-[#E5E7E2]"
                />
              )}
              <div className="p-3.5 space-y-2 flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                  <span
                    className={`px-2 py-0.5 rounded uppercase ${
                      item.kind === 'lost' ? 'bg-[#FEE2E2] text-[#7F1D1D]' : 'bg-[#DCFCE7] text-[#14532D]'
                    }`}
                  >
                    {item.kind}
                  </span>
                  <span className="font-mono text-[#4B5563]">
                    {item.serviceType} {item.routeCode}
                  </span>
                </div>
                <h3 className="text-[15px] font-bold text-[#12355B]">{item.itemName}</h3>
                {item.description && <p className="text-[12px] text-[#4B5563] line-clamp-2">{item.description}</p>}
                <div className="text-[11px] text-[#525866] mt-auto pt-1 space-y-0.5">
                  <div>{item.location} · {item.date}</div>
                  {item.busNumber && <div>Bus: {item.busNumber}</div>}
                  <div>Posted by {item.ownerDisplayName} · {item.status === 'recovered' ? 'Recovered' : 'Open'}</div>
                </div>
                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => openChat(item)}
                    className="flex-1 min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-[6px] border border-[#12355B] text-[#12355B] text-[12px] font-semibold cursor-pointer"
                  >
                    <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Message</span>
                  </button>
                  {item.ownerUid === uid && item.status === 'open' && (
                    <button
                      type="button"
                      onClick={() => handleRecovered(item)}
                      className="min-h-[36px] px-2.5 inline-flex items-center gap-1 rounded-[6px] bg-[#15803D] text-white text-[12px] font-semibold cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Recovered</span>
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Secure In-App Messaging Modal */}
      {chatItem && (
        <div className="fixed inset-0 z-50 bg-black/50 p-4 flex items-center justify-center">
          <div className="bg-white border border-[#D4D8D2] rounded-[10px] w-full max-w-md max-h-[80vh] flex flex-col">
            <div className="p-3.5 border-b border-[#E5E7E2] flex items-center justify-between">
              <div>
                <div className="text-[14px] font-bold text-[#12355B]">{chatItem.itemName}</div>
                <div className="text-[11px] text-[#4B5563]">
                  Private in-app thread · Do not share bank/OTP details
                </div>
              </div>
              <button
                type="button"
                onClick={() => setChatItem(null)}
                className="h-8 w-8 inline-flex items-center justify-center rounded hover:bg-[#F7F7F2] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {messages.length === 0 ? (
                <p className="text-[12px] text-[#4B5563] text-center py-6">
                  No messages yet. Ask about ownership details safely here.
                </p>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`p-2.5 rounded-[6px] text-[12px] max-w-[85%] ${
                      m.senderUid === uid
                        ? 'ml-auto bg-[#12355B] text-white'
                        : 'bg-[#F7F7F2] text-[#1C1C1C]'
                    }`}
                  >
                    <div className="font-bold text-[10px] opacity-80">{m.senderName}</div>
                    <div>{m.text}</div>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleSendMessage} className="p-3 border-t border-[#E5E7E2] flex gap-2">
              <input
                type="text"
                value={msgText}
                onChange={(e) => setMsgText(e.target.value)}
                placeholder="Write a message..."
                className="flex-1 min-h-[40px] px-3 rounded-[6px] border border-[#CBD0C8] bg-[#F7F7F2] text-[13px]"
              />
              <button
                type="submit"
                className="min-h-[40px] px-3 rounded-[6px] bg-[#F28C28] text-[#12355B] font-bold inline-flex items-center cursor-pointer"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
