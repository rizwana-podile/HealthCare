import { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Breadcrumbs, EmptyState, LoadingSpinner } from '../../components/ui/States';
import { useToast } from '../../context/ToastContext';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { api } from '../../services/api';

export function NotificationsPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const res = await api.get('/notifications');
      setItems(res.data.data?.notifications || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const markRead = async (id: string) => {
    await api.patch(`/notifications/${id}/read`);
    loadNotifications();
  };

  const markAllRead = async () => {
    await api.patch('/notifications/read-all');
    showToast('All notifications marked read', 'success');
    loadNotifications();
  };

  return (
    <DashboardLayout>
      <Breadcrumbs items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Notifications' }]} />
      <Card
        title="Notifications Center"
        subtitle="In-app & configurable email alerts"
        actions={
          <Button size="sm" variant="secondary" onClick={markAllRead}>
            <CheckCheck className="h-4 w-4" /> Mark All Read
          </Button>
        }
      >
        {loading ? (
          <LoadingSpinner />
        ) : items.length === 0 ? (
          <EmptyState title="No notifications" description="You are all caught up." />
        ) : (
          <div className="space-y-3">
            {items.map((n) => (
              <div
                key={n._id}
                className={`flex flex-wrap items-start justify-between gap-3 rounded-xl border p-4 ${
                  n.isRead ? 'border-slate-100 bg-white' : 'border-brand-200 bg-pastel-blue/60'
                }`}
              >
                <div className="flex items-start gap-3">
                  <Bell className={`mt-0.5 h-4 w-4 ${n.isRead ? 'text-slate-400' : 'text-brand-600'}`} />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                    <p className="text-sm text-slate-600">{n.message}</p>
                    <p className="mt-1 text-xs text-slate-400">
                      {new Date(n.createdAt).toLocaleString()} • Channel: {n.channel} ({n.deliveryStatus})
                    </p>
                  </div>
                </div>
                {!n.isRead && (
                  <Button size="sm" variant="outline" onClick={() => markRead(n._id)}>
                    Mark Read
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </DashboardLayout>
  );
}
