import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Clock, LocateFixed, MapPin, Plus, RefreshCw, ShieldAlert } from 'lucide-react';
import { Geolocation } from '@capacitor/geolocation';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

const distanceKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const toRad = (value: number) => value * Math.PI / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

type EmergencyPost = {
  id: number;
  title: string;
  description: string;
  category: string;
  location_name?: string;
  owner_id: number;
  location_lat: number;
  location_lon: number;
  expires_at?: string | null;
  owner?: { name?: string; profile_photo?: string; trust_score?: number };
};

export const Emergency: React.FC = () => {
  const { user, updateUserCoords } = useAuth();
  const navigate = useNavigate();
  const [posts, setPosts] = useState<EmergencyPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [locating, setLocating] = useState(false);
  const [now, setNow] = useState(Date.now());

  const load = useCallback(async () => {
    if (user?.location_lat == null || user?.location_lon == null) {
      setPosts([]);
      setError('Set your approximate location to see emergency requests within 10 km.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const result = await api.listings.getAll({ is_emergency: true });
      const nearby = Array.isArray(result) ? result.filter((post: EmergencyPost) =>
        Number.isFinite(post.location_lat) &&
        Number.isFinite(post.location_lon) &&
        distanceKm(user.location_lat!, user.location_lon!, post.location_lat, post.location_lon) <= 10
      ) : [];
      setPosts(nearby);
    } catch (err) {
      setPosts([]);
      setError(err instanceof Error ? err.message : 'Emergency requests could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [user?.location_lat, user?.location_lon]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const locate = async () => {
    setLocating(true);
    setError('');
    try {
      const position = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
      const lat = Number(position.coords.latitude.toFixed(3));
      const lon = Number(position.coords.longitude.toFixed(3));
      await updateUserCoords(lat, lon, user?.location_name || 'Current area');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not access your location.');
    } finally {
      setLocating(false);
    }
  };

  const countdown = (expiresAt?: string | null) => {
    if (!expiresAt) return 'No expiry set';
    const expiry = new Date(expiresAt).getTime();
    if (!Number.isFinite(expiry)) return 'Expiry unavailable';
    const diff = expiry - now;
    if (diff <= 0) return 'Expired';
    const hours = Math.floor(diff / 3600000);
    const minutes = Math.floor((diff % 3600000) / 60000);
    const seconds = Math.floor((diff % 60000) / 1000);
    return hours ? `${hours}h ${minutes}m left` : `${minutes}m ${seconds}s left`;
  };

  const respond = async (post: EmergencyPost) => {
    try {
      const chat = await api.chats.getOrCreate(post.owner_id, post.id);
      navigate(`/chat?id=${chat.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start a conversation with this neighbor.');
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 dark:bg-slate-950 px-4 py-6 text-slate-900 dark:text-slate-100">
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-rose-600"><AlertTriangle className="h-4 w-4" /> Community safety</p>
            <h1 className="mt-1 text-2xl font-extrabold">Nearby emergency requests</h1>
            <p className="mt-1 text-sm text-slate-500">Community assistance posts within 10 km of your saved approximate location.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={locate} disabled={locating} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-semibold disabled:opacity-60">
              {locating ? <RefreshCw className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4" />}
              {locating ? 'Finding location…' : 'Update location'}
            </button>
            <Link to="/create-listing" className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white"><Plus className="h-4 w-4" /> Raise request</Link>
          </div>
        </div>

        <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 p-4 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
          <ShieldAlert className="h-5 w-5 shrink-0" />
          <p><strong>Important:</strong> Nearby HelpUp is a neighbor-to-neighbor coordination tool, not an emergency service. For immediate danger, medical emergencies or fire in India, call <strong>112</strong>. Do not wait for an app response.</p>
        </div>

        {error && <div role="alert" className="mt-5 rounded-xl border border-rose-200 dark:border-rose-900 bg-white dark:bg-slate-900 p-4 text-sm text-rose-700 dark:text-rose-300">{error}</div>}

        <div className="mt-6 flex items-center justify-between">
          <div><h2 className="font-bold">Active community requests</h2><p className="text-xs text-slate-500">Data loaded from the Nearby HelpUp API</p></div>
          <button onClick={() => void load()} className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400"><RefreshCw className="h-3.5 w-3.5" /> Refresh</button>
        </div>

        {loading ? <div className="mt-4 grid gap-4 sm:grid-cols-2">{[1,2].map((id) => <div key={id} className="h-48 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />)}</div>
        : posts.length === 0 && !error ? <div className="mt-4 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center"><p className="font-bold">No active emergency requests found nearby</p><p className="mt-1 text-sm text-slate-500">This only means no matching posts were returned. It does not confirm that your area is safe.</p></div>
        : posts.length > 0 ? <div className="mt-4 grid gap-4 sm:grid-cols-2">{posts.map((post) => <article key={post.id} className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-white dark:bg-slate-900 p-5"><div className="flex items-center justify-between gap-2"><span className="rounded-full bg-rose-50 dark:bg-rose-950 px-2.5 py-1 text-[10px] font-bold uppercase text-rose-700 dark:text-rose-300">{post.category}</span><span className="inline-flex items-center gap-1 text-[10px] text-slate-500"><Clock className="h-3 w-3" />{countdown(post.expires_at)}</span></div><h3 className="mt-3 font-extrabold">{post.title}</h3><p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{post.description}</p><p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500"><MapPin className="h-3.5 w-3.5" />{post.location_name || 'Location not provided'}</p><div className="mt-4 flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-3"><span className="text-xs font-semibold">{post.owner?.name || 'Community member'}</span><button onClick={() => void respond(post)} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white">Offer help</button></div></article>)}</div> : null}
      </div>
    </main>
  );
};
