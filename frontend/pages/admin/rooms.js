import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import api from '../../lib/api';
import AdminLayout from '../../components/AdminLayout';
import { getImageUrl } from '../../lib/utils';
import { FiPlus } from 'react-icons/fi';

export default function AdminRooms() {
  const router = useRouter();
  const [token, setToken] = useState('');
  const [branches, setBranches] = useState([]);
  const [selectedBranch, setSelectedBranch] = useState('');
  const [roomTypes, setRoomTypes] = useState([]);
  const [selectedRoomType, setSelectedRoomType] = useState(null);
  const [physicalRooms, setPhysicalRooms] = useState([]);
  const [availability, setAvailability] = useState([]);
  const [showAddType, setShowAddType] = useState(false);
  const [showAddRoom, setShowAddRoom] = useState(false);
  const [amenitiesList, setAmenitiesList] = useState([]);

  // ---------- Room‑type form states ----------
  const [typeName, setTypeName] = useState('');
  const [price, setPrice] = useState('');
  const [occupancy, setOccupancy] = useState('2');
  const [billingType, setBillingType] = useState('nightly');
  const [adultCap, setAdultCap] = useState('1');
  const [infantCap, setInfantCap] = useState('0');
  const [bestFor, setBestFor] = useState('couple');
  const [description, setDescription] = useState('');
  const [typeImages, setTypeImages] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [existingImages, setExistingImages] = useState([]);
  const [selectedAmenities, setSelectedAmenities] = useState([]);
  const [editingTypeId, setEditingTypeId] = useState(null);

  // ---------- Physical‑room form states ----------
  const [newRoomNumber, setNewRoomNumber] = useState('');

  // ---------- Physical‑room editing states ----------
  const [editingRoomId, setEditingRoomId] = useState(null);
  const [editRoomNumber, setEditRoomNumber] = useState('');
  const [editRoomStatus, setEditRoomStatus] = useState('');

  // ---------- Bulk availability states ----------
  const [availStartDate, setAvailStartDate] = useState('');
  const [availEndDate, setAvailEndDate] = useState('');
  const [availTotal, setAvailTotal] = useState('');
  const [availNote, setAvailNote] = useState('');

  const [showOccupancy, setShowOccupancy] = useState(false);
const [bookingsForDate, setBookingsForDate] = useState([]);
const [selectedDate, setSelectedDate] = useState('');

const loadBookingsForDate = async (date) => {
  if (!selectedRoomType) return;
  const res = await api.get('/admin/room-type-bookings', {
    params: { room_type_id: selectedRoomType, date },
    headers: { Authorization: `Bearer ${token}` }
  });
  setBookingsForDate(res.data);
  setSelectedDate(date);
};

const handleCheckIn = async (bookingId) => {
  if (confirm('Check in this guest?')) {
    await api.put(`/admin/bookings/${bookingId}`, { status: 'checked_in', payment_status: 'paid' }, {
      headers: { Authorization: `Bearer ${token}` }
    });
    // Refresh the list
    loadBookingsForDate(selectedDate);
  }
};

const handleCheckOut = async (bookingId) => {
  if (confirm('Check out this guest? This will free the rooms for the remaining nights.')) {
    await api.put(`/admin/bookings/${bookingId}`, { status: 'completed', payment_status: 'paid' }, {
      headers: { Authorization: `Bearer ${token}` }
    });
    loadBookingsForDate(selectedDate);
    loadAvailability(selectedRoomType); // refresh availability numbers
  }
};

  // ---------- Data fetching ----------
  useEffect(() => {
    const tok = localStorage.getItem('token');
    if (!tok) { router.push('/admin/login'); return; }
    setToken(tok);
    api.get('/rooms/branches').then(res => setBranches(res.data)).catch(() => {});
    api.get('/rooms/amenities').then(res => setAmenitiesList(res.data)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedBranch) return;
    api.get('/admin/room-types', {
      params: { branch_id: selectedBranch },
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => setRoomTypes(res.data))
      .catch(err => {
        if (err.response?.status === 401) { localStorage.clear(); router.push('/admin/login'); }
      });
  }, [selectedBranch, token]);

  // ---------- Helpers ----------
  const loadPhysicalRooms = async (roomTypeId) => {
    const res = await api.get('/admin/rooms', {
      params: { room_type_id: roomTypeId },
      headers: { Authorization: `Bearer ${token}` }
    });
    setPhysicalRooms(res.data);
    setSelectedRoomType(roomTypeId);
  };

  const loadAvailability = async (roomTypeId) => {
    const res = await api.get('/rooms/availability', {
      params: {
        room_type_id: roomTypeId,
        checkIn: new Date().toISOString().split('T')[0],
        checkOut: new Date(new Date().setMonth(new Date().getMonth() + 1)).toISOString().split('T')[0]
      }
    });
    setAvailability(res.data.details || []);
    setSelectedRoomType(roomTypeId);
  };

  // ---------- Image handlers ----------
  const handleImageChange = (e) => {
    const files = Array.from(e.target.files);
    setTypeImages(prev => [...prev, ...files]);
    files.forEach(file => setPreviews(prev => [...prev, URL.createObjectURL(file)]));
  };
  const removeNewImage = (index) => {
    setTypeImages(prev => prev.filter((_, i) => i !== index));
    setPreviews(prev => prev.filter((_, i) => i !== index));
  };
  const removeExistingImage = (index) => {
    setExistingImages(prev => prev.filter((_, i) => i !== index));
  };

  // ---------- Amenity toggle ----------
  const toggleAmenity = (amenityId) => {
    setSelectedAmenities(prev =>
      prev.includes(amenityId) ? prev.filter(id => id !== amenityId) : [...prev, amenityId]
    );
  };

  // ---------- Room‑type CRUD ----------
  const resetTypeForm = () => {
    setTypeName(''); setPrice(''); setOccupancy('2'); setBillingType('nightly');
    setAdultCap('1'); setInfantCap('0'); setBestFor('couple'); setDescription('');
    setTypeImages([]); setPreviews([]); setExistingImages([]);
    setSelectedAmenities([]); setEditingTypeId(null);
    setShowAddType(false);
  };

  const handleCreateRoomType = async () => {
    const formData = new FormData();
    formData.append('branch_id', selectedBranch);
    formData.append('type_name', typeName);
    formData.append('base_price', price);
    formData.append('billing_type', billingType);
    formData.append('max_occupancy', occupancy);
    formData.append('adult_capacity', adultCap);
    formData.append('infant_capacity', infantCap);
    formData.append('best_for', bestFor);
    formData.append('description', description);
    formData.append('amenities', JSON.stringify(selectedAmenities));
    typeImages.forEach(file => formData.append('images', file));

    await api.post('/admin/room-types', formData, {
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' }
    });
    resetTypeForm();
    const res = await api.get('/admin/room-types', {
      params: { branch_id: selectedBranch },
      headers: { Authorization: `Bearer ${token}` }
    });
    setRoomTypes(res.data);
  };

  const handleEditRoomType = (rt) => {
    setEditingTypeId(rt.id);
    setTypeName(rt.type_name);
    setPrice(rt.base_price);
    setOccupancy(rt.max_occupancy);
    setBillingType(rt.billing_type || 'nightly');
    setAdultCap(rt.adult_capacity || 1);
    setInfantCap(rt.infant_capacity || 0);
    setBestFor(rt.best_for || 'couple');
    setDescription(rt.description || '');
    setExistingImages(rt.image_urls || []);
    setTypeImages([]); setPreviews([]);
    api.get(`/rooms/type/${rt.id}`).then(res => {
      setSelectedAmenities(res.data.amenities.map(a => a.id));
    }).catch(() => setSelectedAmenities([]));
    setShowAddType(true);
  };

  const handleUpdateRoomType = async () => {
    const formData = new FormData();
    formData.append('branch_id', selectedBranch);
    formData.append('type_name', typeName);
    formData.append('base_price', price);
    formData.append('billing_type', billingType);
    formData.append('max_occupancy', occupancy);
    formData.append('adult_capacity', adultCap);
    formData.append('infant_capacity', infantCap);
    formData.append('best_for', bestFor);
    formData.append('description', description);
    formData.append('existing_images', JSON.stringify(existingImages));
    formData.append('amenities', JSON.stringify(selectedAmenities));
    typeImages.forEach(file => formData.append('images', file));

    await api.put(`/admin/room-types/${editingTypeId}`, formData, {
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' }
    });
    resetTypeForm();
    const res = await api.get('/admin/room-types', {
      params: { branch_id: selectedBranch },
      headers: { Authorization: `Bearer ${token}` }
    });
    setRoomTypes(res.data);
  };

  // ---------- Physical‑room handlers ----------
  const handleCreateRoom = async () => {
    await api.post('/admin/rooms', {
      room_type_id: selectedRoomType,
      room_number: newRoomNumber  // empty string triggers auto‑generation in backend
    }, { headers: { Authorization: `Bearer ${token}` } });
    setShowAddRoom(false);
    setNewRoomNumber('');
    loadPhysicalRooms(selectedRoomType);
  };

  const handleUpdateRoom = async () => {
    if (!editingRoomId) return;
    try {
      await api.put(`/admin/rooms/${editingRoomId}`, {
        room_number: editRoomNumber,
        status: editRoomStatus
      }, { headers: { Authorization: `Bearer ${token}` } });
      setEditingRoomId(null);
      loadPhysicalRooms(selectedRoomType);
    } catch (err) {
      alert('Failed to update room');
    }
  };

  // ---------- Bulk availability handler ----------
  const handleBulkSetAvailability = async () => {
    if (!availStartDate || !availEndDate || !availTotal) {
      alert('Please fill all fields');
      return;
    }
    try {
      await api.post('/admin/availability', {
        room_type_id: selectedRoomType,
        start_date: availStartDate,
        end_date: availEndDate,
        total_rooms: parseInt(availTotal),
        note: availNote
      }, { headers: { Authorization: `Bearer ${token}` } });
      alert('Availability updated');
      loadAvailability(selectedRoomType);
    } catch (err) {
      alert('Error: ' + (err.response?.data?.message || 'Failed'));
    }
  };

  // ---------- Render ----------
  return (
    <AdminLayout>
      <h1 className="text-3xl font-bold text-gray-800 mb-6">Room & Inventory Management</h1>

      {/* Branch Tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        {branches.map(branch => (
          <button
            key={branch.id}
            onClick={() => setSelectedBranch(branch.id)}
            className={`px-4 py-2 rounded-full text-sm font-medium transition ${
              selectedBranch === branch.id
                ? 'bg-brand-primary text-white shadow'
                : 'bg-white text-gray-700 border hover:bg-gray-50'
            }`}
          >
            {branch.name}
          </button>
        ))}
      </div>

      {selectedBranch && (
        <>
          {/* ---------- Room Types List ---------- */}
          <div className="bg-white p-6 rounded-xl shadow mb-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold">Room Types</h2>
              <button onClick={() => { resetTypeForm(); setShowAddType(!showAddType); }} className="bg-brand-primary text-white px-4 py-2 rounded-lg hover:bg-brand-dark transition">
                <FiPlus className="inline mr-1" /> Add Type
              </button>
            </div>

            {showAddType && (
              <div className="mb-6 p-4 border rounded-lg bg-gray-50">
                <h3 className="font-semibold mb-3">{editingTypeId ? 'Edit Room Type' : 'New Room Type'}</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Name</label>
                    <input type="text" value={typeName} onChange={e => setTypeName(e.target.value)} className="w-full border rounded-lg p-2" required />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Base Price (ETB)</label>
                    <input type="number" step="0.01" value={price} onChange={e => setPrice(e.target.value)} className="w-full border rounded-lg p-2" required />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Billing Type</label>
                    <select value={billingType} onChange={e => setBillingType(e.target.value)} className="w-full border rounded-lg p-2">
                      <option value="nightly">Nightly</option>
                      <option value="monthly">Monthly</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Max Occupancy</label>
                    <input type="number" value={occupancy} onChange={e => setOccupancy(e.target.value)} className="w-full border rounded-lg p-2" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Adult Capacity</label>
                    <input type="number" value={adultCap} onChange={e => setAdultCap(e.target.value)} className="w-full border rounded-lg p-2" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Infant Capacity</label>
                    <input type="number" value={infantCap} onChange={e => setInfantCap(e.target.value)} className="w-full border rounded-lg p-2" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Best For</label>
                    <select value={bestFor} onChange={e => setBestFor(e.target.value)} className="w-full border rounded-lg p-2">
                      <option value="single">Single</option>
                      <option value="couple">Couple</option>
                      <option value="family">Family</option>
                      <option value="group">Group</option>
                      <option value="business">Business</option>
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700">Description</label>
                    <textarea value={description} onChange={e => setDescription(e.target.value)} className="w-full border rounded-lg p-2" rows="3" />
                  </div>
                </div>

                {/* Amenities selection */}
                <div className="mt-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Amenities</label>
                  <div className="flex flex-wrap gap-3">
                    {amenitiesList.map(amenity => (
                      <button
                        key={amenity.id}
                        type="button"
                        onClick={() => toggleAmenity(amenity.id)}
                        className={`flex items-center gap-2 px-3 py-2 rounded-full border transition ${
                          selectedAmenities.includes(amenity.id) ? 'bg-brand-primary text-white border-brand-primary' : 'bg-white text-gray-700 border-gray-300 hover:border-brand-primary'
                        }`}
                      >
                        <i className={`fas ${amenity.icon_class}`}></i> {amenity.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Image upload */}
                <div className="mt-4">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Images</label>
                  <div className="flex flex-wrap gap-2 mb-2">
                    {existingImages.map((img, idx) => (
                      <div key={idx} className="relative">
                        <img src={getImageUrl(img)} className="h-20 w-20 object-cover rounded" />
                        <button onClick={() => removeExistingImage(idx)} className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-0.5 text-xs">✕</button>
                      </div>
                    ))}
                    {previews.map((src, idx) => (
                      <div key={idx} className="relative">
                        <img src={src} className="h-20 w-20 object-cover rounded" />
                        <button onClick={() => removeNewImage(idx)} className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-0.5 text-xs">✕</button>
                      </div>
                    ))}
                  </div>
                  <input type="file" multiple accept="image/*" onChange={handleImageChange} className="border rounded-lg p-2" />
                </div>

                <div className="mt-4 flex gap-2">
                  {editingTypeId ? (
                    <button onClick={handleUpdateRoomType} className="bg-brand-primary text-white px-4 py-2 rounded-lg hover:bg-brand-dark transition">Update</button>
                  ) : (
                    <button onClick={handleCreateRoomType} className="bg-brand-primary text-white px-4 py-2 rounded-lg hover:bg-brand-dark transition">Create</button>
                  )}
                  <button onClick={resetTypeForm} className="bg-gray-300 text-gray-700 px-4 py-2 rounded-lg">Cancel</button>
                </div>
              </div>
            )}

            {/* Room type cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {roomTypes.map(rt => (
                <div key={rt.id} className={`border p-4 rounded-lg cursor-pointer ${selectedRoomType === rt.id ? 'ring-2 ring-brand-primary' : ''}`} onClick={() => loadPhysicalRooms(rt.id)}>
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-semibold text-lg">{rt.type_name}</h3>
                      <p className="text-sm text-gray-500">Price: ETB {rt.base_price} / {rt.billing_type}</p>
                      <p className="text-sm text-gray-500">Occupancy: {rt.max_occupancy} (Adults: {rt.adult_capacity}, Infants: {rt.infant_capacity})</p>
                      <p className="text-sm text-gray-500">Best for: {rt.best_for}</p>
                      {rt.amenities && rt.amenities.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-2">
                          {rt.amenities.map(a => (
                            <span key={a.id} className="text-xs bg-gray-100 px-2 py-1 rounded-full flex items-center gap-1">
                              <i className={`fas ${a.icon_class} text-brand-primary`}></i> {a.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <button onClick={(e) => { e.stopPropagation(); handleEditRoomType(rt); }} className="text-blue-600 hover:underline">Edit</button>
                      <button onClick={(e) => { e.stopPropagation(); if (confirm('Delete this room type?')) { api.delete(`/admin/room-types/${rt.id}`, { headers: { Authorization: `Bearer ${token}` } }).then(() => { setRoomTypes(prev => prev.filter(r => r.id !== rt.id)); }); } }} className="text-red-600 hover:underline">Del</button>
                    </div>
                  </div>
                  {rt.image_urls && rt.image_urls.length > 0 && (
                    <div className="mt-2 flex overflow-x-auto gap-2 pb-2">
                      {rt.image_urls.map((img, idx) => (
                        <img key={idx} src={getImageUrl(img)} className="h-16 w-16 object-cover rounded flex-shrink-0" />
                      ))}
                    </div>
                  )}
                  <div className="mt-2">
                    <button onClick={(e) => { e.stopPropagation(); loadAvailability(rt.id); }} className="text-blue-600 hover:underline text-sm">Availability</button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ---------- Physical Rooms (with edit) ---------- */}
          {selectedRoomType && (
            <div className="bg-white p-6 rounded-xl shadow mb-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-semibold">Physical Rooms</h2>
                <button onClick={() => setShowAddRoom(true)} className="bg-brand-primary text-white px-4 py-2 rounded-lg hover:bg-brand-dark transition">
                  <FiPlus className="inline mr-1" /> Add Room
                </button>
              </div>

              {showAddRoom && (
                <div className="flex gap-2 mb-4">
                  <input
                    placeholder="Room Number (auto if empty)"
                    value={newRoomNumber}
                    onChange={e => setNewRoomNumber(e.target.value)}
                    className="border rounded p-2"
                  />
                  <button onClick={handleCreateRoom} className="bg-green-600 text-white px-4 py-2 rounded-lg">
                    Add
                  </button>
                  <button onClick={() => { setShowAddRoom(false); setNewRoomNumber(''); }} className="bg-gray-300 text-gray-700 px-4 py-2 rounded-lg">
                    Cancel
                  </button>
                </div>
              )}

              <div className="grid grid-cols-4 gap-2">
                {physicalRooms.map(room => (
                  <div key={room.id} className="border p-2 rounded text-center relative group">
                    {editingRoomId === room.id ? (
                      <div className="space-y-1">
                        <input
                          type="text"
                          value={editRoomNumber}
                          onChange={e => setEditRoomNumber(e.target.value)}
                          className="border rounded p-1 w-full text-sm"
                        />
                        <select
                          value={editRoomStatus}
                          onChange={e => setEditRoomStatus(e.target.value)}
                          className="border rounded p-1 w-full text-xs"
                        >
                          <option value="available">Available</option>
                          <option value="maintenance">Maintenance</option>
                          <option value="blocked">Blocked</option>
                        </select>
                        <div className="flex gap-1 mt-1">
                          <button onClick={handleUpdateRoom} className="text-green-600 text-xs hover:underline">Save</button>
                          <button onClick={() => setEditingRoomId(null)} className="text-red-600 text-xs hover:underline">Cancel</button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p className="font-medium">{room.room_number}</p>
                        <p className="text-xs text-gray-500">{room.status}</p>
                        <button
                          onClick={() => {
                            setEditingRoomId(room.id);
                            setEditRoomNumber(room.room_number);
                            setEditRoomStatus(room.status);
                          }}
                          className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition text-blue-600 text-xs"
                        >
                          Edit
                        </button>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ---------- Enhanced Availability Section ---------- */}
          {selectedRoomType && (
            <div className="bg-white p-6 rounded-xl shadow">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-semibold">Availability & Blocking</h2>
              </div>

              {/* Bulk‑set form */}
              <div className="mb-6 p-4 border rounded-lg bg-gray-50">
                <h3 className="font-semibold mb-3">Set Availability for a Date Range</h3>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Start Date</label>
                    <input
                      type="date"
                      value={availStartDate}
                      onChange={(e) => setAvailStartDate(e.target.value)}
                      className="w-full border rounded-lg p-2"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">End Date</label>
                    <input
                      type="date"
                      value={availEndDate}
                      onChange={(e) => setAvailEndDate(e.target.value)}
                      className="w-full border rounded-lg p-2"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Total Rooms</label>
                    <input
                      type="number"
                      min="0"
                      value={availTotal}
                      onChange={(e) => setAvailTotal(e.target.value)}
                      className="w-full border rounded-lg p-2"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Block Reason (optional)</label>
                    <select
                      value={availNote}
                      onChange={(e) => setAvailNote(e.target.value)}
                      className="w-full border rounded-lg p-2"
                    >
                      <option value="">None (normal)</option>
                      <option value="maintenance">Maintenance</option>
                      <option value="security">Security issue</option>
                      <option value="facility">Facility problem</option>
                      <option value="seasonal">Seasonal closure</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <span className="text-sm text-gray-600">Quick select:</span>
                  <button
                    onClick={() => {
                      const now = new Date();
                      setAvailStartDate(now.toISOString().split('T')[0]);
                      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
                      setAvailEndDate(end.toISOString().split('T')[0]);
                    }}
                    className="text-xs bg-gray-200 px-2 py-1 rounded"
                  >
                    This Month
                  </button>
                  <button
                    onClick={() => {
                      const now = new Date();
                      setAvailStartDate(now.toISOString().split('T')[0]);
                      const end = new Date(now.getFullYear(), now.getMonth() + 3, 0);
                      setAvailEndDate(end.toISOString().split('T')[0]);
                    }}
                    className="text-xs bg-gray-200 px-2 py-1 rounded"
                  >
                    Next 3 Months
                  </button>
                  <button
                    onClick={() => {
                      const now = new Date();
                      setAvailStartDate(now.toISOString().split('T')[0]);
                      const end = new Date(now.getFullYear(), 11, 31);
                      setAvailEndDate(end.toISOString().split('T')[0]);
                    }}
                    className="text-xs bg-gray-200 px-2 py-1 rounded"
                  >
                    This Year
                  </button>
                  <button
                    onClick={() => {
                      const now = new Date();
                      setAvailStartDate(now.toISOString().split('T')[0]);
                      const end = new Date(2099, 11, 31);
                      setAvailEndDate(end.toISOString().split('T')[0]);
                    }}
                    className="text-xs bg-gray-200 px-2 py-1 rounded"
                  >
                    Lifetime
                  </button>
                </div>
                <button
                  onClick={handleBulkSetAvailability}
                  className="mt-4 bg-brand-primary text-white px-4 py-2 rounded-lg hover:bg-brand-dark transition"
                >
                  Apply to Range
                </button>
              </div>

              {/* Existing availability table */}
              {availability.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="min-w-full">
                    <thead>
                      <tr>
                        <th className="text-left text-sm font-medium text-gray-500">Date</th>
                        <th className="text-left text-sm font-medium text-gray-500">Total Rooms</th>
                        <th className="text-left text-sm font-medium text-gray-500">Booked</th>
                        <th className="text-left text-sm font-medium text-gray-500">Available</th>
                        <th className="text-left text-sm font-medium text-gray-500">Note</th>
                      </tr>
                    </thead>
                    <tbody>
                      {availability.map((a, idx) => (
                        <tr key={idx} className="border-t">
                          <td className="py-2">{new Date(a.date).toLocaleDateString()}</td>
                          <td className="py-2">{a.total_rooms}</td>
                          <td className="py-2">{a.booked_rooms}</td>
                          <td className="py-2">{a.total_rooms - a.booked_rooms}</td>
                          <td className="py-2 text-xs text-gray-500">{a.note || ''}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Occupancy Section */}
<div className="mt-6">
  <button
    onClick={() => setShowOccupancy(!showOccupancy)}
    className="bg-brand-primary text-white px-4 py-2 rounded-lg hover:bg-brand-dark transition"
  >
    {showOccupancy ? 'Hide Occupancy' : 'Show Occupancy & Check‑in/Out'}
  </button>

  {showOccupancy && (
    <div className="mt-4 overflow-x-auto">
      <h3 className="font-semibold mb-2">Today's Occupancy</h3>
      <table className="min-w-full">
        <thead>
          <tr>
            <th className="text-left text-sm font-medium text-gray-500">Date</th>
            <th className="text-left text-sm font-medium text-gray-500">Booked Rooms</th>
            <th className="text-left text-sm font-medium text-gray-500">Actions</th>
          </tr>
        </thead>
        <tbody>
          {availability.map((a, idx) => (
            <tr key={idx} className="border-t">
              <td className="py-2">{new Date(a.date).toLocaleDateString()}</td>
              <td className="py-2">{a.booked_rooms} / {a.total_rooms}</td>
              <td className="py-2">
                <button
                  onClick={() => loadBookingsForDate(a.date)}
                  className="text-blue-600 hover:underline text-sm"
                >
                  View Bookings
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {bookingsForDate.length > 0 && (
        <div className="mt-4">
          <h3 className="font-semibold mb-2">Bookings on {selectedDate}</h3>
          <table className="min-w-full">
            <thead>
              <tr>
                <th className="text-left text-sm font-medium text-gray-500">Order ID</th>
                <th className="text-left text-sm font-medium text-gray-500">Customer</th>
                <th className="text-left text-sm font-medium text-gray-500">Room Type</th>
                <th className="text-left text-sm font-medium text-gray-500">Dates</th>
                <th className="text-left text-sm font-medium text-gray-500">Status</th>
                <th className="text-left text-sm font-medium text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody>
              {bookingsForDate.map(b => (
                <tr key={b.id} className="border-t">
                  <td className="py-2">{b.order_id}</td>
                  <td className="py-2">{b.customer_name}</td>
                  <td className="py-2">{b.type_name}</td>
                  <td className="py-2">{new Date(b.check_in).toLocaleDateString()} → {new Date(b.check_out).toLocaleDateString()}</td>
                  <td className="py-2">{b.status}</td>
                  <td className="py-2">
                    {b.status === 'confirmed' && (
                      <button onClick={() => handleCheckIn(b.id)} className="text-green-600 hover:underline mr-2">Check‑in</button>
                    )}
                    {b.status === 'checked_in' && (
                      <button onClick={() => handleCheckOut(b.id)} className="text-red-600 hover:underline">Check‑out</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )}
</div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </AdminLayout>
  );
}