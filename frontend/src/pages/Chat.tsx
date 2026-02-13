import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import Sidebar from '../components/Sidebar';
import ChatArea from '../components/ChatArea';
import CreateGroupModal from '../components/CreateGroupModal';
import AddMemberModal from '../components/AddMemberModal';
import InviteMemberModal from '../components/InviteMemberModal';
import type { Group } from '../types';

const Chat = () => {
  const { user } = useAuth();
  const [groups, setGroups] = useState<Group[]>([]);
  const [activeGroup, setActiveGroup] = useState<Group | null>(null);
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [showAddMember, setShowAddMember] = useState(false);
  const [showInviteMember, setShowInviteMember] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const fetchGroups = async () => {
    try {
      const res = await api.get('/groups');
      setGroups(res.data);
    } catch (err) {
      console.error('Failed to fetch groups:', err);
    }
  };

  useEffect(() => {
    fetchGroups();
  }, []);

  const handleGroupCreated = (newGroup: Group) => {
    setGroups((prev) => [newGroup, ...prev]);
    setActiveGroup(newGroup);
    setShowCreateGroup(false);
  };

  const handleMemberAdded = () => {
    setShowAddMember(false);
  };

  return (
    <div className="h-screen flex bg-gray-900 text-white">
      {/* Sidebar */}
      <Sidebar
        groups={groups}
        activeGroup={activeGroup}
        onSelectGroup={setActiveGroup}
        onCreateGroup={() => setShowCreateGroup(true)}
        onInviteMember={() => setShowInviteMember(true)}
        isAdmin={user?.role === 'ADMIN'}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
      />

      {/* Main Chat Area */}
      <ChatArea
        activeGroup={activeGroup}
        onAddMember={() => setShowAddMember(true)}
        isAdmin={user?.role === 'ADMIN'}
        onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
        sidebarOpen={sidebarOpen}
      />

      {/* Modals */}
      {showCreateGroup && (
        <CreateGroupModal
          onClose={() => setShowCreateGroup(false)}
          onCreated={handleGroupCreated}
        />
      )}

      {showAddMember && activeGroup && (
        <AddMemberModal
          group={activeGroup}
          onClose={() => setShowAddMember(false)}
          onAdded={handleMemberAdded}
        />
      )}

      {showInviteMember && (
        <InviteMemberModal
          onClose={() => setShowInviteMember(false)}
        />
      )}
    </div>
  );
};

export default Chat;
