import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Download, Upload } from 'lucide-react';
import { apiDownload, apiFetch } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

const pwdSchema = z
  .object({
    current_password: z.string().min(6, 'Enter your current password.'),
    new_password: z.string().min(8, 'New password must be at least 8 characters.'),
    confirm_password: z.string(),
  })
  .refine((d) => d.new_password === d.confirm_password, {
    message: 'New passwords do not match.',
    path: ['confirm_password'],
  });

type PwdForm = z.infer<typeof pwdSchema>;

export function SettingsPage() {
  const { user, notify } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [settings, setSettings] = useState<Array<{ key: string; value: string; description: string }>>([]);
  const [restoring, setRestoring] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PwdForm>({
    resolver: zodResolver(pwdSchema),
  });

  useEffect(() => {
    if (isAdmin) {
      apiFetch<{ settings: Array<{ key: string; value: string; description: string }> }>('/api/admin/overview')
        .then((res) => setSettings(res.settings))
        .catch(() => null);
    }
  }, [isAdmin]);

  const onChangePassword = async (data: PwdForm) => {
    try {
      await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          current_password: data.current_password,
          new_password: data.new_password,
        }),
      });
      notify('Password updated successfully.', 'success');
      reset();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Password change failed.', 'error');
    }
  };

  const updateSetting = async (key: string, value: string) => {
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({ key, value }),
      });
      notify(`Updated setting "${key}".`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const handleRestoreDb = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoring(true);
    try {
      const fd = new FormData();
      fd.append('database', file);
      await apiFetch('/api/admin/restore', {
        method: 'POST',
        body: fd,
      });
      notify('SQLite database restored from backup.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Restore failed.', 'error');
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Account & System Settings</h1>
        <p className="text-sm text-[#64748B]">Manage your account security and local SQLite backup configuration.</p>
      </div>

      {/* Account Info */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-2 text-sm">
        <h2 className="text-base font-semibold text-[#0F172A] border-b border-[#E2E8F0] pb-2">Profile Summary</h2>
        <p><span className="text-[#64748B]">Name:</span> {user?.full_name}</p>
        <p><span className="text-[#64748B]">Email:</span> {user?.email}</p>
        <p className="capitalize"><span className="text-[#64748B]">Role:</span> {user?.role}</p>
      </div>

      {/* Change Password */}
      <form onSubmit={handleSubmit(onChangePassword)} className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-4">
        <h2 className="text-base font-semibold text-[#0F172A] border-b border-[#E2E8F0] pb-2">Change Password</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">Current Password</label>
            <input
              type="password"
              {...register('current_password')}
              className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
            />
            {errors.current_password && <p className="text-xs text-[#DC2626] mt-1">{errors.current_password.message}</p>}
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">New Password</label>
            <input
              type="password"
              {...register('new_password')}
              className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
            />
            {errors.new_password && <p className="text-xs text-[#DC2626] mt-1">{errors.new_password.message}</p>}
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Confirm New Password</label>
            <input
              type="password"
              {...register('confirm_password')}
              className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
            />
            {errors.confirm_password && <p className="text-xs text-[#DC2626] mt-1">{errors.confirm_password.message}</p>}
          </div>
        </div>
        <button
          type="submit"
          disabled={isSubmitting}
          className="px-5 py-2 text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg"
        >
          {isSubmitting ? 'Updating...' : 'Update Password'}
        </button>
      </form>

      {/* Admin Database Backup & System Settings */}
      {isAdmin && (
        <>
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#0F172A] border-b border-[#E2E8F0] pb-2">
              Local SQLite Database Backup & Restore
            </h2>
            <p className="text-sm text-[#64748B]">
              Download a full consistent snapshot of <code className="text-xs bg-[#F0F9FF] px-1.5 py-0.5 rounded">backend/data/anganwadi.db</code> or restore from a previously saved backup file.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => apiDownload('/api/admin/backup', `anganwadi-backup-${new Date().toISOString().slice(0, 10)}.db`)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg"
              >
                <Download className="w-4 h-4" /> Download SQLite Backup (.db)
              </button>

              <label className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#0F172A] bg-white border border-[#E2E8F0] hover:border-[#38BDF8] rounded-lg cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>{restoring ? 'Restoring...' : 'Restore from .db File'}</span>
                <input type="file" accept=".db,.sqlite,.sqlite3" onChange={handleRestoreDb} className="hidden" />
              </label>
            </div>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#0F172A] border-b border-[#E2E8F0] pb-2">
              System Configuration
            </h2>
            <div className="space-y-3">
              {settings.map((s) => (
                <div key={s.key} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-[#E2E8F0] rounded-lg p-3">
                  <div>
                    <p className="text-sm font-medium text-[#0F172A]">{s.key}</p>
                    <p className="text-xs text-[#64748B]">{s.description}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      value={s.value}
                      onChange={(e) =>
                        setSettings((prev) =>
                          prev.map((item) => (item.key === s.key ? { ...item, value: e.target.value } : item))
                        )
                      }
                      className="px-3 py-1.5 text-sm border border-[#E2E8F0] rounded-lg w-56"
                    />
                    <button
                      type="button"
                      onClick={() => updateSetting(s.key, s.value)}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0284C7] rounded-lg"
                    >
                      Save
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
