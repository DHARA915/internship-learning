import { LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/AuthContext';

export function UserMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  if (!user) return null;
  const initials = user.name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  return (
    <div className="flex items-center gap-3">
      <span className="flex size-9 items-center justify-center rounded-full bg-tertiary text-sm font-semibold" aria-hidden>{initials}</span>
      <div className="hidden text-left leading-tight tablet:block">
        <p className="text-sm font-semibold">{user.name}</p>
        <p className="text-xs capitalize text-muted-foreground">{user.role}</p>
      </div>
      <Button variant="outline" size="icon" aria-label="Log out" onClick={async () => { await logout(); navigate('/login', { replace: true }); }}>
        <LogOut />
      </Button>
    </div>
  );
}
