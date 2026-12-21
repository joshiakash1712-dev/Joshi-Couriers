import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Trash2,
  Edit3,
  Phone,
  Download,
  RefreshCw,
  CheckCircle2,
  X,
  Loader2,
} from 'lucide-react';
import {
  BusinessCategory,
  NewBusinessCategoryInput,
  NewSavedReceiverInput,
  SavedReceiver,
  UserProfile,
  UserRole,
} from '../../types';
import { downloadCsv, formatShortDate, getTodayIso } from './adminUtils';

/* ======================== ACCOUNTS & STAFF ACCESS ======================== */

interface UsersViewProps {
  users: UserProfile[];
  currentUserId?: string;
  loading: boolean;
  updatingUid: string | null;
  onRefresh: () => void;
  onRoleChange: (user: UserProfile, nextRole: UserRole) => Promise<void>;
}

export const UsersView: React.FC<UsersViewProps> = ({
  users,
  currentUserId,
  loading,
  updatingUid,
  onRefresh,
  onRoleChange,
}) => {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (q) {
        const hay = [u.name, u.email, u.phone, u.businessName, u.city]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [users, search, roleFilter]);

  const exportUsers = () => {
    downloadCsv(
      `joshi-couriers-users-${getTodayIso()}.csv`,
      ['Name', 'Email', 'Phone', 'Business', 'City', 'Role', 'Account Type', 'Joined'],
      filtered.map((u) => [
        u.name,
        u.email || '',
        u.phone,
        u.businessName || '',
        u.city,
        u.role,
        u.accountType,
        u.createdAt,
      ])
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0B1324] dark:text-white">
            Accounts &amp; Staff Access
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5 tabular-nums">
            {users.length} registered accounts · manage customer, team, and administrator permissions
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0C1426] text-xs font-semibold text-[#0B1324] dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={exportUsers}
            className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0C1426] text-xs font-semibold text-[#0B1324] dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, phone, or business..."
            className="w-full min-h-[40px] pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0C1426] text-xs text-[#0B1324] dark:text-white"
          />
        </div>
        <div className="flex items-center gap-1 p-1 rounded-lg bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800 overflow-x-auto no-scrollbar max-w-full">
          {(['all', 'admin', 'team', 'customer'] as const).map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => setRoleFilter(role)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize cursor-pointer whitespace-nowrap min-h-[38px] sm:min-h-0 ${
                roleFilter === role
                  ? 'bg-[#0B3D91] text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#0B1324] dark:hover:text-white'
              }`}
            >
              {role}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-[#F6F8FB] dark:bg-[#081226] text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4 font-semibold">User</th>
                <th className="py-2.5 px-3 font-semibold">Contact</th>
                <th className="py-2.5 px-3 font-semibold">Business / City</th>
                <th className="py-2.5 px-3 font-semibold">Joined</th>
                <th className="py-2.5 px-4 font-semibold text-right">Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {loading && users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Loading user accounts...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    No accounts match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((u) => {
                  const isSelf = u.id === currentUserId;
                  return (
                    <tr key={u.id} className="hover:bg-[#F6F8FB] dark:hover:bg-[#081226]">
                      <td className="py-2.5 px-4">
                        <div className="font-semibold text-[#0B1324] dark:text-white">
                          {u.name} {isSelf && <span className="text-[11px] font-normal text-slate-500">(You)</span>}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {u.accountType}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="text-slate-700 dark:text-slate-300">{u.email || '-'}</div>
                        <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {u.phone || '-'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                        <div>{u.businessName || '-'}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">{u.city}</div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {formatShortDate(u.createdAt)}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <select
                          aria-label={`Role for ${u.name}`}
                          value={u.role}
                          disabled={updatingUid === u.id || isSelf}
                          onChange={(e) => onRoleChange(u, e.target.value as UserRole)}
                          className="min-h-[34px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] text-xs font-semibold text-[#0B1324] dark:text-white cursor-pointer disabled:opacity-50"
                        >
                          <option value="customer">Customer</option>
                          <option value="team">Team / Driver</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* ======================== SAVED CONTACTS VIEW ======================== */

interface ContactsViewProps {
  receivers: SavedReceiver[];
  loading: boolean;
  onCreate: (input: NewSavedReceiverInput) => Promise<void>;
  onUpdate: (id: string, updates: Partial<NewSavedReceiverInput>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export const ContactsView: React.FC<ContactsViewProps> = ({
  receivers,
  loading,
  onCreate,
  onUpdate,
  onDelete,
}) => {
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<SavedReceiver | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<NewSavedReceiverInput>({
    receiverName: '',
    receiverPhone: '',
    businessName: '',
    address: '',
    location: '',
    pincode: '',
    notes: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return receivers;
    return receivers.filter((r) =>
      [r.receiverName, r.receiverPhone, r.businessName, r.address, r.location, r.pincode]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [receivers, search]);

  const openEdit = (r: SavedReceiver) => {
    setEditing(r);
    setForm({
      receiverName: r.receiverName,
      receiverPhone: r.receiverPhone,
      businessName: r.businessName || '',
      address: r.address,
      location: r.location,
      pincode: r.pincode || '',
      notes: r.notes || '',
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (editing) {
        await onUpdate(editing.id, form);
      } else {
        await onCreate(form);
      }
      setShowForm(false);
      setEditing(null);
      setForm({
        receiverName: '',
        receiverPhone: '',
        businessName: '',
        address: '',
        location: '',
        pincode: '',
        notes: '',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0B1324] dark:text-white">
            Saved Receivers
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5 tabular-nums">
            {receivers.length} saved drop contact{receivers.length === 1 ? '' : 's'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setForm({
              receiverName: '',
              receiverPhone: '',
              businessName: '',
              address: '',
              location: '',
              pincode: '',
              notes: '',
            });
            setShowForm(true);
          }}
          className="min-h-[40px] px-4 py-2 rounded-lg bg-[#EF8E01] hover:bg-[#D88001] text-[#060B16] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Receiver</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-[#0B1324] dark:text-white">
              {editing ? 'Edit Receiver Contact' : 'New Receiver Contact'}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <input
              required
              placeholder="Receiver name"
              value={form.receiverName}
              onChange={(e) => setForm((p) => ({ ...p, receiverName: e.target.value }))}
              className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] text-[#0B1324] dark:text-white"
            />
            <input
              required
              placeholder="Phone number"
              value={form.receiverPhone}
              onChange={(e) => setForm((p) => ({ ...p, receiverPhone: e.target.value }))}
              className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] text-[#0B1324] dark:text-white font-mono"
            />
            <input
              placeholder="Shop / Business name"
              value={form.businessName}
              onChange={(e) => setForm((p) => ({ ...p, businessName: e.target.value }))}
              className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] text-[#0B1324] dark:text-white"
            />
            <input
              required
              placeholder="Town / Location"
              value={form.location}
              onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
              className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] text-[#0B1324] dark:text-white"
            />
            <input
              placeholder="PIN code"
              value={form.pincode}
              onChange={(e) => setForm((p) => ({ ...p, pincode: e.target.value }))}
              className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] text-[#0B1324] dark:text-white font-mono"
            />
            <input
              required
              placeholder="Full drop address"
              value={form.address}
              onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
              className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] text-[#0B1324] dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-[#0B3D91] hover:bg-[#082F70] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{editing ? 'Save Changes' : 'Save Contact'}</span>
            </button>
          </div>
        </form>
      )}

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search contacts by name, phone, shop, or town..."
          className="w-full min-h-[40px] pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0C1426] text-xs text-[#0B1324] dark:text-white"
        />
      </div>

      {loading && receivers.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-500">Loading contacts...</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
          No saved receivers yet. Add frequent shopkeepers or customers for faster dispatch.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((r) => (
            <div
              key={r.id}
              className="rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <p className="font-semibold text-sm text-[#0B1324] dark:text-white">
                  {r.receiverName}
                  {r.businessName ? ` · ${r.businessName}` : ''}
                </p>
                <p className="font-mono text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  {r.receiverPhone}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5">
                  {r.address}, {r.location}
                  {r.pincode ? ` (${r.pincode})` : ''}
                </p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                <a
                  href={`tel:${r.receiverPhone}`}
                  className="text-xs font-semibold text-[#0B3D91] dark:text-sky-300 inline-flex items-center gap-1 hover:underline min-h-[36px]"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Call</span>
                </a>
                {confirmDeleteId === r.id ? (
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="text-slate-500 hover:underline cursor-pointer min-h-[36px] inline-flex items-center px-1"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await onDelete(r.id);
                        setConfirmDeleteId(null);
                      }}
                      className="font-bold text-red-600 dark:text-red-400 hover:underline cursor-pointer min-h-[36px] inline-flex items-center px-1"
                    >
                      Delete
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => openEdit(r)}
                      className="text-slate-600 dark:text-slate-300 hover:text-[#0B3D91] dark:hover:text-[#FBBF24] inline-flex items-center gap-1 cursor-pointer min-h-[36px]"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(r.id)}
                      className="text-red-600 dark:text-red-400 hover:underline inline-flex items-center gap-1 cursor-pointer min-h-[36px]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* ======================== BUSINESS CATEGORIES VIEW ======================== */

interface CategoriesViewProps {
  categories: BusinessCategory[];
  loading: boolean;
  onCreate: (input: NewBusinessCategoryInput) => Promise<void>;
  onUpdate: (id: string, updates: Partial<NewBusinessCategoryInput>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export const CategoriesView: React.FC<CategoriesViewProps> = ({
  categories,
  loading,
  onCreate,
  onUpdate,
  onDelete,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<BusinessCategory | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      if (editing) {
        await onUpdate(editing.id, { name: name.trim(), description: description.trim() });
      } else {
        await onCreate({ name: name.trim(), description: description.trim(), isActive: true });
      }
      setShowForm(false);
      setEditing(null);
      setName('');
      setDescription('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0B1324] dark:text-white">
            Business Categories
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5 tabular-nums">
            {categories.length} configured sector{categories.length === 1 ? '' : 's'} for merchants
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setName('');
            setDescription('');
            setShowForm(true);
          }}
          className="min-h-[40px] px-4 py-2 rounded-lg bg-[#EF8E01] hover:bg-[#D88001] text-[#060B16] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Category</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800 p-4 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <input
              required
              placeholder="Category name (e.g. Medical & Pharmacy)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] text-[#0B1324] dark:text-white"
            />
            <input
              placeholder="Short description (optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F6F8FB] dark:bg-[#081226] text-[#0B1324] dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-[#0B3D91] hover:bg-[#082F70] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{editing ? 'Update' : 'Create Category'}</span>
            </button>
          </div>
        </form>
      )}

      <div className="rounded-xl bg-white dark:bg-[#0C1426] border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
        {loading && categories.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading categories...</div>
        ) : categories.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            No business categories configured yet.
          </div>
        ) : (
          categories.map((c) => (
            <div key={c.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-[#0B1324] dark:text-white">
                  <span>{c.name}</span>
                  <span
                    className={`text-[11px] font-medium ${
                      c.isActive
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-[#9A5200] dark:text-[#FBBF24]'
                    }`}
                  >
                    {c.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
                {c.description && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {c.description}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-3 text-xs shrink-0">
                <button
                  type="button"
                  onClick={() => onUpdate(c.id, { isActive: !c.isActive })}
                  className="inline-flex items-center gap-1 font-semibold text-[#0B3D91] dark:text-sky-300 hover:underline cursor-pointer min-h-[36px]"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{c.isActive ? 'Disable' : 'Enable'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(c);
                    setName(c.name);
                    setDescription(c.description || '');
                    setShowForm(true);
                  }}
                  className="text-slate-600 dark:text-slate-300 hover:text-[#0B3D91] dark:hover:text-[#FBBF24] cursor-pointer min-h-[36px] inline-flex items-center"
                >
                  Edit
                </button>
                {confirmDeleteId === c.id ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="text-slate-500 cursor-pointer min-h-[36px] inline-flex items-center"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await onDelete(c.id);
                        setConfirmDeleteId(null);
                      }}
                      className="font-bold text-red-600 dark:text-red-400 cursor-pointer min-h-[36px] inline-flex items-center"
                    >
                      Confirm
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(c.id)}
                    className="text-red-600 dark:text-red-400 hover:underline cursor-pointer min-h-[36px] inline-flex items-center"
                  >
                    Delete
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
