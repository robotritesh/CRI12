import React, { useState, useEffect } from 'react';
import { UserPlus, Mail, Lock, User, Edit, Trash2, Eye, EyeOff, Phone, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import systemLogger from '../utils/logger';
import * as XLSX from 'xlsx';
import '../pages/Contacts.css';
import Pagination from '../components/Pagination';

const initialUsers = [];

const Users = () => {
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [recordsPerPage, setRecordsPerPage] = useState(10);

  useEffect(() => {
    fetch('/api/users?t=' + Date.now(), { cache: 'no-store' })
      .then(res => res.json())
      .then(data => {
        setUsers(data);
        setIsLoaded(true);
      })
      .catch(err => {
        console.error('Failed to fetch users:', err);
        // CRITICAL: Do not set isLoaded(true) on error, otherwise the empty state will wipe the database!
      });
  }, []);

  useEffect(() => {
    if (isLoaded) {
      fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(users)
      }).then(() => {
        window.dispatchEvent(new Event('usersUpdated'));
      }).catch(err => console.error('Failed to save users:', err));
    }
  }, [users, isLoaded]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editFormData, setEditFormData] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  
  // Form state
  const [formData, setFormData] = useState({
    username: '',
    number: '',
    status: 'Business Associate',
    password: '',
    extension: '',
    sipPassword: ''
  });

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleCreateUser = (e) => {
    e.preventDefault();

    // Check if username already exists
    if (users.some(u => u.number.toLowerCase() === formData.number.toLowerCase())) {
      alert("Error: This Username is already taken! Please choose another one.");
      return;
    }

    // Check if extension is already assigned to someone else
    if (formData.extension && users.some(u => u.extension === formData.extension)) {
      alert(`Error: Extension ${formData.extension} is already assigned to another user! Every user must have a unique extension.`);
      return;
    }

    const newUser = {
      id: Date.now(),
      ...formData
    };
    setUsers([...users, newUser]);
    systemLogger.log('CREATE_USER', 'Admin', `Created new user account: ${newUser.username} (Ext: ${newUser.extension || 'None'})`);
    setShowForm(false);
    setFormData({ username: '', number: '', status: 'Business Associate', password: '', extension: '', sipPassword: '' });
  };

  const handleDelete = async (id) => {
    const userToDelete = users.find(u => u.id === id);
    if (!userToDelete) return;

    if (window.confirm(`Are you sure you want to delete this user? All data related to ${userToDelete.username} (leads and call logs) will be automatically exported and downloaded before deletion.`)) {
      try {
        // Fetch contacts & calls to export
        const [contactsRes, callsRes] = await Promise.all([
          fetch('/api/contacts'),
          fetch('/api/calls')
        ]);
        const contacts = await contactsRes.json();
        const calls = await callsRes.json();

        // Filter data for the deleted user (checking both username and name, case-insensitively)
        const targetUsername = (userToDelete.number || '').toLowerCase();
        const targetName = (userToDelete.username || '').toLowerCase();

        const userContacts = contacts.filter(c => {
          const assigned = (c.assignedTo || '').toLowerCase();
          return assigned === targetUsername || assigned === targetName;
        });

        const userCalls = calls.filter(c => {
          const agent = (c.agent || '').toLowerCase();
          return agent === targetUsername || agent === targetName;
        });

        // Generate Excel file
        const wb = XLSX.utils.book_new();

        // 1. Profile Sheet
        const profileData = [{
          'Name': userToDelete.username,
          'Username': userToDelete.number,
          'SIP Extension': userToDelete.extension,
          'Role/Status': userToDelete.status,
          'Deleted At': new Date().toLocaleString()
        }];
        const profileWs = XLSX.utils.json_to_sheet(profileData);
        XLSX.utils.book_append_sheet(wb, profileWs, "Profile");

        // 2. Contacts/Leads Sheet
        if (userContacts.length > 0) {
          const contactsExport = userContacts.map(c => ({
            'Name': c.name || '',
            'Phone': c.phone || '',
            'Status': c.status || '',
            'Notes': c.notes || '',
            'Pool': c.pool || '',
            'Last Contacted': c.lastContacted || '',
            'Created At': c.createdAt || c.timestamp || ''
          }));
          const contactsWs = XLSX.utils.json_to_sheet(contactsExport);
          XLSX.utils.book_append_sheet(wb, contactsWs, "Leads");
        } else {
          const emptyWs = XLSX.utils.json_to_sheet([{'Info': 'No leads assigned to this user.'}]);
          XLSX.utils.book_append_sheet(wb, emptyWs, "Leads");
        }

        // 3. Call Records Sheet
        if (userCalls.length > 0) {
          const callsExport = userCalls.map(c => ({
            'Call ID': c.id || '',
            'Name': c.name || '',
            'Phone': c.phone || '',
            'Type': c.type || '',
            'Duration': c.duration || '',
            'Location': c.location || '',
            'Description': c.description || '',
            'Timestamp': c.timestamp || '',
            'Recording File': c.recordingFile || ''
          }));
          const callsWs = XLSX.utils.json_to_sheet(callsExport);
          XLSX.utils.book_append_sheet(wb, callsWs, "Calls");
        } else {
          const emptyWs = XLSX.utils.json_to_sheet([{'Info': 'No call logs found for this user.'}]);
          XLSX.utils.book_append_sheet(wb, emptyWs, "Calls");
        }

        // Download Excel
        const fileName = `Backup_${userToDelete.username.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.xlsx`;
        XLSX.writeFile(wb, fileName);

        // Finally, delete the user
        setUsers(users.filter(u => u.id !== id));
        systemLogger.log('DELETE_USER', 'Admin', `Deleted user account: ${userToDelete.username}. Auto-exported ${userContacts.length} leads and ${userCalls.length} call logs.`);

      } catch (err) {
        console.error('Failed to auto-export user data:', err);
        alert('Failed to export user data. Deletion cancelled.');
      }
    }
  };

  const handleEditClick = (user) => {
    setEditingId(user.id);
    setEditFormData(user);
  };

  const handleSaveEdit = () => {
    if (editFormData.extension && users.some(u => u.id !== editingId && u.extension === editFormData.extension)) {
      alert(`Extension ${editFormData.extension} is already taken by another user.`);
      return;
    }
    setUsers(users.map(u => u.id === editingId ? editFormData : u));
    systemLogger.log('EDIT_USER', 'Admin', `Modified user account: ${editFormData.username}`);
    setEditingId(null);
  };

  const totalUsers = users.length;
  const startIndex = (currentPage - 1) * recordsPerPage;
  const endIndex = Math.min(startIndex + recordsPerPage, totalUsers);
  const currentUsers = users.slice(startIndex, endIndex);

  return (
    <div className="users-page">
      {!showForm ? (
        <div className="page-header" style={{ marginBottom: '32px', display: 'flex', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <h1 style={{ margin: 0 }}>User Management</h1>
          </div>
          <button className="btn-primary" onClick={() => setShowForm(true)}>
            <UserPlus size={18} style={{ marginRight: '8px' }} />
            <span>Create User Account</span>
          </button>
        </div>
      ) : (
        <div className="page-header" style={{ marginBottom: '32px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <h1 style={{ margin: 0 }}>Create User</h1>
          </div>
          <button className="btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
        </div>
      )}

      {showForm ? (
        <div className="card form-container">
          <form onSubmit={handleCreateUser} className="create-user-form">
            <div className="form-grid">
              <div className="form-group">
                <label>NAME</label>
              <div className="input-with-icon">
                <User size={18} className="input-icon" />
                <input 
                  type="text" 
                  name="username" 
                  required 
                  value={formData.username}
                  onChange={handleInputChange}
                  placeholder="Enter name" 
                />
              </div>
            </div>
            
            <div className="form-group">
              <label>Username</label>
              <div className="input-with-icon">
                <User size={18} className="input-icon" />
                <input 
                  type="text" 
                  name="number" 
                  required 
                  value={formData.number}
                  onChange={handleInputChange}
                  placeholder="Enter username" 
                />
              </div>
            </div>

            <div className="form-group">
              <label>Status</label>
              <select 
                name="status" 
                value={formData.status} 
                onChange={handleInputChange} 
                className="form-input"
              >
                <option value="Admin">Admin</option>
                <option value="HR">HR</option>
                <option value="Manager">Manager</option>
                <option value="Assistant Manager">Assistant Manager</option>
                <option value="Jr. Assistant Manager">Jr. Assistant Manager</option>
                <option value="Team Leader">Team Leader</option>
                <option value="Business Associate">Business Associate</option>
              </select>
            </div>

            <div className="form-group">
              <label>SIP Extension</label>
              <div className="input-with-icon">
                <Phone size={18} className="input-icon" />
                <input 
                  type="text" 
                  name="extension" 
                  value={formData.extension}
                  onChange={handleInputChange}
                  placeholder="e.g. 3002" 
                />
              </div>
            </div>

            <div className="form-group">
              <label>Password</label>
              <div className="input-with-icon" style={{ position: 'relative' }}>
                <Lock size={18} className="input-icon" />
                <input 
                  type={showPassword ? "text" : "password"} 
                  name="password" 
                  required 
                  value={formData.password}
                  onChange={handleInputChange}
                  placeholder="Enter password" 
                  style={{ paddingRight: '40px' }}
                />
                <button 
                  type="button"
                  className="toggle-password"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: 0 }}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
            </div> {/* Closes form-grid */}
            <div className="form-actions" style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', marginTop: '16px' }}>
              <button type="submit" className="btn-primary" style={{ minWidth: '150px' }}>
                Create Account
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="card table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>NAME</th>
                <th>Username</th>
                <th>Extension</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {currentUsers.length === 0 ? (
                <tr>
                  <td colSpan="5" style={{ textAlign: 'center', padding: '48px', color: 'var(--text-secondary)' }}>
                    No users found. Click "Create User Account" to add a staff member.
                  </td>
                </tr>
              ) : currentUsers.map(user => (
                <tr key={user.id}>
                  <td>
                    {editingId === user.id ? (
                      <input 
                        className="edit-input"
                        value={editFormData.username} 
                        onChange={e => setEditFormData({...editFormData, username: e.target.value})}
                      />
                    ) : (
                      <div className="contact-name">
                        <div className="contact-avatar">{user.username.charAt(0).toUpperCase()}</div>
                        <span>{user.username}</span>
                      </div>
                    )}
                  </td>
                  <td>
                    {editingId === user.id ? (
                      <div className="edit-inputs-group">
                        <input 
                          className="edit-input"
                          placeholder="Username"
                          value={editFormData.number} 
                          onChange={e => setEditFormData({...editFormData, number: e.target.value})}
                        />
                        <input 
                          className="edit-input"
                          placeholder="CRM Password"
                          type="text"
                          value={editFormData.password || ''} 
                          onChange={e => setEditFormData({...editFormData, password: e.target.value})}
                        />
                      </div>
                    ) : user.number}
                  </td>
                  <td>
                    {editingId === user.id ? (
                      <div className="edit-inputs-group">
                        <input 
                          className="edit-input"
                          placeholder="Extension"
                          value={editFormData.extension} 
                          onChange={e => setEditFormData({...editFormData, extension: e.target.value})}
                        />
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <span>{user.extension}</span>
                      </div>
                    )}
                  </td>
                  <td>
                    {editingId === user.id ? (
                      <select 
                        className="edit-input"
                        value={editFormData.status}
                        onChange={e => setEditFormData({...editFormData, status: e.target.value})}
                      >
                        <option value="Manager">Manager</option>
                        <option value="Team Leader">Team Leader</option>
                        <option value="Business Associate">Business Associate</option>
                      </select>
                    ) : (
                      <span>{user.status}</span>
                    )}
                  </td>
                  <td>
                    {editingId === user.id ? (
                      <div className="action-buttons">
                        <button className="btn-save" onClick={handleSaveEdit}>Save</button>
                        <button className="btn-cancel" onClick={() => setEditingId(null)}>Cancel</button>
                      </div>
                    ) : (
                      <div className="action-buttons-group">
                        <button className="icon-btn edit-icon" title="Edit" onClick={() => handleEditClick(user)}>
                          <Edit size={18} />
                        </button>
                        <button className="icon-btn delete-icon" title="Delete" onClick={() => handleDelete(user.id)}>
                          <Trash2 size={18} />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination
            totalRecords={totalUsers}
            recordsPerPage={recordsPerPage}
            currentPage={currentPage}
            onPageChange={setCurrentPage}
            onRecordsPerPageChange={setRecordsPerPage}
            pageSizeOptions={[10, 20, 50, 100, 1000000]}
          />
        </div>
      )}
    </div>
  );
};

export default Users;
