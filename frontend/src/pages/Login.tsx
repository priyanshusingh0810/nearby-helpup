import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  Lock, 
  Mail, 
  User, 
  ShieldAlert, 
  ArrowRight, 
  Phone, 
  Check, 
  AlertCircle, 
  RefreshCw, 
  LogIn,
  Key,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Copy,
  Info,
  ShieldCheck,
  Radio,
  Eye,
  EyeOff,
  Heart
} from 'lucide-react';
import GlassCard from '../components/common/GlassCard';
import { api } from '../services/api';

export const Login: React.FC = () => {
  const { login, signup, googleSignIn, phoneSignIn } = useAuth();
  const navigate = useNavigate();
  
  // Method switching ('email' | 'phone')
  const [loginMethod, setLoginMethod] = useState<'email' | 'phone'>('email');
  const [isSignUp, setIsSignUp] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  
  // Email fields
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [college, setCollege] = useState('');
  
  // Real-time validations
  const [emailError, setEmailError] = useState('');
  const [emailExists, setEmailExists] = useState<boolean | null>(null);
  const [checkingEmail, setCheckingEmail] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState({ score: 0, text: '', color: 'bg-slate-200' });
  
  // Mobile login fields
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [countdown, setCountdown] = useState(0);
  
  // Modals & loading states
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Real-time email validation & DB exist check
  const handleEmailChange = async (val: string) => {
    setEmail(val);
    setEmailExists(null);
    if (!val) {
      setEmailError('');
      return;
    }
    const isValid = /\S+@\S+\.\S+/.test(val);
    if (!isValid) {
      setEmailError('Invalid email format');
      return;
    }
    setEmailError('');
    
    // Check DB existence (debounced in production, fast for responsiveness here)
    setCheckingEmail(true);
    try {
      const res = await api.auth.checkEmail(val);
      setEmailExists(res.exists);
    } catch (e) {
      // Fail silently
    } finally {
      setCheckingEmail(false);
    }
  };

  // Real-time password strength
  const handlePasswordChange = (val: string) => {
    setPassword(val);
    if (!val) {
      setPasswordStrength({ score: 0, text: '', color: 'bg-slate-200' });
      return;
    }
    let score = 0;
    if (val.length >= 6) score += 1;
    if (/[A-Z]/.test(val)) score += 1;
    if (/[0-9]/.test(val)) score += 1;
    if (/[^A-Za-z0-9]/.test(val)) score += 1;

    let text = 'Weak';
    let color = 'bg-gradient-to-r from-rose-500 to-rose-400';
    if (score === 2) {
      text = 'Medium';
      color = 'bg-gradient-to-r from-amber-500 to-amber-400';
    } else if (score >= 3) {
      text = 'Strong';
      color = 'bg-gradient-to-r from-emerald-500 to-emerald-400';
    }
    setPasswordStrength({ score, text, color });
  };

  // Send OTP countdown hook
  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const [receivedOtp, setReceivedOtp] = useState('');

  const handleSendOtp = async () => {
    if (phone.length < 10) return;
    setError('');
    try {
      const res = await api.auth.requestOtp(phone);
      setOtpSent(true);
      setCountdown(30);
      setReceivedOtp(res.otp);
      alert(`[SMS GATEWAY] Verification code sent to ${phone}: ${res.otp}. Please type this code to login.`);
    } catch (err: any) {
      setError(err.message || 'Failed to send verification code');
    }
  };

  // Form submit (Email/Phone Sign In / Sign Up)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (isSignUp && password.length < 10) {
      setError('Use a password with at least 10 characters.');
      return;
    }
    setLoading(true);

    try {
      if (loginMethod === 'phone') {
        await phoneSignIn(phone, otp);
      } else {
        if (isSignUp) {
          await signup({
            email,
            username,
            name,
            password,
            college,
            location_lat: null,
            location_lon: null,
            location_name: 'Nearby',
          });
        } else {
          await login(email, password);
        }
      }
      navigate('/home');
    } catch (err: any) {
      setError(err.message || 'Authentication failed. Please verify fields.');
    } finally {
      setLoading(false);
    }
  };

  // Google OAuth & Firebase configuration
  const activeClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '401820413933-mi81nriei4p8rrhrc63vh5hvkukasl48.apps.googleusercontent.com';

  // 2. Initialize Google Identity Services (GIS)
  useEffect(() => {
    let checkTimer: any = null;

    const setupGis = () => {
      const google = (window as any).google;
      if (!google?.accounts) return false;

      if (activeClientId) {
        try {
          // Initialize Google ID Token / One-Tap
          google.accounts.id.initialize({
            client_id: activeClientId,
            auto_select: false,
            callback: async (response: any) => {
              if (response?.credential) {
                setLoading(true);
                setError('');
                try {
                  await googleSignIn({ credential: response.credential });
                  navigate('/home');
                } catch (err: any) {
                  setError(err.message || 'Google authentication failed');
                  setLoading(false);
                }
              }
            },
          });

          // Render official button if container exists
          const btnContainer = document.getElementById('googleSignInOfficialBtn');
          if (btnContainer) {
            btnContainer.innerHTML = '';
            google.accounts.id.renderButton(btnContainer, {
              theme: 'outline',
              size: 'large',
              width: 320,
              shape: 'rectangular',
              text: 'continue_with',
            });
          }
        } catch (e) {
          console.error('Failed to initialize Google Identity Services', e);
        }
      }
      return true;
    };

    if (!setupGis()) {
      checkTimer = setInterval(() => {
        if (setupGis()) {
          clearInterval(checkTimer);
        }
      }, 300);
    }

    return () => {
      if (checkTimer) clearInterval(checkTimer);
    };
  }, [activeClientId]);

  // Shared input class with clean modern focus ring
  const inputClass = "h-11 w-full rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] pl-10 pr-10 text-xs outline-none transition-all focus:border-[#19A974] focus:ring-2 focus:ring-[#19A974]/20 text-[#1E293B] dark:text-white placeholder:text-[#94A3B8]";
  const inputClassNoIcon = "h-11 w-full rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] px-4 text-xs outline-none transition-all focus:border-[#19A974] focus:ring-2 focus:ring-[#19A974]/20 text-[#1E293B] dark:text-white placeholder:text-[#94A3B8]";

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[#F8FAFC] dark:bg-[#0F172A] px-3 sm:px-4 py-8 sm:py-12 transition-colors relative overflow-hidden">
      {/* Subtle background glow */}
      <div className="absolute top-1/4 left-1/4 w-[400px] h-[400px] bg-[#19A974]/10 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] bg-[#38BDF8]/10 rounded-full blur-[140px] pointer-events-none" />

      <div className="w-full max-w-md relative z-10">
        
        {/* Brand Header */}
        <div className="flex flex-col items-center mb-6 sm:mb-8 animate-fade-in">
          <Link to="/" className="flex flex-col items-center group">
            <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-[#19A974] text-white shadow-md shadow-[#19A974]/30 mb-3 transition-transform group-hover:scale-105">
              <Heart className="h-6 w-6 fill-white" />
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#102A43] dark:text-white text-center">
              {isSignUp ? 'Create Your HelpUp Account' : 'Welcome Back to HelpUp'}
            </h2>
            <p className="mt-1.5 text-xs text-[#64748B] dark:text-[#9FB3C8] text-center">
              {isSignUp ? 'Join your neighborhood mutual aid network' : 'Sign in to access nearby community assistance'}
            </p>
          </Link>
        </div>

        <GlassCard className="p-4 sm:p-8" hoverEffect={false}>
          {error && (
            <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 p-3 text-xs font-semibold text-[#EF4444] animate-fade-in">
              <ShieldAlert className="h-4.5 w-4.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Form Tabs */}
          {!isSignUp && (
            <div className="flex bg-[#F1F5F9] dark:bg-[#0F172A] p-1 rounded-xl mb-5 border border-[#E2E8F0] dark:border-[#334155]">
              <button
                type="button"
                onClick={() => { setLoginMethod('email'); setError(''); }}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
                  loginMethod === 'email' 
                    ? 'bg-[#102A43] text-white shadow-xs' 
                    : 'text-[#64748B] hover:text-[#102A43] dark:hover:text-white'
                }`}
              >
                Email Address
              </button>
              <span className="flex-1 py-2 text-center text-[10px] font-semibold text-slate-400" aria-disabled="true">Phone OTP coming soon</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {loginMethod === 'email' || isSignUp ? (
              /* --- EMAIL METHOD --- */
              <>
                {isSignUp && (
                  <>
                    <div className="flex flex-col gap-1.5 animate-fade-in">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Full Name</label>
                      <div className="relative">
                        <User className="absolute left-3 top-2.5 h-4.5 w-4.5 text-slate-400" />
                        <input
                          type="text"
                          required
                          placeholder="Priyanshu Sharma"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          className={inputClass}
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5 animate-fade-in delay-100">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Username</label>
                      <div className="relative">
                        <User className="absolute left-3 top-2.5 h-4.5 w-4.5 text-slate-400" />
                        <input
                          type="text"
                          required
                          placeholder="priyanshu_sharma"
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          className={inputClass}
                        />
                      </div>
                    </div>
                  </>
                )}

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Email Address</label>
                    
                    {/* Real-time Email Database Match Badge */}
                    {checkingEmail && <span className="text-[9px] text-indigo-500 font-medium flex items-center gap-1"><RefreshCw className="h-3 w-3 animate-spin" /> Verifying...</span>}
                    {!checkingEmail && email && emailError && <span className="text-[9px] text-rose-500 font-bold flex items-center gap-1"><AlertCircle className="h-3 w-3" /> {emailError}</span>}
                    {!checkingEmail && email && !emailError && emailExists === true && <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-0.5"><Check className="h-3 w-3" /> Account found</span>}
                    {!checkingEmail && email && !emailError && emailExists === false && <span className="text-[9px] text-amber-600 dark:text-amber-450 font-bold flex items-center gap-0.5"><AlertCircle className="h-3 w-3" /> Unregistered Email</span>}
                  </div>
                  <div className="relative">
                    <Mail className="absolute left-3 top-2.5 h-4.5 w-4.5 text-slate-400" />
                    <input
                      type="email"
                      required
                      placeholder="priyanshu@helpup.com"
                      value={email}
                      onChange={(e) => handleEmailChange(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Password</label>
                    {password && (
                      <span className="text-[9px] font-bold text-slate-400 uppercase">
                        Strength: <span className="font-extrabold text-slate-700 dark:text-slate-350">{passwordStrength.text}</span>
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4.5 w-4.5 text-[#94A3B8]" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => handlePasswordChange(e.target.value)}
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-3 text-[#94A3B8] hover:text-[#102A43] dark:hover:text-white transition-colors"
                      aria-label="Toggle password visibility"
                    >
                      {showPassword ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                    </button>
                  </div>
                  {/* Gradient Password Strength Progress Bar */}
                  {password && (
                    <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-850 rounded-full mt-1 overflow-hidden">
                      <div 
                        className={`h-full ${passwordStrength.color} rounded-full transition-all duration-500 ease-out`} 
                        style={{ width: `${(passwordStrength.score / 4) * 100}%` }}
                      />
                    </div>
                  )}
                </div>

                {isSignUp && (
                  <div className="flex flex-col gap-1.5 animate-fade-in delay-200">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">College / Organization</label>
                    <input
                      type="text"
                      placeholder="Delhi Technological University"
                      value={college}
                      onChange={(e) => setCollege(e.target.value)}
                      className={inputClassNoIcon}
                    />
                  </div>
                )}
              </>
            ) : (
              /* --- PHONE OTP METHOD --- */
              <>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Phone Number</label>
                  <div className="relative flex gap-2">
                    <div className="relative flex-1">
                      <Phone className="absolute left-3 top-2.5 h-4.5 w-4.5 text-slate-400" />
                      <input
                        type="tel"
                        maxLength={10}
                        placeholder="9876543210"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                        className={inputClass}
                      />
                    </div>
                    <button
                      type="button"
                      disabled={phone.length < 10 || countdown > 0}
                      onClick={handleSendOtp}
                      className="h-10 px-4 rounded-xl text-[10px] font-extrabold uppercase bg-gradient-to-r from-indigo-50 to-indigo-50/80 text-indigo-650 hover:from-indigo-100 hover:to-indigo-50 disabled:opacity-50 dark:from-indigo-950/40 dark:to-indigo-950/20 dark:text-indigo-400 transition-all shrink-0 border border-indigo-100/30 dark:border-indigo-900/30"
                    >
                      {countdown > 0 ? `Resend (${countdown}s)` : otpSent ? 'Resend OTP' : 'Send OTP'}
                    </button>
                  </div>
                </div>

                {otpSent && (
                  <div className="flex flex-col gap-1.5 animate-fade-in">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Enter 4-Digit OTP Code</label>
                    <input
                      type="text"
                      maxLength={4}
                      placeholder="Type '1234' for demo"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                      className="h-10 w-full tracking-[1.5em] text-center rounded-xl bg-slate-50/80 border border-slate-200/60 px-4 text-xs font-bold outline-none transition-all duration-300 focus:border-indigo-500/50 focus:bg-white focus:shadow-[0_0_0_3px_rgba(79,70,229,0.08)] dark:bg-slate-900/80 dark:border-slate-800/60 dark:text-white dark:focus:bg-slate-950"
                    />
                  </div>
                )}
              </>
            )}

            <button
              type="submit"
              disabled={loading || (loginMethod === 'phone' && otp.length < 4)}
              className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#19A974] hover:bg-[#148A5E] text-xs font-bold text-white transition-all shadow-md shadow-[#19A974]/25 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50"
            >
              <LogIn className="h-4 w-4" />
              <span>{loading ? 'Authenticating...' : isSignUp ? 'Create Account' : 'Sign In'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {/* Social Sign In Divider */}
          <div className="relative my-6 flex items-center justify-center">
            <span className="absolute h-[1px] w-full bg-[#E2E8F0] dark:bg-[#334155]"></span>
            <span className="relative bg-white dark:bg-[#1E293B] px-3 text-[10px] font-bold text-[#64748B] uppercase tracking-wider">
              Or continue with
            </span>
          </div>

          <div className="flex flex-col items-center justify-center w-full">
            {/* Official GIS Google Sign-In Button */}
            <div id="googleSignInOfficialBtn" className="w-full flex justify-center min-h-[44px]"></div>
          </div>
        </GlassCard>

        {/* Navigation bottom link */}
        <p className="mt-6 text-center text-xs text-[#64748B] dark:text-[#9FB3C8]">
          {isSignUp ? 'Already have an account?' : "Don't have an account yet?"}{' '}
          <button
            onClick={() => {
              setIsSignUp(!isSignUp);
              setError('');
              setLoginMethod('email');
            }}
            className="font-bold text-[#19A974] hover:text-[#148A5E] transition-colors"
          >
            {isSignUp ? 'Sign In' : 'Sign Up for Free'}
          </button>
        </p>

        <div className="mt-4 pt-3 border-t border-slate-200/50 dark:border-slate-800/60 text-center text-[11px] text-slate-400">
          By signing in or registering, you agree to our{' '}
          <Link to="/terms" className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
            Terms & Conditions
          </Link>.
        </div>
      </div>

      {showGoogleModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 p-5 shadow-xl">
            <h3 className="font-bold text-slate-900 dark:text-white">Google sign-in could not open</h3>
            <p className="mt-2 text-sm text-slate-500">Use the official Google sign-in button on this page. Check that pop-ups are allowed and the app's domain is registered in Google Cloud Console.</p>
            <button type="button" onClick={() => setShowGoogleModal(false)} className="mt-4 w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white">Close</button>
          </div>
        </div>
      )}

    </div>
  );
};
