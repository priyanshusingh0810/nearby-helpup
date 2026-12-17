import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle, ArrowRight, Heart, LocateFixed, MapPin, Plus,
  RefreshCw, Search, ShieldCheck, SlidersHorizontal
} from 'lucide-react';
import { Geolocation } from '@capacitor/geolocation';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

type Listing = {
  id: number;
  title: string;
  description: string;
  type: string;
  category: string;
  images?: string;
  location_name?: string;
  location_lat: number;
  location_lon: number;
  is_emergency: boolean;
  status: string;
  created_at: string;
  owner_id: number;
  owner?: { name?: string; profile_photo?: string; trust_score?: number; identity_verified?: boolean };
};

const CATEGORIES = [
  'Tools & Equipment', 'Electronics', 'Books & Study', 'Home & Kitchen',
  'Medical & Emergency', 'Vehicles & Rides', 'Skill Barter', 'Community Care', 'Others'
];

const distanceKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const toRad = (value: number) => value * Math.PI / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const TYPE_LABELS: Record<string, string> = {
  borrow: 'Needs to borrow', lend: 'Available to lend', barter: 'Skill / item exchange',
  donate: 'Free to give', service: 'Volunteer help'
};

const getSavedIds = (userId?: number): number[] => {
  try {
    const saved = localStorage.getItem(`nearby-helpup:favorites:${userId ?? 'guest'}`);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed.filter((id) => Number.isInteger(id)) : [];
  } catch {
    return [];
  }
};

export const Home: React.FC = () => {
  const { user, updateUserCoords } = useAuth();
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const [category, setCategory] = useState('');
  const [type, setType] = useState('');
  const [radius, setRadius] = useState(10);
  const [favorites, setFavorites] = useState<number[]>(() => getSavedIds(user?.id));
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState('');
  const hasLocation = user?.location_lat != null && user?.location_lon != null;

  const loadListings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.listings.getAll({
        type: type || undefined,
        category: category || undefined,
        search: submittedSearch || undefined
      });
      if (!Array.isArray(data)) throw new Error('The server returned an unexpected listings response.');
      const visible = hasLocation
        ? data.filter((item: Listing) =>
            Number.isFinite(item.location_lat) &&
            Number.isFinite(item.location_lon) &&
            distanceKm(user.location_lat!, user.location_lon!, item.location_lat, item.location_lon) <= radius
          )
        : data;
      setListings(visible);
    } catch (err) {
      setListings([]);
      setError(err instanceof Error ? err.message : 'Could not load nearby listings.');
    } finally {
      setLoading(false);
    }
  }, [type, category, submittedSearch, radius, user?.location_lat, user?.location_lon]);

  useEffect(() => { void loadListings(); }, [loadListings]);

  useEffect(() => {
    setFavorites(getSavedIds(user?.id));
  }, [user?.id]);

  const toggleFavorite = (id: number) => {
    setFavorites((current) => {
      const next = current.includes(id) ? current.filter((value) => value !== id) : [...current, id];
      localStorage.setItem(`nearby-helpup:favorites:${user?.id ?? 'guest'}`, JSON.stringify(next));
      return next;
    });
  };

  const useMyLocation = async () => {
    setLocating(true);
    setLocationMessage('');
    try {
      const position = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 60000
      });
      const lat = Number(position.coords.latitude.toFixed(3));
      const lon = Number(position.coords.longitude.toFixed(3));
      const area = user?.location_name && user.location_name !== 'Nearby' ? user.location_name : 'Current area';
      await updateUserCoords(lat, lon, area);
      setLocationMessage('Approximate location updated. Nearby results refreshed.');
    } catch (err) {
      setLocationMessage(err instanceof Error ? err.message : 'Location permission was not granted.');
    } finally {
      setLocating(false);
    }
  };

  const emergencies = useMemo(() => listings.filter((item) => item.is_emergency), [listings]);
  const regularListings = useMemo(() => listings.filter((item) => !item.is_emergency), [listings]);

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    setSubmittedSearch(search.trim());
  };

  const imageFor = (item: Listing) => item.images?.split(';').map((value) => value.trim()).find(Boolean);

  return (
    <div className="min-h-screen w-full bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <section className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-4 py-6 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-emerald-600">Your neighborhood network</p>
              <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold">Hello, {user?.name?.split(' ')[0] || 'Neighbor'} 👋</h1>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {hasLocation ? (user?.location_name && user.location_name !== 'Nearby' ? user.location_name : 'Approximate location set') : 'Set your location to filter posts by distance.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={useMyLocation} disabled={locating} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-semibold disabled:opacity-60">
                {locating ? <RefreshCw className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4" />}
                {locating ? 'Finding you…' : 'Use my location'}
              </button>
              <Link to="/create-listing" className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700">
                <Plus className="h-4 w-4" /> Create a post
              </Link>
            </div>
          </div>
          {locationMessage && <p role="status" className="mt-3 text-xs text-slate-500">{locationMessage}</p>}
          <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800 p-3">
              <p className="text-2xl font-extrabold">{regularListings.length}</p>
              <p className="text-xs text-slate-500">Active community posts</p>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800 p-3">
              <p className="text-2xl font-extrabold text-rose-600">{emergencies.length}</p>
              <p className="text-xs text-slate-500">Emergency requests</p>
            </div>
            <div className="col-span-2 sm:col-span-1 rounded-xl bg-slate-50 dark:bg-slate-800 p-3">
              <p className="text-2xl font-extrabold">{favorites.length}</p>
              <p className="text-xs text-slate-500">Saved on this device</p>
            </div>
          </div>
        </div>
      </section>

      <main className="max-w-6xl mx-auto px-4 py-6 sm:px-6">
        {!hasLocation && <div className="mt-4 rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-200">Location is not set. Posts are not distance-filtered until you tap “Use my location”.</div>}

        <form onSubmit={submitSearch} className="mt-4 flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search items, skills or help…" className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-3 pl-10 pr-3 text-sm outline-none focus:border-emerald-500" />
          </div>
          <button type="submit" className="rounded-xl bg-slate-900 dark:bg-emerald-600 px-4 text-sm font-bold text-white">Search</button>
        </form>

        <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
          <label className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3">
            <SlidersHorizontal className="h-4 w-4 text-slate-400" />
            <select value={type} onChange={(event) => setType(event.target.value)} className="w-full bg-transparent py-3 text-sm outline-none">
              <option value="">All post types</option>
              {Object.entries(TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3">
            <select value={category} onChange={(event) => setCategory(event.target.value)} className="w-full bg-transparent py-3 text-sm outline-none">
              <option value="">All categories</option>
              {CATEGORIES.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          <label className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3">
            <select value={radius} disabled={!hasLocation} onChange={(event) => setRadius(Number(event.target.value))} className="w-full bg-transparent py-3 text-sm outline-none disabled:opacity-40">
              {[2, 5, 10, 25, 50].map((value) => <option key={value} value={value}>Within {value} km</option>)}
            </select>
          </label>
        </div>

        {emergencies.length > 0 && (
          <section className="mt-6 rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-4">
            <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300 font-bold">
              <AlertTriangle className="h-5 w-5" /> Nearby emergency requests
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {emergencies.map((item) => (
                <Link key={item.id} to={`/listing/${item.id}`} className="rounded-xl bg-white dark:bg-slate-900 p-3 border border-rose-100 dark:border-rose-900">
                  <p className="font-bold text-sm">{item.title}</p>
                  <p className="mt-1 text-xs text-slate-500">{item.location_name || 'Location not provided'}</p>
                </Link>
              ))}
            </div>
          </section>
        )}

        <div className="mt-7 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold">Community posts</h2>
            <p className="text-xs text-slate-500">Posts retrieved from the Nearby HelpUp server</p>
          </div>
          <button onClick={() => void loadListings()} className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>

        {loading ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((item) => <div key={item} className="h-64 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />)}
          </div>
        ) : error ? (
          <div className="mt-5 rounded-2xl border border-rose-200 bg-white dark:bg-slate-900 dark:border-rose-900 p-5">
            <p className="font-bold text-rose-700 dark:text-rose-300">Could not connect to Nearby HelpUp</p>
            <p className="mt-1 text-sm text-slate-500">{error}</p>
            <button onClick={() => void loadListings()} className="mt-3 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-bold text-white">Try again</button>
          </div>
        ) : regularListings.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center">
            <MapPin className="mx-auto h-8 w-8 text-slate-400" />
            <h3 className="mt-3 font-bold">No real posts found in this search</h3>
            <p className="mt-1 text-sm text-slate-500">Try a wider radius, clear filters, or be the first neighbor to post.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button onClick={() => { setType(''); setCategory(''); setSubmittedSearch(''); setSearch(''); setRadius(50); }} className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-semibold">Clear filters</button>
              <Link to="/create-listing" className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white">Create first post</Link>
            </div>
          </div>
        ) : (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {regularListings.map((item) => {
              const image = imageFor(item);
              const saved = favorites.includes(item.id);
              return (
                <article key={item.id} className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  {image ? <img src={image} alt="" loading="lazy" className="h-40 w-full object-cover" /> : <div className="h-40 bg-gradient-to-br from-emerald-50 to-slate-100 dark:from-emerald-950 dark:to-slate-800 flex items-center justify-center text-emerald-700 dark:text-emerald-300"><Heart className="h-8 w-8" /></div>}
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded-full bg-emerald-50 dark:bg-emerald-950 px-2.5 py-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">{TYPE_LABELS[item.type] || item.type}</span>
                      <button onClick={() => toggleFavorite(item.id)} aria-label={saved ? 'Remove saved post' : 'Save post'} className="rounded-full p-1.5 text-slate-400 hover:text-rose-500">
                        <Heart className={`h-4 w-4 ${saved ? 'fill-rose-500 text-rose-500' : ''}`} />
                      </button>
                    </div>
                    <p className="mt-2 text-[10px] font-bold uppercase tracking-wide text-slate-500">{item.category}</p>
                    <h3 className="mt-1 font-bold leading-snug">{item.title}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-slate-500 line-clamp-3">{item.description}</p>
                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold">{item.owner?.name || 'Community member'}</p>
                        <p className="truncate text-[10px] text-slate-500">{item.location_name || 'Location not provided'}</p>
                      </div>
                      <Link to={`/listing/${item.id}`} className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white">View <ArrowRight className="h-3 w-3" /></Link>
                    </div>
                    {item.owner?.identity_verified && <p className="mt-2 flex items-center gap-1 text-[10px] text-emerald-700 dark:text-emerald-400"><ShieldCheck className="h-3 w-3" /> Identity verified</p>}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};
