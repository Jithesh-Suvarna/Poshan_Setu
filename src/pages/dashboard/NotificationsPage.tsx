import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import type { NotificationItem } from '../../types';
import { EmptyState, LoadingRows } from '../../components/UiPrimitives';

export function NotificationsPage() {
  const { notify } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = () => {
    setLoading(true);
    apiFetch<{ notifications: NotificationItem[] }>('/api/notifications')
      .then((res) => setItems(res.notifications))
      .catch((err) => notify(err instanceof Error ? err.message : 'Failed to load notifications.', 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadNotifications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const markRead = async (id: number) => {
    await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
    loadNotifications();
  };

  const markAllRead = async () => {
    await apiFetch('/api/notifications/read-all', { method: 'PATCH' });
    notify('All notifications marked as read.', 'info');
    loadNotifications();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Notifications & Follow-Up Reminders</h1>
          <p className="text-sm text-[#64748B]">
            In-app reminders for monthly growth measurements, follow-up alerts, and shared meal plans.
          </p>
        </div>
        {items.some((n) => !n.is_read) && (
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[#0284C7] bg-white border border-[#E2E8F0] hover:border-[#38BDF8] rounded-lg"
          >
            <CheckCheck className="w-4 h-4" /> Mark All Read
          </button>
        )}
      </div>

      {loading ? (
        <LoadingRows rows={4} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No notifications yet"
          description="Measurement reminders, follow-up alerts, and meal updates will appear here automatically."
        />
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-xl divide-y divide-[#E2E8F0]">
          {items.map((n) => (
            <div
              key={n.id}
              className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                n.is_read ? 'bg-white' : 'bg-[#F0F9FF]/70'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-[#E0F2FE] text-[#0284C7] shrink-0 mt-0.5">
                  <Bell className="w-4 h-4" />
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                    <span className="capitalize font-medium text-[#0284C7]">{n.category.replace('_', ' ')}</span>
                    <span>·</span>
                    <span className="tabular-nums">{n.created_at}</span>
                    {!n.is_read && (
                      <>
                        <span>·</span>
                        <span className="font-semibold text-[#0F172A]">Unread</span>
                      </>
                    )}
                  </div>
                  <h2 className="text-sm font-semibold text-[#0F172A]">{n.title}</h2>
                  <p className="text-sm text-[#64748B]">{n.message}</p>
                  {n.child_id && (
                    <Link to={`/app/children/${n.child_id}`} className="inline-block text-xs font-medium text-[#0284C7] hover:underline">
                      Open {n.child_name} ({n.child_code})
                    </Link>
                  )}
                </div>
              </div>

              {!n.is_read && (
                <button
                  type="button"
                  onClick={() => markRead(n.id)}
                  className="px-3 py-1.5 text-xs font-medium text-[#0284C7] bg-white border border-[#E0F2FE] rounded-lg shrink-0 self-start sm:self-center"
                >
                  Mark as read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
