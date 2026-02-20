import React, { useEffect, useState } from 'react';
import { 
  Users, 
  Plus, 
  Search, 
  Settings, 
  LogOut, 
  Sheet, 
  RefreshCw, 
  Upload, 
  Download,
  MoreVertical,
  Phone,
  Mail,
  Building,
  Trash2,
  Edit2,
  MessageSquare,
  MessageCircle,
  MapPin
} from 'lucide-react';

// Types
interface Contact {
  id: number;
  name: string;
  email: string;
  phone: string;
  company: string;
  notes: string;
  address: string;
  street?: string;
  city?: string;
  state?: string;
  zip?: string;
  avatar?: string;
  google_resource_name?: string;
  created_at: string;
}

interface User {
  name: string;
  picture: string;
  email: string;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState<number | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState<{msg: string, type: 'success' | 'error'} | null>(null);

  // Initial Data Fetch
  useEffect(() => {
    fetchUser();
    fetchContacts();
  }, []);

  const fetchUser = async () => {
    try {
      const res = await fetch('/api/user');
      if (res.ok) {
        const data = await res.json();
        setUser(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchContacts = async () => {
    try {
      const res = await fetch('/api/contacts');
      const data = await res.json();
      setContacts(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  // Auth Actions
  const handleLogin = async () => {
    try {
      const res = await fetch('/api/auth/url');
      const { url } = await res.json();
      const width = 600;
      const height = 700;
      const left = window.screen.width / 2 - width / 2;
      const top = window.screen.height / 2 - height / 2;
      
      window.open(url, 'google_login', `width=${width},height=${height},top=${top},left=${left}`);
    } catch (e) {
      showToast('Lỗi kết nối server', 'error');
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    showToast('Đã đăng xuất', 'success');
  };

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        fetchUser();
        showToast('Đăng nhập thành công!', 'success');
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  // Contact Actions
  const handleDelete = (id: number) => {
    setDeleteConfirmation(id);
  };

  const confirmDelete = async () => {
    if (!deleteConfirmation) return;
    const id = deleteConfirmation;
    try {
      await fetch(`/api/contacts/${id}`, { method: 'DELETE' });
      setContacts(contacts.filter(c => c.id !== id));
      showToast('Đã xóa liên hệ', 'success');
    } catch (e) {
      showToast('Lỗi khi xóa liên hệ', 'error');
    } finally {
      setDeleteConfirmation(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    
    // If we are editing and no new file is selected, the avatar field might be empty.
    // The backend handles this by checking req.file.

    try {
      if (editingContact) {
        const res = await fetch(`/api/contacts/${editingContact.id}`, {
          method: 'PUT',
          // Do NOT set Content-Type header when sending FormData, browser sets it with boundary
          body: formData,
        });
        const updated = await res.json();
        setContacts(contacts.map(c => c.id === updated.id ? updated : c));
        showToast('Đã cập nhật liên hệ', 'success');
      } else {
        const res = await fetch('/api/contacts', {
          method: 'POST',
          body: formData,
        });
        const newContact = await res.json();
        setContacts([...contacts, newContact]);
        showToast('Đã thêm liên hệ mới', 'success');
      }
      setIsModalOpen(false);
      setEditingContact(null);
    } catch (e) {
      showToast('Có lỗi xảy ra', 'error');
    }
  };

  // Sync Actions
  const handleSyncGoogle = async () => {
    if (!user) return handleLogin();
    setSyncing(true);
    try {
      const res = await fetch('/api/sync/google-sync', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        showToast(`Đồng bộ xong: Nhập ${data.imported}, Xuất ${data.exported}`, 'success');
        fetchContacts();
      } else {
        throw new Error(data.error);
      }
    } catch (e) {
      showToast('Lỗi đồng bộ: ' + (e as Error).message, 'error');
    } finally {
      setSyncing(false);
    }
  };

  const handleBackupSheets = async () => {
    if (!user) return handleLogin();
    setSyncing(true);
    try {
      const res = await fetch('/api/sync/sheets', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        showToast('Đã sao lưu sang Google Sheets!', 'success');
        window.open(data.url, '_blank');
      } else {
        throw new Error(data.error);
      }
    } catch (e) {
      showToast('Lỗi sao lưu: ' + e, 'error');
    } finally {
      setSyncing(false);
    }
  };

  const handleImportGoogle = async () => {
    if (!user) return handleLogin();
    setSyncing(true);
    try {
      const res = await fetch('/api/sync/google-import', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        showToast(`Đã nhập ${data.count} liên hệ từ Google`, 'success');
        fetchContacts();
      }
    } catch (e) {
      showToast('Lỗi nhập dữ liệu', 'error');
    } finally {
      setSyncing(false);
    }
  };

  const handleExportGoogle = async () => {
    if (!user) return handleLogin();
    setSyncing(true);
    try {
      const res = await fetch('/api/sync/google-export', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        showToast(`Đã xuất ${data.count} liên hệ sang Google`, 'success');
        fetchContacts();
      }
    } catch (e) {
      showToast('Lỗi xuất dữ liệu', 'error');
    } finally {
      setSyncing(false);
    }
  };

  const handleExportCSV = async () => {
    try {
      const res = await fetch('/api/contacts/export/csv');
      if (!res.ok) throw new Error('Failed to export');
      
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `contacts_export_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      showToast('Đã xuất file CSV thành công', 'success');
    } catch (e) {
      showToast('Lỗi khi xuất CSV', 'error');
    }
  };

  const handleImportCSV = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    setSyncing(true);
    try {
      const res = await fetch('/api/contacts/import/csv', {
        method: 'POST',
        body: formData,
      });
      
      const data = await res.json();
      
      if (data.success) {
        showToast(`Đã nhập thành công ${data.count} liên hệ`, 'success');
        fetchContacts();
        if (data.errors && data.errors.length > 0) {
          console.warn('Import warnings:', data.errors);
          showToast(`Có ${data.errors.length} lỗi nhỏ (xem console)`, 'error');
        }
      } else {
        throw new Error(data.error || 'Import failed');
      }
    } catch (e) {
      showToast('Lỗi khi nhập CSV: ' + (e as Error).message, 'error');
    } finally {
      setSyncing(false);
      // Reset input value so same file can be selected again if needed
      e.target.value = '';
    }
  };

  const showToast = (msg: string, type: 'success' | 'error') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const filteredContacts = contacts.filter(c => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.phone?.includes(searchQuery)
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      {/* Toast */}
      {toast && (
        <div 
          className={`fixed top-4 right-4 px-4 py-2 rounded-lg shadow-lg z-50 text-white ${toast.type === 'success' ? 'bg-emerald-600' : 'bg-red-600'}`}
        >
          {toast.msg}
        </div>
      )}

      {/* Sidebar */}
      <aside className="fixed left-0 top-0 h-full w-64 bg-slate-900 text-slate-300 flex flex-col border-r border-slate-800">
        <div className="p-6 border-b border-slate-800">
          <div className="flex items-center gap-3 text-white">
            <div className="w-8 h-8 bg-indigo-500 rounded-lg flex items-center justify-center">
              <Users size={18} />
            </div>
            <span className="font-bold text-lg tracking-tight">Danh Bạ Pro</span>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          <div className="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Quản lý</div>
          <button className="w-full flex items-center gap-3 px-3 py-2 rounded-lg bg-indigo-500/10 text-indigo-400 font-medium">
            <Users size={18} />
            <span>Tất cả liên hệ</span>
            <span className="ml-auto bg-indigo-500 text-white text-xs py-0.5 px-2 rounded-full">{contacts.length}</span>
          </button>
          
          <div className="mt-8 px-3 py-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Đồng bộ & Sao lưu</div>
          <button 
            onClick={handleSyncGoogle}
            disabled={syncing}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg bg-blue-500/10 text-blue-600 hover:bg-blue-500/20 transition-colors disabled:opacity-50 font-medium mb-2"
          >
            <RefreshCw size={18} className={syncing ? "animate-spin" : ""} />
            <span>Đồng bộ Google (2 chiều)</span>
          </button>

          <button 
            onClick={handleBackupSheets}
            disabled={syncing}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-50"
          >
            <Sheet size={18} className="text-emerald-400" />
            <span>Backup Google Sheet</span>
          </button>
          
          <button 
            onClick={handleImportGoogle}
            disabled={syncing}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-50"
          >
            <Download size={18} className="text-blue-400" />
            <span>Nhập từ Google</span>
          </button>

          <button 
            onClick={handleExportGoogle}
            disabled={syncing}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-50"
          >
            <Upload size={18} className="text-blue-400" />
            <span>Xuất sang Google</span>
          </button>

          <div className="mt-8 px-3 py-2 text-xs font-semibold uppercase tracking-wider text-slate-500">CSV Import / Export</div>
          <button 
            onClick={() => document.getElementById('csv-upload')?.click()}
            disabled={syncing}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-50"
          >
            <Upload size={18} className="text-orange-400" />
            <span>Nhập từ CSV</span>
          </button>
          <input 
            type="file" 
            id="csv-upload" 
            accept=".csv" 
            className="hidden" 
            onChange={handleImportCSV}
          />

          <button 
            onClick={handleExportCSV}
            disabled={syncing}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-50"
          >
            <Download size={18} className="text-orange-400" />
            <span>Xuất ra CSV</span>
          </button>
        </nav>

        <div className="p-4 border-t border-slate-800">
          {user ? (
            <div className="flex items-center gap-3">
              <img src={user.picture} alt={user.name} className="w-8 h-8 rounded-full" referrerPolicy="no-referrer" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white truncate">{user.name}</p>
                <p className="text-xs text-slate-500 truncate">{user.email}</p>
              </div>
              <button onClick={handleLogout} className="text-slate-400 hover:text-white">
                <LogOut size={16} />
              </button>
            </div>
          ) : (
            <button 
              onClick={handleLogin}
              className="w-full flex items-center justify-center gap-2 bg-white text-slate-900 py-2 rounded-lg text-sm font-medium hover:bg-slate-100 transition-colors"
            >
              <img src="https://www.svgrepo.com/show/475656/google-color.svg" className="w-4 h-4" alt="G" />
              Kết nối Google
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="ml-64 p-8">
        <header className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Danh sách liên hệ</h1>
            <p className="text-slate-500 mt-1">Quản lý và đồng bộ danh bạ của bạn</p>
          </div>
          <button 
            onClick={() => {
              setEditingContact(null);
              setIsModalOpen(true);
            }}
            className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors shadow-sm font-medium"
          >
            <Plus size={18} />
            Thêm liên hệ
          </button>
        </header>

        {/* Search & Filter */}
        <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 mb-6 flex gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
            <input 
              type="text" 
              placeholder="Tìm kiếm theo tên, email, số điện thoại..." 
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Contact Grid */}
        {loading ? (
          <div className="flex justify-center py-12">
            <RefreshCw className="animate-spin text-slate-400" size={32} />
          </div>
        ) : (
          <>
            {filteredContacts.length === 0 ? (
              <div className="text-center py-20 bg-white rounded-2xl border border-slate-200 border-dashed">
                <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-300">
                  <Users size={32} />
                </div>
                <h3 className="text-lg font-medium text-slate-900">Không tìm thấy liên hệ</h3>
                <p className="text-slate-500 mt-1">Thử tìm kiếm với từ khóa khác hoặc thêm mới.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {filteredContacts.map(contact => (
                  <div 
                    key={contact.id} 
                    onClick={() => setSelectedContact(contact)}
                    className="bg-white rounded-2xl shadow-sm border border-slate-200 hover:shadow-md transition-all duration-200 flex flex-col overflow-hidden group cursor-pointer"
                  >
                    {/* Header / Identity */}
                    <div className="p-5 border-b border-slate-100 flex items-start justify-between bg-slate-50/50">
                      <div className="flex items-center gap-4">
                        {contact.avatar ? (
                          <img 
                            src={contact.avatar} 
                            alt={contact.name} 
                            className="w-12 h-12 rounded-xl object-cover shadow-sm border border-slate-200"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-xl shadow-inner">
                            {contact.name.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <h3 className="font-bold text-slate-900 text-lg leading-tight line-clamp-1" title={contact.name}>{contact.name}</h3>
                          <p className="text-xs text-slate-500 mt-1">ID: {contact.id}</p>
                        </div>
                      </div>
                      {/* Status Badge */}
                      {contact.google_resource_name ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-blue-50 text-blue-600 border border-blue-100 shrink-0">
                          <img src="https://www.svgrepo.com/show/475656/google-color.svg" className="w-3 h-3" alt="G" />
                          Đã đồng bộ
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-500 border border-slate-200 shrink-0">
                          Cục bộ
                        </span>
                      )}
                    </div>

                    {/* Body / Details */}
                    <div className="p-5 space-y-4 flex-1">
                      {/* Contact Info */}
                      <div className="space-y-3">
                        {contact.email ? (
                          <a href={`mailto:${contact.email}`} className="flex items-center gap-3 text-sm text-slate-600 hover:text-indigo-600 transition-colors group/link">
                            <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center text-slate-400 group-hover/link:bg-indigo-50 group-hover/link:text-indigo-600 transition-colors shrink-0">
                              <Mail size={16} />
                            </div>
                            <span className="truncate font-medium">{contact.email}</span>
                          </a>
                        ) : (
                          <div className="flex items-center gap-3 text-sm text-slate-400 opacity-50">
                            <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center shrink-0">
                              <Mail size={16} />
                            </div>
                            <span className="italic">Chưa có email</span>
                          </div>
                        )}

                        {contact.phone ? (
                          <a href={`tel:${contact.phone}`} className="flex items-center gap-3 text-sm text-slate-600 hover:text-indigo-600 transition-colors group/link">
                            <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center text-slate-400 group-hover/link:bg-indigo-50 group-hover/link:text-indigo-600 transition-colors shrink-0">
                              <Phone size={16} />
                            </div>
                            <span className="font-mono font-medium tracking-wide">{contact.phone}</span>
                          </a>
                        ) : (
                          <div className="flex items-center gap-3 text-sm text-slate-400 opacity-50">
                            <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center shrink-0">
                              <Phone size={16} />
                            </div>
                            <span className="italic">Chưa có số điện thoại</span>
                          </div>
                        )}

                        {contact.company ? (
                          <div className="flex items-center gap-3 text-sm text-slate-600">
                            <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center text-slate-400 shrink-0">
                              <Building size={16} />
                            </div>
                            <span className="font-medium line-clamp-1" title={contact.company}>{contact.company}</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-3 text-sm text-slate-400 opacity-50">
                            <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center shrink-0">
                              <Building size={16} />
                            </div>
                            <span className="italic">Chưa có công ty</span>
                          </div>
                        )}

                        {(contact.street || contact.city || contact.state || contact.address) && (
                          <a 
                            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                              [contact.street, contact.city, contact.state, contact.zip].filter(Boolean).join(', ') || contact.address
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="flex items-start gap-3 text-sm text-slate-600 hover:text-indigo-600 transition-colors group/addr"
                          >
                            <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center text-slate-400 group-hover/addr:bg-indigo-50 group-hover/addr:text-indigo-600 transition-colors shrink-0 mt-0.5">
                              <MapPin size={16} />
                            </div>
                            <span className="font-medium line-clamp-2" title="Mở bản đồ">
                              {[contact.street, contact.city, contact.state, contact.zip].filter(Boolean).join(', ') || contact.address}
                            </span>
                          </a>
                        )}

                        {contact.notes && (
                          <div className="mt-2 pt-3 border-t border-slate-100">
                            <p className="text-xs text-slate-500 line-clamp-3 italic">"{contact.notes}"</p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Footer / Actions */}
                    <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        {contact.phone && (
                          <>
                            <a 
                              href={`tel:${contact.phone}`} 
                              onClick={(e) => e.stopPropagation()}
                              className="w-9 h-9 flex items-center justify-center rounded-lg text-slate-500 hover:bg-emerald-100 hover:text-emerald-600 transition-colors" 
                              title="Gọi điện"
                            >
                              <Phone size={18} />
                            </a>
                            <a 
                              href={`sms:${contact.phone}`} 
                              onClick={(e) => e.stopPropagation()}
                              className="w-9 h-9 flex items-center justify-center rounded-lg text-slate-500 hover:bg-blue-100 hover:text-blue-600 transition-colors" 
                              title="Nhắn tin"
                            >
                              <MessageSquare size={18} />
                            </a>
                            <a 
                              href={`https://zalo.me/${contact.phone.replace(/\D/g, '')}`} 
                              target="_blank" 
                              rel="noopener noreferrer" 
                              onClick={(e) => e.stopPropagation()}
                              className="w-9 h-9 flex items-center justify-center rounded-lg text-slate-500 hover:bg-blue-50 hover:text-blue-600 transition-colors" 
                              title="Zalo"
                            >
                              <div className="w-5 h-5 font-bold text-[10px] flex items-center justify-center border-2 border-current rounded-full">Z</div>
                            </a>
                          </>
                        )}
                      </div>
                      
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingContact(contact);
                            setIsModalOpen(true);
                          }}
                          className="px-3 py-1.5 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors"
                        >
                          Sửa
                        </button>
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(contact.id);
                          }}
                          className="px-3 py-1.5 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
                        >
                          Xóa
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {/* View Contact Modal */}
      {selectedContact && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
            {/* Header with Avatar */}
            <div className="relative bg-slate-900 h-32 shrink-0">
              <button 
                onClick={() => setSelectedContact(null)}
                className="absolute top-4 right-4 text-white/70 hover:text-white bg-black/20 hover:bg-black/40 rounded-full p-1 transition-colors"
              >
                <Plus size={24} className="rotate-45" />
              </button>
              <div className="absolute -bottom-12 left-6">
                <div className="w-24 h-24 rounded-2xl border-4 border-white bg-white shadow-md overflow-hidden">
                  {selectedContact.avatar ? (
                    <img src={selectedContact.avatar} alt={selectedContact.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-3xl">
                      {selectedContact.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Content */}
            <div className="pt-14 px-6 pb-6 overflow-y-auto">
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900">{selectedContact.name}</h2>
                  {selectedContact.company && (
                    <p className="text-slate-500 font-medium flex items-center gap-2 mt-1">
                      <Building size={16} />
                      {selectedContact.company}
                    </p>
                  )}
                </div>
                {selectedContact.google_resource_name ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-blue-50 text-blue-600 border border-blue-100">
                    <img src="https://www.svgrepo.com/show/475656/google-color.svg" className="w-3.5 h-3.5" alt="G" />
                    Synced
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-slate-100 text-slate-500 border border-slate-200">
                    Local
                  </span>
                )}
              </div>

              <div className="space-y-6">
                {/* Contact Info */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Liên hệ</p>
                    <div className="space-y-3">
                      {selectedContact.email ? (
                        <a href={`mailto:${selectedContact.email}`} className="flex items-center gap-3 text-slate-700 hover:text-indigo-600 transition-colors">
                          <Mail size={18} className="text-slate-400" />
                          <span className="font-medium truncate">{selectedContact.email}</span>
                        </a>
                      ) : (
                        <div className="flex items-center gap-3 text-slate-400 opacity-50">
                          <Mail size={18} />
                          <span className="italic">Chưa có email</span>
                        </div>
                      )}
                      
                      {selectedContact.phone ? (
                        <div className="space-y-3">
                          <div className="flex items-center gap-3 text-slate-700">
                            <Phone size={18} className="text-slate-400" />
                            <span className="font-mono font-medium text-lg">{selectedContact.phone}</span>
                          </div>
                          <div className="flex gap-3 pl-8">
                            <a href={`tel:${selectedContact.phone}`} className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center hover:bg-emerald-200 transition-colors" title="Gọi điện">
                              <Phone size={18} />
                            </a>
                            <a href={`sms:${selectedContact.phone}`} className="w-10 h-10 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center hover:bg-blue-200 transition-colors" title="Gửi SMS">
                              <MessageSquare size={18} />
                            </a>
                            <a href={`https://zalo.me/${selectedContact.phone.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center hover:bg-blue-100 transition-colors" title="Chat Zalo">
                              <div className="w-5 h-5 font-bold text-[10px] flex items-center justify-center border-2 border-current rounded-full">Z</div>
                            </a>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-3 text-slate-400 opacity-50">
                          <Phone size={18} />
                          <span className="italic">Chưa có SĐT</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Địa chỉ</p>
                    {(selectedContact.street || selectedContact.city || selectedContact.state || selectedContact.zip || selectedContact.address) ? (
                      <a 
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                          [selectedContact.street, selectedContact.city, selectedContact.state, selectedContact.zip].filter(Boolean).join(', ') || selectedContact.address
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-start gap-3 text-slate-700 hover:text-indigo-600 transition-colors group"
                        title="Mở trong Google Maps"
                      >
                        <MapPin size={18} className="text-slate-400 group-hover:text-indigo-600 shrink-0 mt-0.5 transition-colors" />
                        <div className="text-sm font-medium leading-relaxed">
                          {selectedContact.street && <div className="block">{selectedContact.street}</div>}
                          <div className="text-slate-500 group-hover:text-indigo-500/80">
                            {[selectedContact.city, selectedContact.state, selectedContact.zip].filter(Boolean).join(', ')}
                          </div>
                          {!selectedContact.street && !selectedContact.city && !selectedContact.state && !selectedContact.zip && (
                            <div>{selectedContact.address}</div>
                          )}
                        </div>
                      </a>
                    ) : (
                      <div className="flex items-center gap-3 text-slate-400 opacity-50">
                        <MapPin size={18} />
                        <span className="italic">Chưa có địa chỉ</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Notes */}
                {selectedContact.notes && (
                  <div>
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Ghi chú</p>
                    <div className="bg-yellow-50/50 p-4 rounded-xl border border-yellow-100 text-slate-700 text-sm leading-relaxed whitespace-pre-wrap">
                      {selectedContact.notes}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Footer Actions */}
            <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-3 shrink-0">
              <button 
                onClick={() => {
                  setEditingContact(selectedContact);
                  setSelectedContact(null);
                  setIsModalOpen(true);
                }}
                className="px-4 py-2 text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg font-medium transition-colors"
              >
                Chỉnh sửa
              </button>
              <button 
                onClick={() => {
                  setDeleteConfirmation(selectedContact.id);
                  setSelectedContact(null);
                }}
                className="px-4 py-2 text-red-600 bg-red-50 hover:bg-red-100 rounded-lg font-medium transition-colors"
              >
                Xóa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmation !== null && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div 
            className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden p-6"
          >
            <div className="flex flex-col items-center text-center">
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mb-4 text-red-600">
                <Trash2 size={24} />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Xác nhận xóa</h3>
              <p className="text-slate-500 mb-6">
                Bạn có chắc chắn muốn xóa liên hệ này không? Hành động này không thể hoàn tác.
              </p>
              <div className="flex gap-3 w-full">
                <button 
                  onClick={() => setDeleteConfirmation(null)}
                  className="flex-1 px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium transition-colors"
                >
                  Hủy
                </button>
                <button 
                  onClick={confirmDelete}
                  className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 transition-colors shadow-sm"
                >
                  Xóa liên hệ
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div 
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 shrink-0">
              <h3 className="font-bold text-lg text-slate-900">
                {editingContact ? 'Chỉnh sửa liên hệ' : 'Thêm liên hệ mới'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <Plus size={24} className="rotate-45" />
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="flex flex-col overflow-hidden">
              <div className="p-6 space-y-4 overflow-y-auto">
                <div className="flex justify-center mb-6">
                  <div className="relative group">
                    <div className="w-24 h-24 rounded-full bg-slate-100 border-2 border-dashed border-slate-300 flex items-center justify-center overflow-hidden">
                      {editingContact?.avatar ? (
                        <img src={editingContact.avatar} alt="Preview" className="w-full h-full object-cover" />
                      ) : (
                        <Users size={32} className="text-slate-400" />
                      )}
                    </div>
                    <label className="absolute inset-0 flex items-center justify-center bg-black/50 text-white opacity-0 group-hover:opacity-100 transition-opacity rounded-full cursor-pointer">
                      <Upload size={20} />
                      <input type="file" name="avatar" accept="image/*" className="hidden" />
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-slate-700 mb-1">Họ và tên</label>
                    <input 
                      name="name" 
                      required 
                      defaultValue={editingContact?.name}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                      placeholder="Nguyễn Văn A"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
                    <input 
                      name="email" 
                      type="email"
                      defaultValue={editingContact?.email}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                      placeholder="email@example.com"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Số điện thoại</label>
                    <input 
                      name="phone" 
                      defaultValue={editingContact?.phone}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                      placeholder="0912345678"
                    />
                  </div>

                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-slate-700 mb-1">Công ty</label>
                    <input 
                      name="company" 
                      defaultValue={editingContact?.company}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                      placeholder="Tên công ty"
                    />
                  </div>

                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-slate-700 mb-1">Địa chỉ chi tiết</label>
                    <div className="grid grid-cols-2 gap-2">
                      <input 
                        name="street" 
                        defaultValue={editingContact?.street}
                        className="col-span-2 px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                        placeholder="Số nhà, tên đường"
                      />
                      <input 
                        name="city" 
                        defaultValue={editingContact?.city}
                        className="px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                        placeholder="Thành phố"
                      />
                      <input 
                        name="state" 
                        defaultValue={editingContact?.state}
                        className="px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                        placeholder="Tỉnh/Thành"
                      />
                      <input 
                        name="zip" 
                        defaultValue={editingContact?.zip}
                        className="col-span-2 px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                        placeholder="Mã bưu chính (Zip Code)"
                      />
                    </div>
                    {/* Hidden address field for backward compatibility if needed, or we just construct it on backend */}
                    <input type="hidden" name="address" value={editingContact?.address || ''} />
                  </div>

                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-slate-700 mb-1">Ghi chú</label>
                    <textarea 
                      name="notes" 
                      rows={3}
                      defaultValue={editingContact?.notes}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none resize-none"
                      placeholder="Ghi chú thêm..."
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 p-4 border-t border-slate-100 bg-slate-50 shrink-0">
                <button 
                  type="button" 
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium transition-colors"
                >
                  Hủy
                </button>
                <button 
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 transition-colors shadow-sm"
                >
                  {editingContact ? 'Lưu thay đổi' : 'Thêm mới'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
