import { Hash, Plus, LogOut, UserPlus, X, MessageSquare } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { Group } from '../types';

interface SidebarProps {
  groups: Group[];
  activeGroup: Group | null;
  onSelectGroup: (group: Group) => void;
  onCreateGroup: () => void;
  onInviteMember: () => void;
  isAdmin: boolean;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
}

const Sidebar = ({
  groups,
  activeGroup,
  onSelectGroup,
  onCreateGroup,
  onInviteMember,
  isAdmin,
  sidebarOpen,
  onToggleSidebar,
}: SidebarProps) => {
  const { user, logout } = useAuth();

  return (
    <>
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-20 md:hidden"
          onClick={onToggleSidebar}
        />
      )}

      <aside
        className={`
          fixed md:relative z-30 h-full
          w-64 bg-gray-800 border-r border-gray-700 flex flex-col
          transform transition-transform duration-200 ease-in-out
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0 md:w-0 md:overflow-hidden md:border-0'}
        `}
      >
        {/* Header */}
        <div className="p-4 border-b border-gray-700">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-indigo-400" />
              <h1 className="font-bold text-lg">Messenger</h1>
            </div>
            <button onClick={onToggleSidebar} className="md:hidden text-gray-400 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="mt-2 text-xs text-gray-400 truncate">
            {user?.name} · <span className="text-indigo-400">{user?.role}</span>
          </div>
        </div>

        {/* Groups */}
        <div className="flex-1 overflow-y-auto">
          <div className="p-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Channels</span>
            {isAdmin && (
              <button
                onClick={onCreateGroup}
                className="text-gray-400 hover:text-white transition-colors"
                title="Create Channel"
              >
                <Plus className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="space-y-0.5 px-2">
            {groups.length === 0 ? (
              <p className="text-gray-500 text-sm px-2 py-4 text-center">No channels yet</p>
            ) : (
              groups.map((group) => (
                <button
                  key={group._id}
                  onClick={() => onSelectGroup(group)}
                  className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-sm transition-colors ${
                    activeGroup?._id === group._id
                      ? 'bg-indigo-600/30 text-white'
                      : 'text-gray-300 hover:bg-gray-700/50 hover:text-white'
                  }`}
                >
                  <Hash className="w-4 h-4 flex-shrink-0 text-gray-500" />
                  <span className="truncate">{group.name}</span>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Bottom actions */}
        <div className="p-3 border-t border-gray-700 space-y-1">
          {isAdmin && (
            <button
              onClick={onInviteMember}
              className="w-full flex items-center gap-2 px-2 py-1.5 text-sm text-gray-300 hover:bg-gray-700/50 hover:text-white rounded transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              Invite Member
            </button>
          )}
          <button
            onClick={logout}
            className="w-full flex items-center gap-2 px-2 py-1.5 text-sm text-gray-300 hover:bg-gray-700/50 hover:text-red-400 rounded transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
