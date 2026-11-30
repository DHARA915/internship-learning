import { Armchair, Clock, Radio, ShieldCheck } from 'lucide-react';
import { LoginForm } from '@/features/auth/components/LoginForm';
import { Logo } from '@/components/layout/Logo';

const POINTS = [
  { icon: Radio, text: 'Live seat status for every event' },
  { icon: Clock, text: 'Seats held for 5 minutes while you pay' },
  { icon: ShieldCheck, text: 'No double bookings, ever' },
];

export default function LoginPage() {
  return (
    <div className="min-h-screen desktop:grid desktop:grid-cols-2">
      <section className="hidden flex-col justify-between bg-brand p-12 text-white desktop:flex">
        <Logo light />
        <div className="space-y-6">
          <Armchair className="size-12 opacity-80" aria-hidden />
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight">Book the best seat in the house.</h1>
          <ul className="space-y-3 text-white/90">
            {POINTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3"><Icon className="size-5" />{text}</li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-white/70">&copy; SeatBook</p>
      </section>

      <main className="flex min-h-screen items-center justify-center p-4 tablet:p-8 desktop:min-h-0">
        <div className="w-full max-w-md rounded-2xl bg-card p-6 shadow-sm tablet:p-8">
          <div className="mb-6 desktop:hidden"><Logo /></div>
          <h2 className="text-2xl font-extrabold tracking-tight">Welcome back</h2>
          <p className="mb-6 mt-1 text-muted-foreground">Sign in to continue.</p>
          <LoginForm />
        </div>
      </main>
    </div>
  );
}
