import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, LocateFixed, MapPin, LoaderCircle, ShieldCheck } from 'lucide-react';
import { Geolocation } from '@capacitor/geolocation';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

const CATEGORIES = [
  'Tools & Equipment', 'Medical & Emergency', 'Books & Study', 'Electronics',
  'Home & Kitchen', 'Vehicles & Rides', 'Skill Barter', 'Community Care', 'Others'
];

export const CreateListing: React.FC = () => {
  const { user, updateUserCoords } = useAuth();
  const navigate = useNavigate();
  const [type, setType] = useState('borrow');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Community Care');
  const [imageUrl, setImageUrl] = useState('');
  const [locationName, setLocationName] = useState(user?.location_name && user.location_name !== 'Nearby' ? user.location_name : '');
  const [coordinates, setCoordinates] = useState<{ lat: number; lon: number } | null>(
    user?.location_lat != null && user?.location_lon != null
      ? { lat: user.location_lat, lon: user.location_lon }
      : null
  );
  const [emergency, setEmergency] = useState(false);
  const [reward, setReward] = useState('');
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const locate = async () => {
    setLocating(true);
    setError('');
    try {
      const position = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 30000
      });
      // Round coordinates to roughly neighborhood-level precision to avoid exposing a home address.
      const lat = Number(position.coords.latitude.toFixed(3));
      const lon = Number(position.coords.longitude.toFixed(3));
      setCoordinates({ lat, lon });
      const profileArea = user?.location_name && user.location_name !== 'Nearby' ? user.location_name : '';
      const resolvedArea = locationName.trim() || profileArea || 'My nearby area';
      if (!locationName.trim()) setLocationName(resolvedArea);
      try {
        await updateUserCoords(lat, lon, resolvedArea);
      } catch {
        // Publishing uses the coordinates in this form even if profile sync is temporarily unavailable.
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Location permission is required to publish a nearby post.');
    } finally {
      setLocating(false);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (title.trim().length < 4) {
      setError('Title must contain at least 4 characters.');
      return;
    }
    if (description.trim().length < 10) {
      setError('Please add at least 10 characters describing the help needed or offered.');
      return;
    }
    if (!coordinates) {
      setError('Please use the location button to set your approximate location before publishing.');
      return;
    }
    if (!locationName.trim()) {
      setError('Enter your neighborhood or locality. Do not enter your house or flat number.');
      return;
    }

    setSubmitting(true);
    try {
      await api.listings.create({
        type,
        title: title.trim(),
        description: description.trim(),
        category,
        images: imageUrl.trim() || '',
        location_name: locationName.trim(),
        location_lat: coordinates.lat,
        location_lon: coordinates.lon,
        is_emergency: emergency,
        reward: reward.trim()
      });
      navigate('/home', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Your post could not be published. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 px-4 py-6 text-slate-900 dark:text-slate-100">
      <div className="mx-auto max-w-2xl">
        <Link to="/home" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500"><ArrowLeft className="h-4 w-4" /> Back to nearby posts</Link>
        <div className="mt-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-7">
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-600">Community exchange</p>
          <h1 className="mt-1 text-2xl font-extrabold">Create a real post</h1>
          <p className="mt-2 text-sm text-slate-500">Ask for help, lend an item, donate something or offer a skill.</p>

          {error && <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-900 p-3 text-sm text-rose-700 dark:text-rose-300">{error}</div>}

          <form onSubmit={submit} className="mt-6 space-y-5">
            <div>
              <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-500">What are you posting?</label>
              <div className="grid grid-cols-2 gap-2">
                {[['borrow','I need to borrow'],['lend','I can lend'],['donate','Give away free'],['barter','Exchange / barter'],['service','Offer a skill']].map(([value,label]) => (
                  <button key={value} type="button" onClick={() => setType(value)} className={`rounded-xl border px-3 py-3 text-left text-sm font-semibold ${type === value ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300' : 'border-slate-200 dark:border-slate-700'}`}>{label}</button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="post-title" className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">Title</label>
              <input id="post-title" required minLength={4} maxLength={100} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Need to borrow a ladder this weekend" className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3.5 py-3 text-sm outline-none focus:border-emerald-500" />
            </div>

            <div>
              <label htmlFor="post-category" className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">Category</label>
              <select id="post-category" value={category} onChange={(event) => setCategory(event.target.value)} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-3 text-sm">
                {CATEGORIES.map((value) => <option key={value}>{value}</option>)}
              </select>
            </div>

            <div>
              <label htmlFor="post-description" className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">Description</label>
              <textarea id="post-description" required minLength={10} maxLength={1500} rows={4} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Explain what you need or what you can offer, including timing and condition." className="w-full resize-y rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3.5 py-3 text-sm outline-none focus:border-emerald-500" />
            </div>

            <div>
              <label htmlFor="post-image" className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">Image URL (optional)</label>
              <input id="post-image" type="url" value={imageUrl} onChange={(event) => setImageUrl(event.target.value)} placeholder="https://…" className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3.5 py-3 text-sm outline-none focus:border-emerald-500" />
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-sm">Approximate location</p>
                  <p className="mt-1 text-xs text-slate-500">GPS is rounded to neighborhood-level precision. Never enter your house number.</p>
                </div>
                <MapPin className="h-5 w-5 text-emerald-600" />
              </div>
              <button type="button" onClick={locate} disabled={locating} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-emerald-600 px-3 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 disabled:opacity-60">
                {locating ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4" />}
                {locating ? 'Getting location…' : coordinates ? 'Refresh my location' : 'Use my current location'}
              </button>
              {coordinates && <p className="mt-2 text-xs text-emerald-700 dark:text-emerald-300"><ShieldCheck className="mr-1 inline h-3.5 w-3.5" /> Approximate coordinates ready</p>}
              <input aria-label="Neighborhood or locality" value={locationName} onChange={(event) => setLocationName(event.target.value)} placeholder="Neighborhood / locality (e.g. Kalyan West)" className="mt-3 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3.5 py-3 text-sm outline-none focus:border-emerald-500" />
            </div>

            <label className="flex items-start gap-3 rounded-xl border border-rose-200 dark:border-rose-900 p-4">
              <input type="checkbox" checked={emergency} onChange={(event) => setEmergency(event.target.checked)} className="mt-0.5 h-4 w-4 accent-rose-600" />
              <span><span className="block text-sm font-bold text-rose-700 dark:text-rose-300">Mark as an emergency request</span><span className="mt-1 block text-xs text-slate-500">For urgent community assistance only. Nearby HelpUp does not replace emergency services. In India, call 112 for immediate danger or life-threatening emergencies.</span></span>
            </label>

            <div>
              <label htmlFor="post-reward" className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">Optional thank-you / exchange</label>
              <input id="post-reward" value={reward} onChange={(event) => setReward(event.target.value)} placeholder="e.g. I can help with maths tutoring in return" className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3.5 py-3 text-sm outline-none focus:border-emerald-500" />
            </div>

            <button type="submit" disabled={submitting || locating} className="w-full rounded-xl bg-emerald-600 px-4 py-3.5 text-sm font-extrabold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60">
              {submitting ? 'Publishing…' : 'Publish to Nearby HelpUp'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
