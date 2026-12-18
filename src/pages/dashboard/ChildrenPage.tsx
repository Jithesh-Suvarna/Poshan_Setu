import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Check, Copy, Edit2, KeyRound, Plus, Search, Trash2 } from 'lucide-react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import type { Centre, ChildProfile } from '../../types';
import { ConfirmDialog, EmptyState, LoadingRows, Modal } from '../../components/UiPrimitives';

const childSchema = z.object({
  full_name: z.string().min(2, 'Child name is required.'),
  date_of_birth: z.string().min(8, 'Date of birth is required.'),
  gender: z.enum(['male', 'female']),
  parent_name: z.string().min(2, 'Parent name is required.'),
  parent_phone: z.string().min(10, 'Valid phone number is required.'),
  village_address: z.string().min(3, 'Village / address is required.'),
  centre_id: z.string().min(1, 'Select an Anganwadi centre.'),
  registration_date: z.string().optional(),
  dietary_preference: z.enum(['vegetarian', 'eggetarian', 'non_vegetarian']),
  allergies: z.string().optional(),
  notes: z.string().optional(),
});

type ChildForm = z.infer<typeof childSchema>;

export function ChildrenPage() {
  const { user, notify, refreshUser } = useAuth();
  const navigate = useNavigate();
  const isStaff = user?.role === 'admin' || user?.role === 'worker';

  const [children, setChildren] = useState<ChildProfile[]>([]);
  const [centres, setCentres] = useState<Centre[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [centreFilter, setCentreFilter] = useState('');
  const [genderFilter, setGenderFilter] = useState('');
  const [followUpOnly, setFollowUpOnly] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [modalOpen, setModalOpen] = useState(false);
  const [editingChild, setEditingChild] = useState<ChildProfile | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ChildProfile | null>(null);

  const [recentlyCreated, setRecentlyCreated] = useState<{
    id: number;
    child_code: string;
    full_name: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  const [linkKey, setLinkKey] = useState('');
  const [linkPhone, setLinkPhone] = useState(user?.phone || '');
  const [linkRelation, setLinkRelation] = useState('Mother');
  const [linking, setLinking] = useState(false);
  const [linkError, setLinkError] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChildForm>({
    resolver: zodResolver(childSchema),
    defaultValues: {
      gender: 'male',
      dietary_preference: 'vegetarian',
      registration_date: new Date().toISOString().slice(0, 10),
    },
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (centreFilter) qs.set('centre_id', centreFilter);
      if (genderFilter) qs.set('gender', genderFilter);
      if (followUpOnly) qs.set('follow_up', 'true');

      const [childRes, centreRes] = await Promise.all([
        apiFetch<{ children: ChildProfile[] }>(`/api/children?${qs.toString()}`),
        apiFetch<{ centres: Centre[] }>('/api/centres'),
      ]);
      setChildren(childRes.children);
      setCentres(centreRes.centres);
      setPage(1);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load children.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, centreFilter, genderFilter, followUpOnly]);

  const openCreateModal = () => {
    setEditingChild(null);
    reset({
      full_name: '',
      date_of_birth: '',
      gender: 'male',
      parent_name: '',
      parent_phone: '',
      village_address: '',
      centre_id: centres[0] ? String(centres[0].id) : '',
      registration_date: new Date().toISOString().slice(0, 10),
      dietary_preference: 'vegetarian',
      allergies: '',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (ch: ChildProfile) => {
    setEditingChild(ch);
    reset({
      full_name: ch.full_name,
      date_of_birth: ch.date_of_birth,
      gender: ch.gender,
      parent_name: ch.parent_name,
      parent_phone: ch.parent_phone,
      village_address: ch.village_address,
      centre_id: String(ch.centre_id),
      registration_date: ch.registration_date,
      dietary_preference: ch.dietary_preference,
      allergies: ch.allergies.join(', '),
      notes: ch.notes,
    });
    setModalOpen(true);
  };

  const onSubmit = async (data: ChildForm) => {
    try {
      if (editingChild) {
        await apiFetch(`/api/children/${editingChild.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            ...data,
            centre_id: Number(data.centre_id),
          }),
        });
        notify('Child profile updated.', 'success');
      } else {
        const res = await apiFetch<{ child: ChildProfile }>('/api/children', {
          method: 'POST',
          body: JSON.stringify({
            ...data,
            centre_id: Number(data.centre_id),
          }),
        });
        setRecentlyCreated({
          id: res.child.id,
          child_code: res.child.child_code,
          full_name: res.child.full_name,
        });
        setCopiedKey(false);
        notify(`Child registered! Share Child Key ${res.child.child_code} with the parent.`, 'success');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed.', 'error');
    }
  };

  const handleLinkByKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setLinkError('');
    if (!linkKey.trim() || !linkPhone.trim()) {
      setLinkError('Enter both the worker-issued Child Key and registered parent mobile number.');
      return;
    }
    setLinking(true);
    try {
      const res = await apiFetch<{ child_id: number; child_code: string; child_name: string }>(
        '/api/parent/link-child',
        {
          method: 'POST',
          body: JSON.stringify({
            child_code: linkKey.trim(),
            parent_phone: linkPhone.trim(),
            relationship_type: linkRelation,
          }),
        }
      );
      notify(`Linked to ${res.child_name} (${res.child_code}). Opening detailed analysis.`, 'success');
      await refreshUser().catch(() => {});
      navigate(`/app/children/${res.child_id}`);
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : 'Unable to link child.');
    } finally {
      setLinking(false);
    }
  };

  const handleCopyKey = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedKey(true);
    notify(`Copied Child Key ${code}`, 'info');
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/api/children/${deleteTarget.id}`, { method: 'DELETE' });
      notify(`Child ${deleteTarget.child_code} archived.`, 'success');
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const totalPages = Math.max(1, Math.ceil(children.length / pageSize));
  const paged = children.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">
            {user?.role === 'parent' ? 'My Linked Children' : 'Child Registry & Profiles'}
          </h1>
          <p className="text-sm text-[#64748B]">
            {user?.role === 'parent'
              ? 'View your linked children’s profiles, allergies, and recent screenings.'
              : 'Register, search, filter, and manage Anganwadi children (6 months to 6 years).'}
          </p>
        </div>
        {isStaff && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Register Child</span>
          </button>
        )}
      </div>

      {/* Worker Newly Generated Child Key Banner */}
      {isStaff && recentlyCreated && (
        <div className="bg-[#F0F9FF] border border-[#38BDF8] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#0284C7]">Child Registered — Share Key with Parent</p>
            <p className="text-sm text-[#0F172A]">
              <span className="font-semibold">{recentlyCreated.full_name}</span> has been assigned Child Key{' '}
              <span className="font-mono font-bold text-[#0284C7] bg-white border border-[#E0F2FE] px-2 py-0.5 rounded">
                {recentlyCreated.child_code}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleCopyKey(recentlyCreated.child_code)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0284C7] bg-white border border-[#E2E8F0] hover:border-[#38BDF8] rounded-lg"
            >
              {copiedKey ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey ? 'Copied' : 'Copy Key'}</span>
            </button>
            <Link
              to={`/app/children/${recentlyCreated.id}`}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg"
            >
              Open Detailed Analysis
            </Link>
            <button
              type="button"
              onClick={() => setRecentlyCreated(null)}
              className="px-2.5 py-1.5 text-xs text-[#64748B] hover:text-[#0F172A]"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Parent Child Key Linking Form */}
      {user?.role === 'parent' && (
        <form
          onSubmit={handleLinkByKey}
          className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4"
        >
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-[#E0F2FE] text-[#0284C7] shrink-0">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">
                Enter Child Key to View Detailed Child Analysis
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Enter the unique Child Key issued by your Anganwadi worker (e.g. AWC-2026-001) and your registered parent mobile number.
              </p>
            </div>
          </div>

          {linkError && (
            <div className="bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5 text-xs text-[#DC2626]" role="alert">
              {linkError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Child Key</label>
              <input
                type="text"
                value={linkKey}
                onChange={(e) => setLinkKey(e.target.value)}
                placeholder="AWC-2026-001"
                className="w-full px-3 py-2 text-sm font-mono uppercase border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0284C7]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Registered Parent Mobile</label>
              <input
                type="text"
                value={linkPhone}
                onChange={(e) => setLinkPhone(e.target.value)}
                placeholder="10-digit mobile"
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0284C7]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Relationship</label>
              <select
                value={linkRelation}
                onChange={(e) => setLinkRelation(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0284C7]"
              >
                <option value="Mother">Mother</option>
                <option value="Father">Father</option>
                <option value="Guardian">Guardian</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={linking}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-60 rounded-lg whitespace-nowrap"
            >
              {linking ? 'Verifying Key...' : 'View Detailed Analysis'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter Bar */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Child ID, name, parent, or village..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0284C7]"
          />
        </div>

        {isStaff && (
          <>
            <select
              value={centreFilter}
              onChange={(e) => setCentreFilter(e.target.value)}
              aria-label="Filter by Anganwadi centre"
              className="px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0284C7]"
            >
              <option value="">All Centres</option>
              {centres.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={genderFilter}
              onChange={(e) => setGenderFilter(e.target.value)}
              aria-label="Filter by gender"
              className="px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0284C7]"
            >
              <option value="">All Genders</option>
              <option value="male">Boy</option>
              <option value="female">Girl</option>
            </select>

            <label className="inline-flex items-center gap-2 text-sm text-[#0F172A] px-2 cursor-pointer">
              <input
                type="checkbox"
                checked={followUpOnly}
                onChange={(e) => setFollowUpOnly(e.target.checked)}
                className="rounded border-[#E2E8F0] text-[#0284C7]"
              />
              <span>Follow-up flagged</span>
            </label>
          </>
        )}
      </div>

      {loading ? (
        <LoadingRows rows={5} />
      ) : children.length === 0 ? (
        <EmptyState
          title="No child records match your filter"
          description="Register a new child or clear your search and centre filters."
          action={
            isStaff ? (
              <button
                type="button"
                onClick={openCreateModal}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#0284C7] rounded-lg"
              >
                Register First Child
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F0F9FF] text-xs text-[#64748B] border-b border-[#E2E8F0]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Child Key</th>
                  <th className="px-4 py-3 font-semibold">Name & Age</th>
                  <th className="px-4 py-3 font-semibold">Parent & Contact</th>
                  <th className="px-4 py-3 font-semibold">Centre</th>
                  <th className="px-4 py-3 font-semibold">Latest Check</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {paged.map((ch) => (
                  <tr key={ch.id} className="hover:bg-[#F0F9FF]/50">
                    <td className="px-4 py-3 font-mono text-xs text-[#0284C7] font-semibold whitespace-nowrap">
                      <Link to={`/app/children/${ch.id}`} className="hover:underline">
                        {ch.child_code}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <Link to={`/app/children/${ch.id}`} className="font-semibold text-[#0F172A] hover:text-[#0284C7]">
                        {ch.full_name}
                      </Link>
                      <p className="text-xs text-[#64748B] tabular-nums">
                        {ch.gender === 'male' ? 'Boy' : 'Girl'} · {ch.age_months} mos · {ch.dietary_preference}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-[#0F172A]">{ch.parent_name}</p>
                      <p className="text-xs text-[#64748B] tabular-nums">{ch.parent_phone}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#64748B]">{ch.centre_name}</td>
                    <td className="px-4 py-3 text-xs tabular-nums">
                      {ch.latest_weight_kg ? (
                        <div>
                          <span className="font-medium text-[#0F172A]">
                            {ch.latest_weight_kg} kg / {ch.latest_height_cm} cm
                          </span>
                          <p className={ch.latest_requires_follow_up ? 'text-[#D97706]' : 'text-[#64748B]'}>
                            {ch.latest_measurement_date}
                          </p>
                        </div>
                      ) : (
                        <span className="text-[#64748B]">Not measured</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          to={`/app/children/${ch.id}`}
                          className="px-2.5 py-1 text-xs font-medium text-[#0284C7] bg-[#F0F9FF] border border-[#E0F2FE] rounded-md hover:bg-[#E0F2FE]"
                        >
                          Detailed Analysis
                        </Link>
                        <button
                          type="button"
                          onClick={() => openEditModal(ch)}
                          aria-label={`Edit ${ch.full_name}`}
                          className="p-1.5 text-[#64748B] hover:text-[#0284C7] rounded-md"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        {isStaff && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(ch)}
                            aria-label={`Archive ${ch.full_name}`}
                            className="p-1.5 text-[#64748B] hover:text-[#DC2626] rounded-md"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="px-4 py-3 border-t border-[#E2E8F0] flex items-center justify-between text-xs text-[#64748B]">
              <span className="tabular-nums">
                Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, children.length)} of {children.length}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="px-3 py-1 border border-[#E2E8F0] rounded-md disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page === totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-3 py-1 border border-[#E2E8F0] rounded-md disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Child Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingChild ? `Edit ${editingChild.full_name}` : 'Register New Child'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[#0F172A] mb-1">Child Full Name</label>
              <input
                {...register('full_name')}
                disabled={!isStaff}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg disabled:bg-slate-50"
              />
              {errors.full_name && <p className="text-xs text-[#DC2626] mt-1">{errors.full_name.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-[#0F172A] mb-1">Date of Birth</label>
              <input
                type="date"
                {...register('date_of_birth')}
                disabled={!isStaff}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg disabled:bg-slate-50"
              />
              {errors.date_of_birth && <p className="text-xs text-[#DC2626] mt-1">{errors.date_of_birth.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-[#0F172A] mb-1">Gender</label>
              <select
                {...register('gender')}
                disabled={!isStaff}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg disabled:bg-slate-50"
              >
                <option value="male">Male (Boy)</option>
                <option value="female">Female (Girl)</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#0F172A] mb-1">Anganwadi Centre</label>
              <select
                {...register('centre_id')}
                disabled={!isStaff}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg disabled:bg-slate-50"
              >
                {centres.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#0F172A] mb-1">Parent / Guardian Name</label>
              <input
                {...register('parent_name')}
                disabled={!isStaff}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg disabled:bg-slate-50"
              />
              {errors.parent_name && <p className="text-xs text-[#DC2626] mt-1">{errors.parent_name.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-[#0F172A] mb-1">Parent Phone</label>
              <input
                {...register('parent_phone')}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              />
              {errors.parent_phone && <p className="text-xs text-[#DC2626] mt-1">{errors.parent_phone.message}</p>}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0F172A] mb-1">Village & Address</label>
            <input
              {...register('village_address')}
              disabled={!isStaff}
              className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg disabled:bg-slate-50"
            />
            {errors.village_address && <p className="text-xs text-[#DC2626] mt-1">{errors.village_address.message}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[#0F172A] mb-1">Dietary Preference</label>
              <select {...register('dietary_preference')} className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg">
                <option value="vegetarian">Vegetarian</option>
                <option value="eggetarian">Eggetarian</option>
                <option value="non_vegetarian">Non-Vegetarian</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-[#0F172A] mb-1">Allergies (comma separated)</label>
              <input
                {...register('allergies')}
                placeholder="e.g. peanut, milk, egg"
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0F172A] mb-1">Notes</label>
            <textarea
              {...register('notes')}
              rows={2}
              className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium border border-[#E2E8F0] rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg"
            >
              {isSubmitting ? 'Saving...' : editingChild ? 'Save Changes' : 'Register Child'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Archive Child Record"
        message={`Are you sure you want to archive ${deleteTarget?.full_name} (${deleteTarget?.child_code})? Historical growth records will be preserved safely in SQLite.`}
        confirmLabel="Archive Child"
        danger
      />
    </div>
  );
}
