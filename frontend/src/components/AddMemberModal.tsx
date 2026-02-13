import { useState, useEffect } from 'react';
import api from '../services/api';
import type { Group, OrgUser } from '../types';
import { X, UserPlus, Check } from 'lucide-react';

interface AddMemberModalProps {
  group: Group;
  onClose: () => void;
  onAdded: () => void;
}

const AddMemberModal = ({ group, onClose, onAdded }: AddMemberModalProps) => {
  const [users, setUsers] = useState<OrgUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [successId, setSuccessId] = useState<string | null>(null);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const res = await api.get('/groups/users/org');
        setUsers(res.data);
      } catch (err) {
        setError('Failed to load users');
      } finally {
        setLoading(false);
      }
    };
    fetchUsers();
  }, []);

  const addMember = async (userId: string) => {
    setAddingId(userId);
    setError('');
    try {
      await api.post(`/groups/${group._id}/members`, { userId });
      setSuccessId(userId);
      // Add to local group members list
      group.members.push(userId);
      onAdded();
      setTimeout(() => setSuccessId(null), 2000);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to add member');
    } finally {
      setAddingId(null);
    }
  };

  // Filter out users already in the group
  const availableUsers = users.filter((u) => !group.members.includes(u._id));

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-gray-800 rounded-lg w-full max-w-md max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-gray-700 flex-shrink-0">
          <h2 className="text-lg font-semibold">Add Member to #{group.name}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 p-4">
          {error && (
            <div className="bg-red-500/10 border border-red-500/50 text-red-400 px-3 py-2 rounded text-sm mb-3">
              {error}
            </div>
          )}

          {loading ? (
            <p className="text-gray-500 text-center py-8">Loading users...</p>
          ) : availableUsers.length === 0 ? (
            <p className="text-gray-500 text-center py-8">All organization members have been added</p>
          ) : (
            <div className="space-y-2">
              {availableUsers.map((u) => (
                <div
                  key={u._id}
                  className="flex items-center justify-between bg-gray-700/50 px-3 py-2 rounded-lg"
                >
                  <div>
                    <p className="text-sm font-medium">{u.name}</p>
                    <p className="text-xs text-gray-400">{u.email} · {u.role}</p>
                  </div>
                  <button
                    onClick={() => addMember(u._id)}
                    disabled={addingId === u._id || successId === u._id}
                    className="flex items-center gap-1 text-sm px-3 py-1 rounded bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                  >
                    {successId === u._id ? (
                      <Check className="w-4 h-4" />
                    ) : (
                      <>
                        <UserPlus className="w-4 h-4" />
                        {addingId === u._id ? '...' : 'Add'}
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-3 border-t border-gray-700 flex-shrink-0">
          <button
            onClick={onClose}
            className="w-full px-4 py-2 text-sm text-gray-300 hover:text-white hover:bg-gray-700/50 rounded-lg transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

export default AddMemberModal;
