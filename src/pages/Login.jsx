import { useState } from 'react';
import { ShieldCheck, Mail, Lock, AlertCircle, ArrowRight } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState('aditya.mehta@municipal.gov.in');
  const [password, setPassword] = useState('demo1234');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex">
      {/* Left panel — branding */}
      <div className="hidden lg:flex lg:w-1/2 bg-navy-900 text-white p-12 flex-col justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-500 flex items-center justify-center">
            <ShieldCheck className="w-6 h-6 text-white" />
          </div>
          <span className="text-lg font-semibold">Grievance Intelligence</span>
        </div>

        <div>
          <h1 className="text-3xl font-bold leading-tight">
            Root-Cause Intelligence &amp;
            <br />
            Repeat-Complaint Prevention
          </h1>
          <p className="text-navy-300 mt-4 text-sm leading-relaxed max-w-md">
            A GovTech analytics platform that helps municipal departments analyze
            citizen complaints, identify recurring problems, discover root causes,
            and take preventive action.
          </p>
          <div className="flex gap-6 mt-8">
            <div>
              <p className="text-2xl font-bold text-teal-400">120+</p>
              <p className="text-xs text-navy-400">Complaints Analyzed</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-teal-400">15+</p>
              <p className="text-xs text-navy-400">Clusters Detected</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-teal-400">5</p>
              <p className="text-xs text-navy-400">Wards Monitored</p>
            </div>
          </div>
        </div>

        <div className="text-xs text-navy-400">
          Demo Platform · Administrative Access
        </div>
      </div>

      {/* Right panel — form */}
      <div className="flex-1 flex items-center justify-center p-8 bg-gray-50">
        <div className="w-full max-w-sm">
          {/* Mobile branding */}
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <div className="w-10 h-10 rounded-xl bg-navy-800 flex items-center justify-center">
              <ShieldCheck className="w-6 h-6 text-teal-400" />
            </div>
            <span className="text-lg font-semibold text-navy-900">
              Grievance Intelligence
            </span>
          </div>

          <h2 className="text-xl font-bold text-navy-900">Sign in to your account</h2>
          <p className="text-sm text-gray-500 mt-1">
            Enter your credentials to access the dashboard.
          </p>

          <div className="mt-4 p-3 rounded-lg bg-teal-50 border border-teal-100 text-xs text-teal-800">
            <strong>Demo:</strong> Any email and password will work. Credentials are
            pre-filled for convenience.
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-100 text-sm text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-navy-700 mb-1.5">
                Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-3 py-2.5 text-sm bg-white border border-gray-200 rounded-lg outline-none focus:border-navy-400 focus:ring-2 focus:ring-navy-100"
                  placeholder="officer@municipal.gov.in"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-navy-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-3 py-2.5 text-sm bg-white border border-gray-200 rounded-lg outline-none focus:border-navy-400 focus:ring-2 focus:ring-navy-100"
                  placeholder="••••••••"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full btn-primary justify-center !py-2.5 disabled:opacity-60"
            >
              {loading ? (
                <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  Sign In <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
