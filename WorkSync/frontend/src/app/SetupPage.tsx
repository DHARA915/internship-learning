import { LogOut } from 'lucide-react';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { BrandLogo } from '@/components/common/BrandLogo';
import { useCurrentUser } from '@/hooks/queries/auth/useCurrentUser';
import { useLogout } from '@/hooks/queries/auth/useLogout';
import { paths } from '@/routes/paths';

/** Temporary signed-in home, shown until the app layout and first module are built. */
export default function SetupPage() {
  const { data: user } = useCurrentUser();
  const logout = useLogout();
  const navigate = useNavigate();

  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="w-full max-w-sm rounded-2xl bg-card p-8 text-center shadow-card">
        <BrandLogo size="md" className="mx-auto mb-4" />
        <h1 className="text-lg font-semibold">Welcome, {user?.fullName}</h1>
        <p className="mt-1 text-xs text-muted-foreground">You are signed in as <strong>{user?.username}</strong> ({user?.role}).</p>
        <Button
          variant="outline"
          className="mt-6"
          disabled={logout.isPending}
          onClick={() => logout.mutate(undefined, { onSettled: () => navigate(paths.login(), { replace: true }) })}
        >
          <LogOut className="size-4" /> {logout.isPending ? 'Signing out…' : 'Sign out'}
        </Button>
      </div>
    </main>
  );
}
