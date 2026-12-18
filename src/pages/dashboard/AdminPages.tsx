import { useEffect, useState } from 'react';
import { Link2, Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import type { Centre, ChildProfile, User } from '../../types';
import { LoadingRows, Modal } from '../../components/UiPrimitives';

interface AdminOverviewData {
  users: User[];
  parent_child_links: Array<{
    id: number;
    parent_user_id: number;
    child_id: number;
    relationship_type: string;
    parent_name: string;
    child_name: string;
    child_code: string;
  }>;
  datasets: Array<{
    id: number;
    dataset_name: string;
    source_name: string;
    dataset_version: string;
    file_name: string;
    record_count: number;
    verification_status: string;
    imported_by_name: string;
    imported_at: string;
  }>;
  feedback: Array<{
    id: number;
    name: string;
    email: string;
    role_or_affiliation: string;
    subject: string;
    message: string;
    created_at: string;
  }>;
  audit_logs: Array<{
    id: number;
    actor_name: string | null;
    user_role: string;
    action: string;
    entity_type: string;
    details: string;
    created_at: string;
  }>;
}

export function AdminCentresPage() {
  const { notify } = useAuth();
  const [centres, setCentres] = useState<Centre[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    code: '',
    name: '',
    district: '',
    state: '',
    village_ward: '',
    address: '',
    capacity: '40',
    contact_phone: '',
    worker_in_charge: '',
  });

  const loadCentres = () => {
    setLoading(true);
    apiFetch<{ centres: Centre[] }>('/api/centres')
      .then((res) => setCentres(res.centres))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCentres();
  }, []);

  const createCentre = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/centres', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      notify('Anganwadi centre added.', 'success');
      setModalOpen(false);
      loadCentres();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create centre.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Anganwadi Centres</h1>
          <p className="text-sm text-[#64748B]">Manage community nutrition centres, wards, capacity, and workers-in-charge.</p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#0284C7] rounded-lg"
        >
          <Plus className="w-4 h-4" /> Add Centre
        </button>
      </div>

      {loading ? (
        <LoadingRows rows={4} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {centres.map((c) => (
            <div key={c.id} className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-2 text-sm">
              <p className="text-xs font-mono text-[#0284C7] font-semibold">{c.code}</p>
              <h2 className="text-base font-bold text-[#0F172A]">{c.name}</h2>
              <p className="text-xs text-[#64748B]">{c.village_ward} · {c.district}, {c.state}</p>
              <p className="text-xs text-[#64748B]">{c.address}</p>
              <div className="pt-2 border-t border-[#E2E8F0] flex justify-between text-xs tabular-nums">
                <span>Worker: {c.worker_in_charge || 'Unassigned'}</span>
                <span className="font-semibold text-[#0284C7]">
                  {c.enrolled_children ?? 0} / {c.capacity} enrolled
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Anganwadi Centre">
        <form onSubmit={createCentre} className="space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <input required placeholder="Centre Code (e.g. AWC-KA-099)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="px-3 py-2 border border-[#E2E8F0] rounded-lg" />
            <input required placeholder="Centre Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 border border-[#E2E8F0] rounded-lg" />
            <input required placeholder="District" value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} className="px-3 py-2 border border-[#E2E8F0] rounded-lg" />
            <input required placeholder="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="px-3 py-2 border border-[#E2E8F0] rounded-lg" />
            <input required placeholder="Village / Ward" value={form.village_ward} onChange={(e) => setForm({ ...form, village_ward: e.target.value })} className="px-3 py-2 border border-[#E2E8F0] rounded-lg" />
            <input type="number" placeholder="Capacity" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} className="px-3 py-2 border border-[#E2E8F0] rounded-lg" />
            <input placeholder="Worker in Charge" value={form.worker_in_charge} onChange={(e) => setForm({ ...form, worker_in_charge: e.target.value })} className="px-3 py-2 border border-[#E2E8F0] rounded-lg" />
            <input placeholder="Contact Phone" value={form.contact_phone} onChange={(e) => setForm({ ...form, contact_phone: e.target.value })} className="px-3 py-2 border border-[#E2E8F0] rounded-lg" />
          </div>
          <input required placeholder="Full Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg" />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 border border-[#E2E8F0] rounded-lg">Cancel</button>
            <button type="submit" className="px-4 py-2 font-semibold text-white bg-[#0284C7] rounded-lg">Save Centre</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function AdminUsersPage({ mode }: { mode: 'workers' | 'parents' | 'roles' }) {
  const { notify } = useAuth();
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [centres, setCentres] = useState<Centre[]>([]);
  const [children, setChildren] = useState<ChildProfile[]>([]);
  const [loading, setLoading] = useState(true);

  const [createModal, setCreateModal] = useState(false);
  const [newUser, setNewUser] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    role: mode === 'parents' ? 'parent' : 'worker',
    centre_id: '',
  });

  const [linkForm, setLinkForm] = useState({ parent_user_id: '', child_id: '', relationship_type: 'Mother' });

  const loadAll = () => {
    setLoading(true);
    Promise.all([
      apiFetch<AdminOverviewData>('/api/admin/overview'),
      apiFetch<{ centres: Centre[] }>('/api/centres'),
      apiFetch<{ children: ChildProfile[] }>('/api/children'),
    ])
      .then(([ov, ce, ch]) => {
        setData(ov);
        setCentres(ce.centres);
        setChildren(ch.children);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadAll();
  }, [mode]);

  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify(newUser),
      });
      notify('User account created.', 'success');
      setCreateModal(false);
      loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Creation failed.', 'error');
    }
  };

  const toggleActive = async (u: User) => {
    try {
      await apiFetch(`/api/admin/users/${u.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: !u.is_active }),
      });
      notify(`Account ${u.is_active ? 'deactivated' : 'activated'}.`, 'info');
      loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const linkParentChild = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/parent-links', {
        method: 'POST',
        body: JSON.stringify(linkForm),
      });
      notify('Parent linked to child.', 'success');
      loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Link failed.', 'error');
    }
  };

  const removeLink = async (id: number) => {
    await apiFetch(`/api/admin/parent-links/${id}`, { method: 'DELETE' });
    notify('Link removed.', 'info');
    loadAll();
  };

  if (loading || !data) return <LoadingRows rows={5} />;

  const filteredUsers =
    mode === 'workers'
      ? data.users.filter((u) => u.role === 'worker')
      : mode === 'parents'
      ? data.users.filter((u) => u.role === 'parent')
      : data.users;

  const parentsOnly = data.users.filter((u) => u.role === 'parent');

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">
            {mode === 'workers' ? 'Anganwadi Workers' : mode === 'parents' ? 'Parents & Child Linking' : 'User Roles & Audit Logs'}
          </h1>
          <p className="text-sm text-[#64748B]">Manage user accounts, role permissions, and parent-child access boundaries.</p>
        </div>
        <button
          type="button"
          onClick={() => setCreateModal(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#0284C7] rounded-lg"
        >
          <Plus className="w-4 h-4" /> Add Account
        </button>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F0F9FF] text-xs text-[#64748B] border-b border-[#E2E8F0]">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Centre</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filteredUsers.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-medium">{u.full_name}</td>
                  <td className="px-4 py-3 text-[#64748B]">{u.email}</td>
                  <td className="px-4 py-3 capitalize">{u.role}</td>
                  <td className="px-4 py-3 text-xs text-[#64748B]">{u.centre_name || 'All / Unassigned'}</td>
                  <td className="px-4 py-3 text-xs">{u.is_active ? 'Active' : 'Inactive'}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleActive(u)}
                      className="text-xs font-medium text-[#0284C7] hover:underline"
                    >
                      {u.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {mode === 'parents' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={linkParentChild} className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3 text-sm">
            <h2 className="font-semibold text-[#0F172A] flex items-center gap-2">
              <Link2 className="w-4 h-4 text-[#0284C7]" /> Link Parent to Child
            </h2>
            <select
              required
              value={linkForm.parent_user_id}
              onChange={(e) => setLinkForm({ ...linkForm, parent_user_id: e.target.value })}
              className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg"
            >
              <option value="">Select Parent Account</option>
              {parentsOnly.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name} ({p.email})
                </option>
              ))}
            </select>
            <select
              required
              value={linkForm.child_id}
              onChange={(e) => setLinkForm({ ...linkForm, child_id: e.target.value })}
              className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg"
            >
              <option value="">Select Child</option>
              {children.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.child_code} · {c.full_name}
                </option>
              ))}
            </select>
            <input
              value={linkForm.relationship_type}
              onChange={(e) => setLinkForm({ ...linkForm, relationship_type: e.target.value })}
              placeholder="Relationship (Mother / Father / Guardian)"
              className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg"
            />
            <button type="submit" className="w-full py-2 font-semibold text-white bg-[#0284C7] rounded-lg">
              Create Parent-Child Link
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#0F172A]">Active Parent-Child Access Links</h2>
            <div className="divide-y divide-[#E2E8F0] text-sm">
              {data.parent_child_links.map((lk) => (
                <div key={lk.id} className="py-2.5 flex items-center justify-between">
                  <span>
                    <strong>{lk.parent_name}</strong> → {lk.child_name} ({lk.child_code}) · {lk.relationship_type}
                  </span>
                  <button type="button" onClick={() => removeLink(lk.id)} className="text-[#64748B] hover:text-[#DC2626]">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {mode === 'roles' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#0F172A]">Recent Audit Trail</h2>
            <div className="divide-y divide-[#E2E8F0] max-h-72 overflow-y-auto text-xs">
              {data.audit_logs.map((al) => (
                <div key={al.id} className="py-2">
                  <p className="font-medium text-[#0F172A]">
                    {al.action} ({al.entity_type}) · {al.details}
                  </p>
                  <p className="text-[#64748B] tabular-nums">
                    {al.actor_name || 'Public'} ({al.user_role}) · {al.created_at}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#0F172A]">Contact & Feedback Inbox</h2>
            {data.feedback.length === 0 ? (
              <p className="text-xs text-[#64748B]">No contact submissions yet.</p>
            ) : (
              <div className="divide-y divide-[#E2E8F0] max-h-72 overflow-y-auto text-xs">
                {data.feedback.map((fb) => (
                  <div key={fb.id} className="py-2.5 space-y-1">
                    <p className="font-semibold text-[#0F172A]">{fb.subject}</p>
                    <p className="text-[#64748B]">{fb.message}</p>
                    <p className="text-[#64748B] tabular-nums">
                      {fb.name} ({fb.email}) · {fb.created_at}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <Modal open={createModal} onClose={() => setCreateModal(false)} title="Create User Account">
        <form onSubmit={createUser} className="space-y-3 text-sm">
          <input required placeholder="Full Name" value={newUser.full_name} onChange={(e) => setNewUser({ ...newUser, full_name: e.target.value })} className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg" />
          <input required type="email" placeholder="Email" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg" />
          <input placeholder="Phone" value={newUser.phone} onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })} className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg" />
          <input required type="password" placeholder="Password (min 8 chars)" value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} className="w-full px-3 py-2 border border-[#E2E8F0] rounded-lg" />
          <div className="grid grid-cols-2 gap-3">
            <select value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value })} className="px-3 py-2 border border-[#E2E8F0] rounded-lg">
              <option value="worker">Anganwadi Worker</option>
              <option value="parent">Parent / Guardian</option>
              <option value="admin">Administrator</option>
            </select>
            <select value={newUser.centre_id} onChange={(e) => setNewUser({ ...newUser, centre_id: e.target.value })} className="px-3 py-2 border border-[#E2E8F0] rounded-lg">
              <option value="">No specific centre</option>
              {centres.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateModal(false)} className="px-4 py-2 border border-[#E2E8F0] rounded-lg">Cancel</button>
            <button type="submit" className="px-4 py-2 font-semibold text-white bg-[#0284C7] rounded-lg">Create User</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function AdminDatasetsPage() {
  const [datasets, setDatasets] = useState<AdminOverviewData['datasets']>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<AdminOverviewData>('/api/admin/overview')
      .then((res) => setDatasets(res.datasets))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingRows rows={4} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Dataset Provenance & Import History</h1>
        <p className="text-sm text-[#64748B]">
          Audit log of all local Indian food composition datasets imported into SQLite. Use the Food Database page to upload new CSV/Excel sheets.
        </p>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F0F9FF] text-xs text-[#64748B] border-b border-[#E2E8F0]">
              <tr>
                <th className="px-4 py-3">Dataset Name</th>
                <th className="px-4 py-3">Source Citation</th>
                <th className="px-4 py-3">Version</th>
                <th className="px-4 py-3 text-right">Records</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Imported At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {datasets.map((ds) => (
                <tr key={ds.id}>
                  <td className="px-4 py-3 font-medium">{ds.dataset_name}</td>
                  <td className="px-4 py-3 text-xs text-[#64748B]">{ds.source_name}</td>
                  <td className="px-4 py-3 text-xs tabular-nums">{ds.dataset_version}</td>
                  <td className="px-4 py-3 text-right tabular-nums font-medium">{ds.record_count}</td>
                  <td className="px-4 py-3 text-xs">{ds.verification_status.replace('_', ' ')}</td>
                  <td className="px-4 py-3 text-xs text-[#64748B] tabular-nums">{ds.imported_at}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
