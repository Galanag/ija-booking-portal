import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';

export default function AdminLayout({ children }) {
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const stored = localStorage.getItem('user');
    if (stored) setUser(JSON.parse(stored));
  }, []);

  const handleLogout = () => {
    localStorage.clear();
    router.push('/admin/login');
  };

  const isActive = (path) => router.pathname === path ? 'bg-blue-700' : 'hover:bg-blue-700';

  return (
    <div className="min-h-screen bg-gray-100 flex">
      <aside className="hidden lg:flex lg:flex-col w-64 bg-blue-900 text-white min-h-screen p-4">
        <div className="text-xl font-bold mb-6">IJA Admin</div>
        <nav className="flex-1 space-y-1">
          <Link href="/admin" className={`block py-2 px-3 rounded ${isActive('/admin')}`}>Dashboard</Link>
          <Link href="/admin/bookings" className={`block py-2 px-3 rounded ${isActive('/admin/bookings')}`}>Bookings</Link>
          <Link href="/admin/inventory" className={`block py-2 px-3 rounded ${isActive('/admin/inventory')}`}>Inventory</Link>
          <Link href="/admin/export" className={`block py-2 px-3 rounded ${isActive('/admin/export')}`}>Export</Link>
          <Link href="/admin/rooms" className={`block py-2 px-3 rounded ${isActive('/admin/rooms')}`}>Rooms</Link>
          <Link href="/admin/food" className={`block py-2 px-3 rounded ${isActive('/admin/food')}`}>Food</Link>
          <Link href="/admin/menu" className={`block py-2 px-3 rounded ${isActive('/admin/menu')}`}>Menu</Link>
          <Link href="/admin/feedback" className={`block py-2 px-3 rounded ${isActive('/admin/feedback')}`}>Feedback</Link>
          <Link href="/admin/branches" className={`block py-2 px-3 rounded ${isActive('/admin/branches')}`}>Destinations</Link>
          <Link href="/admin/users" className={`block py-2 px-3 rounded ${isActive('/admin/users')}`}>Users</Link>
          <Link href="/admin/activities" className={`block py-2 px-3 rounded ${isActive('/admin/activities')}`}>Activities</Link>
          <Link href="/admin/packages" className={`block py-2 px-3 rounded ${isActive('/admin/packages')}`}>Packages</Link>
          <Link href="/admin/package-orders" className={`block py-2 px-3 rounded ${isActive('/admin/package-orders')}`}>Package Orders</Link>
          <Link href="/admin/entrance-orders" className={`block py-2 px-3 rounded ${isActive('/admin/entrance-orders')}`}>Entrance Orders</Link>
          <Link href="/admin/chatbot" className={`block py-2 px-3 rounded ${isActive('/admin/chatbot')}`}>Chatbot</Link>
        </nav>
        <div className="mt-auto">
          {user && <p className="text-sm mb-2">{user.name} ({user.role})</p>}
          <button onClick={handleLogout} className="w-full text-left py-2 px-3 rounded hover:bg-red-600 transition">
            Logout
          </button>
        </div>
      </aside>

      <div className="lg:hidden">
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="fixed top-4 left-4 z-50 p-2 bg-blue-900 text-white rounded-md"
        >
          {sidebarOpen ? '✕' : '☰'}
        </button>
        {sidebarOpen && (
          <div className="fixed inset-0 z-40 flex">
            <div className="fixed inset-0 bg-black bg-opacity-50" onClick={() => setSidebarOpen(false)}></div>
            <div className="relative w-64 bg-blue-900 text-white p-4 z-50">
              <div className="text-xl font-bold mb-6">IJA Admin</div>
              <nav className="space-y-1">
                <Link href="/admin" className={`block py-2 px-3 rounded ${isActive('/admin')}`} onClick={() => setSidebarOpen(false)}>Dashboard</Link>
                <Link href="/admin/bookings" className={`block py-2 px-3 rounded ${isActive('/admin/bookings')}`} onClick={() => setSidebarOpen(false)}>Bookings</Link>
                <Link href="/admin/inventory" className={`block py-2 px-3 rounded ${isActive('/admin/inventory')}`} onClick={() => setSidebarOpen(false)}>Inventory</Link>
                <Link href="/admin/export" className={`block py-2 px-3 rounded ${isActive('/admin/export')}`} onClick={() => setSidebarOpen(false)}>Export</Link>
                <Link href="/admin/rooms" className={`block py-2 px-3 rounded ${isActive('/admin/rooms')}`} onClick={() => setSidebarOpen(false)}>Rooms</Link>
                <Link href="/admin/food" className={`block py-2 px-3 rounded ${isActive('/admin/food')}`} onClick={() => setSidebarOpen(false)}>Food</Link>
                <Link href="/admin/menu" className={`block py-2 px-3 rounded ${isActive('/admin/menu')}`} onClick={() => setSidebarOpen(false)}>Menu</Link>
                <Link href="/admin/feedback" className={`block py-2 px-3 rounded ${isActive('/admin/feedback')}`} onClick={() => setSidebarOpen(false)}>Feedback</Link>
                <Link href="/admin/branches" className={`block py-2 px-3 rounded ${isActive('/admin/branches')}`} onClick={() => setSidebarOpen(false)}>Destinations</Link>
                <Link href="/admin/users" className={`block py-2 px-3 rounded ${isActive('/admin/users')}`} onClick={() => setSidebarOpen(false)}>Users</Link>
                <Link href="/admin/activities" className={`block py-2 px-3 rounded ${isActive('/admin/activities')}`}>Activities</Link>
                <Link href="/admin/packages" className={`block py-2 px-3 rounded ${isActive('/admin/packages')}`}>Packages</Link>
                <Link href="/admin/package-orders" className={`block py-2 px-3 rounded ${isActive('/admin/package-orders')}`}>Package Orders</Link>
                <Link href="/admin/entrance-orders" className={`block py-2 px-3 rounded ${isActive('/admin/entrance-orders')}`}>Entrance Orders</Link>
                <Link href="/admin/chatbot" className={`block py-2 px-3 rounded ${isActive('/admin/chatbot')}`}>Chatbot</Link>
              </nav>
              <div className="mt-4">
                <button onClick={handleLogout} className="w-full text-left py-2 px-3 rounded hover:bg-red-600">Logout</button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="flex-1 p-6 lg:ml-0">
        {children}
      </div>
    </div>
  );
}