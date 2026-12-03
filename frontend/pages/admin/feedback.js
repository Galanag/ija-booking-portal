import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/router';
import api from '../../lib/api';
import AdminLayout from '../../components/AdminLayout';
import { FiSearch, FiDownload, FiCheckCircle, FiXCircle, FiFilter, FiCalendar, FiMapPin, FiX, FiEye, FiStar, FiArrowUp, FiArrowDown, FiChevronLeft, FiChevronRight, FiUsers, FiThumbsUp, FiBarChart2 } from 'react-icons/fi';

const DESTINATIONS = [
  { value: '', label: 'All Destinations' },
  { value: 'wanchi-dandi', label: 'Ija Wanchi Dandi Destination' },
  { value: 'langano', label: 'Ija Langano Resort' },
  { value: 'wabe-shabale', label: 'Ija Wabe Shebele Resort' },
  { value: 'boku', label: 'Ija Boku Natural Steam' }
];
 
export default function AdminFeedback() {
  const router = useRouter();
  const [feedbacks, setFeedbacks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [destinationFilter, setDestinationFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [recommendFilter, setRecommendFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedFeedback, setSelectedFeedback] = useState(null);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);

  // Sorting
  const [sortField, setSortField] = useState('created_at');
  const [sortOrder, setSortOrder] = useState('desc');

  // Bulk selection
  const [selectedIds, setSelectedIds] = useState([]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('token');
      if (!token) { router.push('/admin/login'); return; }
      fetchFeedback(token);
    }
  }, []);

  const fetchFeedback = async (token) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/feedback', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setFeedbacks(res.data);
    } catch (err) {
      if (err.response?.status === 401) {
        if (typeof window !== 'undefined') {
          localStorage.clear();
          router.push('/admin/login');
        }
      } else {
        setError('Failed to load feedback');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (id) => {
    const token = localStorage.getItem('token');
    try {
      await api.put(`/feedback/${id}/approve`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setFeedbacks(prev =>
        prev.map(f => (f.id === id ? { ...f, is_approved: 1 } : f))
      );
      // Remove from selected if approved
      setSelectedIds(prev => prev.filter(pid => pid !== id));
    } catch (err) {
      alert('Failed to approve feedback');
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this feedback?')) return;
    const token = localStorage.getItem('token');
    try {
      await api.delete(`/feedback/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setFeedbacks(prev => prev.filter(f => f.id !== id));
      setSelectedIds(prev => prev.filter(pid => pid !== id));
    } catch (err) {
      alert('Failed to delete feedback');
    }
  };

  const handleBulkApprove = async () => {
    if (selectedIds.length === 0) return;
    if (!confirm(`Approve ${selectedIds.length} selected feedback entries?`)) return;
    const token = localStorage.getItem('token');
    try {
      await Promise.all(selectedIds.map(id =>
        api.put(`/feedback/${id}/approve`, {}, {
          headers: { Authorization: `Bearer ${token}` }
        })
      ));
      setFeedbacks(prev =>
        prev.map(f => (selectedIds.includes(f.id) ? { ...f, is_approved: 1 } : f))
      );
      setSelectedIds([]);
    } catch (err) {
      alert('Failed to approve selected items');
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    if (!confirm(`Delete ${selectedIds.length} selected feedback entries?`)) return;
    const token = localStorage.getItem('token');
    try {
      await Promise.all(selectedIds.map(id =>
        api.delete(`/feedback/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
        })
      ));
      setFeedbacks(prev => prev.filter(f => !selectedIds.includes(f.id)));
      setSelectedIds([]);
    } catch (err) {
      alert('Failed to delete selected items');
    }
  };

  const viewDetails = (feedback) => {
    setSelectedFeedback(feedback);
  };

  const closeDetails = () => {
    setSelectedFeedback(null);
  };

  const handleExport = async () => {
    const token = localStorage.getItem('token');
    if (!token) return;
    // Build query params for filters
    const params = new URLSearchParams();
    if (searchTerm) params.append('search', searchTerm);
    if (destinationFilter) params.append('destination', destinationFilter);
    if (startDate) params.append('startDate', startDate);
    if (endDate) params.append('endDate', endDate);
    if (recommendFilter) params.append('recommend', recommendFilter);
    if (statusFilter !== 'all') params.append('status', statusFilter);
    const url = `${process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:4000'}/api/feedback/export?${params.toString()}`;
    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (!response.ok) throw new Error('Export failed');
      const blob = await response.blob();
      const urlBlob = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = urlBlob;
      a.download = `feedback-export-${new Date().toISOString().split('T')[0]}.xlsx`;
      a.click();
      window.URL.revokeObjectURL(urlBlob);
    } catch (err) {
      console.error('Export error:', err);
      alert('Export failed. Please try again.');
    }
  };

  // Filtered feedback
  const filteredFeedback = useMemo(() => {
    let result = feedbacks.filter(f => {
      if (searchTerm) {
        const search = searchTerm.toLowerCase();
        const matchesSearch = 
          (f.contact_name && f.contact_name.toLowerCase().includes(search)) ||
          (f.contact_email && f.contact_email.toLowerCase().includes(search)) ||
          (f.destination_resort && f.destination_resort.toLowerCase().includes(search)) ||
          (f.liked_most && f.liked_most.toLowerCase().includes(search)) ||
          (f.improve_suggestion && f.improve_suggestion.toLowerCase().includes(search));
        if (!matchesSearch) return false;
      }
      if (destinationFilter && f.destination_resort !== destinationFilter) return false;
      if (startDate && f.visit_date && f.visit_date < startDate) return false;
      if (endDate && f.visit_date && f.visit_date > endDate) return false;
      if (recommendFilter && f.recommend !== recommendFilter) return false;
      if (statusFilter === 'approved' && !f.is_approved) return false;
      if (statusFilter === 'pending' && f.is_approved) return false;
      return true;
    });

    // Sorting
    if (sortField) {
      result.sort((a, b) => {
        let valA = a[sortField];
        let valB = b[sortField];
        if (typeof valA === 'string') valA = valA.toLowerCase();
        if (typeof valB === 'string') valB = valB.toLowerCase();
        if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
        if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
        return 0;
      });
    }
    return result;
  }, [feedbacks, searchTerm, destinationFilter, startDate, endDate, recommendFilter, statusFilter, sortField, sortOrder]);

  // Paginate
  const indexOfLast = currentPage * itemsPerPage;
  const indexOfFirst = indexOfLast - itemsPerPage;
  const currentItems = filteredFeedback.slice(indexOfFirst, indexOfLast);
  const totalPages = Math.ceil(filteredFeedback.length / itemsPerPage);

  const paginate = (page) => setCurrentPage(page);

  const handleSort = (field) => {
    if (sortField === field) {
      setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
    setCurrentPage(1);
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === currentItems.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(currentItems.map(f => f.id));
    }
  };

  const toggleSelect = (id) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(pid => pid !== id) : [...prev, id]
    );
  };

  const satisfactionMetrics = useMemo(() => {
    const rated = filteredFeedback.filter(f => f.overall_satisfaction > 0);
    const totalRated = rated.length;
    const avgStar = totalRated > 0
      ? rated.reduce((sum, f) => sum + f.overall_satisfaction, 0) / totalRated
      : 0;
    const recommendYes = filteredFeedback.filter(f => f.recommend === 'yes').length;
    const recommendPct = filteredFeedback.length > 0
      ? Math.round((recommendYes / filteredFeedback.length) * 100)
      : 0;
    const avgPercent = totalRated > 0 ? Math.round((avgStar / 5) * 100) : 0;
    return {
      totalFeedback: filteredFeedback.length,
      totalRated,
      avgStar: avgStar.toFixed(1),
      recommendPct,
      avgPercent
    };
  }, [filteredFeedback]);

  const clearFilters = () => {
    setSearchTerm('');
    setDestinationFilter('');
    setStartDate('');
    setEndDate('');
    setRecommendFilter('');
    setStatusFilter('all');
    setCurrentPage(1);
  };

  const hasActiveFilters = searchTerm || destinationFilter || startDate || endDate || recommendFilter || statusFilter !== 'all';

  return (
    <AdminLayout>
      <div className="max-w-7xl mx-auto p-4 md:p-6" suppressHydrationWarning>
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Guest Feedback</h1>
            <p className="text-gray-500 text-sm">Review and manage guest feedback</p>
          </div>
          <div className="flex gap-3">
            {selectedIds.length > 0 && (
              <>
                <button onClick={handleBulkApprove} className="flex items-center gap-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition text-sm font-medium">
                  <FiCheckCircle /> Approve ({selectedIds.length})
                </button>
                <button onClick={handleBulkDelete} className="flex items-center gap-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition text-sm font-medium">
                  <FiXCircle /> Delete ({selectedIds.length})
                </button>
              </>
            )}
            <button
              onClick={handleExport}
              className="flex items-center gap-2 bg-brand-primary text-white px-4 py-2 rounded-lg hover:bg-brand-dark transition font-medium"
            >
              <FiDownload /> Export
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
          <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 flex items-center gap-3">
            <div className="p-3 bg-brand-primary/10 rounded-full">
              <FiUsers className="w-6 h-6 text-brand-primary" />
            </div>
            <div>
              <p className="text-gray-500 text-sm">Total</p>
              <p className="text-2xl font-bold text-gray-900">{satisfactionMetrics.totalFeedback}</p>
            </div>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 flex items-center gap-3">
            <div className="p-3 bg-yellow-100 rounded-full">
              <FiStar className="w-6 h-6 text-yellow-600" />
            </div>
            <div>
              <p className="text-gray-500 text-sm">Avg Rating</p>
              <p className="text-2xl font-bold text-gray-900 flex items-center gap-1">
                {satisfactionMetrics.avgStar}
                <span className="text-yellow-400 text-lg">★</span>
              </p>
            </div>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 flex items-center gap-3">
            <div className="p-3 bg-green-100 rounded-full">
              <FiThumbsUp className="w-6 h-6 text-green-600" />
            </div>
            <div>
              <p className="text-gray-500 text-sm">Recommend</p>
              <p className="text-2xl font-bold text-green-600">{satisfactionMetrics.recommendPct}%</p>
            </div>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 flex items-center gap-3">
            <div className="p-3 bg-blue-100 rounded-full">
              <FiBarChart2 className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <p className="text-gray-500 text-sm">Rated</p>
              <p className="text-2xl font-bold text-gray-900">{satisfactionMetrics.totalRated}</p>
            </div>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 flex items-center gap-3">
            <div className="p-3 bg-purple-100 rounded-full">
              <FiBarChart2 className="w-6 h-6 text-purple-600" />
            </div>
            <div>
              <p className="text-gray-500 text-sm">Rating %</p>
              <p className="text-2xl font-bold text-purple-600">
                {satisfactionMetrics.totalRated > 0 ? satisfactionMetrics.avgPercent + '%' : 'N/A'}
              </p>
            </div>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 mb-6">
          <div className="p-4 border-b border-gray-100">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="flex-1 relative">
                <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search by name, email, or comment..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary"
                />
              </div>
              <button
                onClick={() => setShowFilters(!showFilters)}
                className={`flex items-center gap-2 px-4 py-2.5 border rounded-lg transition ${showFilters ? 'bg-brand-primary text-white border-brand-primary' : 'border-gray-200 hover:bg-gray-50'}`}
              >
                <FiFilter /> Filters {hasActiveFilters && <span className="w-2 h-2 bg-red-500 rounded-full"></span>}
              </button>
            </div>
          </div>
          
          {showFilters && (
            <div className="p-4 bg-gray-50 rounded-b-xl">
              <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Destination</label>
                  <select
                    value={destinationFilter}
                    onChange={(e) => setDestinationFilter(e.target.value)}
                    className="w-full p-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary bg-white"
                  >
                    {DESTINATIONS.map(d => (
                      <option key={d.value} value={d.value}>{d.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full p-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full p-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Recommend</label>
                  <select
                    value={recommendFilter}
                    onChange={(e) => setRecommendFilter(e.target.value)}
                    className="w-full p-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary bg-white"
                  >
                    <option value="">All</option>
                    <option value="yes">Yes</option>
                    <option value="no">No</option>
                    <option value="maybe">Maybe</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="w-full p-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary bg-white"
                  >
                    <option value="all">All</option>
                    <option value="approved">Approved</option>
                    <option value="pending">Pending</option>
                  </select>
                </div>
              </div>
              {hasActiveFilters && (
                <button
                  onClick={clearFilters}
                  className="mt-4 flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700"
                >
                  <FiX /> Clear all filters
                </button>
              )}
            </div>
          )}
        </div>

        {/* Feedback List */}
        {loading ? (
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="bg-white rounded-xl p-5 shadow-sm border border-gray-100 animate-pulse">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-gray-200 rounded-full"></div>
                  <div className="flex-1">
                    <div className="h-4 bg-gray-200 rounded w-1/3 mb-2"></div>
                    <div className="h-3 bg-gray-200 rounded w-1/4"></div>
                  </div>
                </div>
                <div className="mt-4 space-y-2">
                  <div className="h-3 bg-gray-200 rounded w-full"></div>
                  <div className="h-3 bg-gray-200 rounded w-5/6"></div>
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="bg-red-50 text-red-600 p-4 rounded-xl">{error}</div>
        ) : filteredFeedback.length === 0 ? (
          <div className="bg-white rounded-xl p-8 text-center text-gray-500">
            {hasActiveFilters ? 'No feedback matches your filters.' : 'No feedback yet.'}
          </div>
        ) : (
          <>
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        <input
                          type="checkbox"
                          checked={selectedIds.length === currentItems.length && currentItems.length > 0}
                          onChange={toggleSelectAll}
                          className="rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
                        />
                      </th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer" onClick={() => handleSort('contact_name')}>
                        <div className="flex items-center gap-1">
                          Guest {sortField === 'contact_name' && (sortOrder === 'asc' ? <FiArrowUp /> : <FiArrowDown />)}
                        </div>
                      </th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer" onClick={() => handleSort('destination_resort')}>
                        <div className="flex items-center gap-1">
                          Destination {sortField === 'destination_resort' && (sortOrder === 'asc' ? <FiArrowUp /> : <FiArrowDown />)}
                        </div>
                      </th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer" onClick={() => handleSort('overall_satisfaction')}>
                        <div className="flex items-center gap-1">
                          Rating {sortField === 'overall_satisfaction' && (sortOrder === 'asc' ? <FiArrowUp /> : <FiArrowDown />)}
                        </div>
                      </th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer" onClick={() => handleSort('created_at')}>
                        <div className="flex items-center gap-1">
                          Date {sortField === 'created_at' && (sortOrder === 'asc' ? <FiArrowUp /> : <FiArrowDown />)}
                        </div>
                      </th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                      <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {currentItems.map((f) => (
                      <tr key={f.id} className="hover:bg-gray-50 transition">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(f.id)}
                            onChange={() => toggleSelect(f.id)}
                            className="rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
                          />
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm font-medium text-gray-900">{f.contact_name || 'Anonymous'}</div>
                          <div className="text-sm text-gray-500">{f.contact_email}</div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="text-sm text-gray-900">{f.destination_resort?.replace(/-/g, ' ')}</span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center">
                            <span className="text-sm font-medium mr-2">{f.overall_satisfaction}</span>
                            <div className="flex text-yellow-400">
                              {[...Array(5)].map((_, i) => (
                                <FiStar key={i} className={`w-4 h-4 ${i < Math.round(f.overall_satisfaction) ? 'fill-yellow-400' : 'text-gray-300'}`} />
                              ))}
                            </div>
                            <span className="ml-2 text-xs text-gray-400">
                              ({Math.round((f.overall_satisfaction / 5) * 100)}%)
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {new Date(f.created_at).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${f.is_approved ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                            {f.is_approved ? 'Approved' : 'Pending'}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                          <button onClick={() => viewDetails(f)} className="text-blue-600 hover:text-blue-900 mr-3">
                            <FiEye className="inline" />
                          </button>
                          {!f.is_approved && (
                            <button onClick={() => handleApprove(f.id)} className="text-green-600 hover:text-green-900 mr-3">
                              <FiCheckCircle className="inline" />
                            </button>
                          )}
                          <button onClick={() => handleDelete(f.id)} className="text-red-600 hover:text-red-900">
                            <FiXCircle className="inline" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-gray-200 bg-white px-4 py-3 sm:px-6 rounded-b-xl">
                <div className="flex flex-1 justify-between sm:hidden">
                  <button
                    onClick={() => paginate(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="relative inline-flex items-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => paginate(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className="relative ml-3 inline-flex items-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
                <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm text-gray-700">
                      Showing <span className="font-medium">{indexOfFirst + 1}</span> to <span className="font-medium">{Math.min(indexOfLast, filteredFeedback.length)}</span> of{' '}
                      <span className="font-medium">{filteredFeedback.length}</span> results
                    </p>
                  </div>
                  <div>
                    <nav className="isolate inline-flex -space-x-px rounded-md shadow-sm" aria-label="Pagination">
                      <button
                        onClick={() => paginate(currentPage - 1)}
                        disabled={currentPage === 1}
                        className="relative inline-flex items-center rounded-l-md px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50"
                      >
                        <FiChevronLeft className="h-5 w-5" />
                      </button>
                      {[...Array(totalPages)].map((_, i) => (
                        <button
                          key={i}
                          onClick={() => paginate(i + 1)}
                          className={`relative inline-flex items-center px-4 py-2 text-sm font-semibold ${
                            currentPage === i + 1
                              ? 'z-10 bg-brand-primary text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary'
                              : 'text-gray-900 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0'
                          }`}
                        >
                          {i + 1}
                        </button>
                      ))}
                      <button
                        onClick={() => paginate(currentPage + 1)}
                        disabled={currentPage === totalPages}
                        className="relative inline-flex items-center rounded-r-md px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50"
                      >
                        <FiChevronRight className="h-5 w-5" />
                      </button>
                    </nav>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Feedback Detail Modal – same as before but with percentage etc., already included */}
      {selectedFeedback && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={closeDetails}>
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900">Feedback Details</h2>
              <button onClick={closeDetails} className="p-2 hover:bg-gray-100 rounded-full transition">
                <FiX className="w-5 h-5 text-gray-500" />
              </button>
            </div>

            <div className="p-6">
              {/* Header Info */}
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-brand-primary/10 flex items-center justify-center">
                    <span className="text-xl font-bold text-brand-primary">{selectedFeedback.contact_name?.charAt(0).toUpperCase()}</span>
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">{selectedFeedback.contact_name}</h3>
                    <p className="text-sm text-gray-500">{selectedFeedback.contact_email}</p>
                    {selectedFeedback.contact_phone && <p className="text-sm text-gray-500">{selectedFeedback.contact_phone}</p>}
                  </div>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-medium ${selectedFeedback.is_approved ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"}`}>
                  {selectedFeedback.is_approved ? "Approved" : "Pending"}
                </span>
              </div>

              {/* Destination & Visit Date */}
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-gray-50 rounded-xl p-4">
                  <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Destination</p>
                  <p className="font-medium text-gray-900">{selectedFeedback.destination_resort?.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}</p>
                </div>
                <div className="bg-gray-50 rounded-xl p-4">
                  <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Visit Date</p>
                  <p className="font-medium text-gray-900">{selectedFeedback.visit_date ? new Date(selectedFeedback.visit_date).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }) : "Not specified"}</p>
                </div>
              </div>

              {/* Overall Rating with percentage */}
              <div className="bg-gradient-to-r from-brand-primary/5 to-brand-primary/10 rounded-xl p-5 mb-6">
                <p className="text-xs text-gray-500 uppercase tracking-wide mb-2">Overall Satisfaction</p>
                <div className="flex items-center gap-3">
                  <span className="text-4xl font-bold text-brand-primary">{selectedFeedback.overall_satisfaction}</span>
                  <span className="text-2xl text-gray-400">/ 5</span>
                  <span className="ml-2 text-sm text-gray-500">
                    ({Math.round((selectedFeedback.overall_satisfaction / 5) * 100)}%)
                  </span>
                  <div className="flex ml-4">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <FiStar
                        key={star}
                        className={`w-5 h-5 ${star <= selectedFeedback.overall_satisfaction ? "text-yellow-400 fill-yellow-400" : "text-gray-300"}`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Detailed Ratings */}
              {(selectedFeedback.rating_accommodation || selectedFeedback.rating_food || selectedFeedback.rating_staff || selectedFeedback.rating_cleanliness || selectedFeedback.rating_facilities || selectedFeedback.rating_value) && (
                <div className="mb-6">
                  <h4 className="text-sm font-medium text-gray-700 mb-3">Detailed Ratings</h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {[
                      { label: "Accommodation", value: selectedFeedback.rating_accommodation },
                      { label: "Food", value: selectedFeedback.rating_food },
                      { label: "Staff", value: selectedFeedback.rating_staff },
                      { label: "Cleanliness", value: selectedFeedback.rating_cleanliness },
                      { label: "Facilities", value: selectedFeedback.rating_facilities },
                      { label: "Value for Money", value: selectedFeedback.rating_value },
                    ].filter(item => item.value).map((item) => (
                      <div key={item.label} className="bg-gray-50 rounded-lg p-3">
                        <p className="text-xs text-gray-500">{item.label}</p>
                        <div className="flex items-center gap-1 mt-1">
                          <span className="font-semibold text-gray-900">{item.value}</span>
                          <span className="text-gray-400 text-sm">/ 5</span>
                          <span className="text-xs text-gray-400 ml-1">
                            ({Math.round((item.value / 5) * 100)}%)
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* What they liked */}
              {selectedFeedback.liked_most && (
                <div className="mb-4">
                  <h4 className="text-sm font-medium text-green-700 mb-2">What they liked</h4>
                  <p className="text-gray-700 bg-green-50 rounded-lg p-4">{selectedFeedback.liked_most}</p>
                </div>
              )}

              {/* Suggestions for improvement */}
              {selectedFeedback.improve_suggestion && (
                <div className="mb-4">
                  <h4 className="text-sm font-medium text-orange-700 mb-2">Suggestions for improvement</h4>
                  <p className="text-gray-700 bg-orange-50 rounded-lg p-4">{selectedFeedback.improve_suggestion}</p>
                </div>
              )}

              {/* Additional comment */}
              {selectedFeedback.additional_comment && (
                <div className="mb-4">
                  <h4 className="text-sm font-medium text-gray-700 mb-2">Additional Comments</h4>
                  <p className="text-gray-600 italic border-l-4 border-gray-300 pl-4 py-2">{selectedFeedback.additional_comment}</p>
                </div>
              )}

              {/* Quick Stats */}
              <div className="grid grid-cols-3 gap-3 mb-6">
                <div className="bg-gray-50 rounded-lg p-3 text-center">
                  <p className="text-xs text-gray-500 mb-1">Recommend</p>
                  <p className={`font-semibold ${selectedFeedback.recommend === "yes" ? "text-green-600" : selectedFeedback.recommend === "no" ? "text-red-600" : "text-yellow-600"}`}>
                    {selectedFeedback.recommend === "yes" ? "Yes" : selectedFeedback.recommend === "no" ? "No" : "Maybe"}
                  </p>
                </div>
                <div className="bg-gray-50 rounded-lg p-3 text-center">
                  <p className="text-xs text-gray-500 mb-1">Visit Again</p>
                  <p className="font-semibold text-gray-900">{selectedFeedback.visit_again === "yes" ? "Yes" : selectedFeedback.visit_again === "no" ? "No" : "Maybe"}</p>
                </div>
                <div className="bg-gray-50 rounded-lg p-3 text-center">
                  <p className="text-xs text-gray-500 mb-1">Heard About</p>
                  <p className="font-semibold text-gray-900 capitalize">{selectedFeedback.hear_about?.replace(/_/g, " ")}</p>
                </div>
              </div>

              {/* Location Info */}
              {selectedFeedback.coming_from && (
                <div className="mb-6">
                  <h4 className="text-sm font-medium text-gray-700 mb-2">Visitor Location</h4>
                  <div className="bg-gray-50 rounded-lg p-4">
                    <p className="text-gray-700">
                      {selectedFeedback.coming_from === "ethiopia" ? `🇪🇹 Ethiopia` : `🌍 ${selectedFeedback.country || 'N/A'}`}
                      {selectedFeedback.coming_from === "ethiopia" && selectedFeedback.region_city && ` - ${selectedFeedback.region_city}`}
                    </p>
                  </div>
                </div>
              )}

              {/* Booking Order ID if present */}
              {selectedFeedback.booking_order_id && (
                <div className="mb-4">
                  <h4 className="text-sm font-medium text-gray-700 mb-2">Booking Order ID</h4>
                  <p className="text-gray-900">{selectedFeedback.booking_order_id}</p>
                </div>
              )}

              {/* Contact Info */}
              <div className="border-t border-gray-100 pt-4 mt-4">
                <h4 className="text-sm font-medium text-gray-700 mb-3">Contact Information</h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                  {selectedFeedback.contact_name && (
                    <div>
                      <p className="text-gray-500">Name</p>
                      <p className="font-medium text-gray-900">{selectedFeedback.contact_name}</p>
                    </div>
                  )}
                  {selectedFeedback.contact_email && (
                    <div>
                      <p className="text-gray-500">Email</p>
                      <p className="font-medium text-gray-900">{selectedFeedback.contact_email}</p>
                    </div>
                  )}
                  {selectedFeedback.contact_phone && (
                    <div>
                      <p className="text-gray-500">Phone</p>
                      <p className="font-medium text-gray-900">{selectedFeedback.contact_phone}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Submitted Date */}
              <div className="border-t border-gray-100 pt-4 mt-4">
                <p className="text-xs text-gray-400">
                  Submitted on {new Date(selectedFeedback.created_at).toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                </p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="sticky bottom-0 bg-white border-t border-gray-100 px-6 py-4 flex gap-3 justify-end">
              {!selectedFeedback.is_approved && (
                <button
                  onClick={() => { handleApprove(selectedFeedback.id); closeDetails(); }}
                  className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition font-medium"
                >
                  <FiCheckCircle /> Approve Feedback
                </button>
              )}
              <button
                onClick={() => { handleDelete(selectedFeedback.id); closeDetails(); }}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition font-medium"
              >
                <FiXCircle /> Delete Feedback
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}