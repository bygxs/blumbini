"use client";
import { TrashIcon } from "@heroicons/react/24/outline";

// Add this type definition
type Session = {
  id: string;
  title: string;
  created_at: string;
  model: string;
  personality: string;
};

interface SidebarProps {
  sessions: Session[];
  currentSession: string | null;
  onNewChat: () => void;
  onSelectChat: (sessionId: string, userId: string) => void;
  onDeleteChat: (sessionId: string) => void;
  onEditInstructions: () => void;
  onForceSummary: () => void;
  editing: boolean;
}

export default function Sidebar({
  sessions,
  currentSession,
  onNewChat,
  onSelectChat,
  onDeleteChat,
  onEditInstructions,
  onForceSummary,
  editing
}: SidebarProps) {
  return (
    <div className="fixed lg:static inset-y-0 left-0 z-40 w-64 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 flex flex-col">
      <div className="p-4 border-b">
        <button
          onClick={onNewChat}
          className="w-full px-4 py-2 bg-gray-800 dark:bg-gray-900 text-white rounded-xl font-medium text-sm hover:bg-gray-700 dark:hover:bg-gray-800"
        >
          + New Chat
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {sessions.map((s) => (
          <div key={s.id} className="group flex items-center justify-between">
            <button
              onClick={() => onSelectChat(s.id, "")}
              className={`flex-1 text-left p-2 rounded-lg text-sm truncate ${
                currentSession === s.id
                  ? "bg-purple-100 dark:bg-purple-900"
                  : "hover:bg-gray-100 dark:hover:bg-gray-700"
              }`}
            >
              {s.title}
            </button>
            <button
              onClick={() => {
                if (window.confirm("Are you sure you want to permanently delete this chat? This action cannot be undone.")) {
                  onDeleteChat(s.id);
                }
              }}
              className="opacity-0 group-hover:opacity-100 ml-2 text-red-500"
              title="Permanently delete chat"
            >
              <TrashIcon className="h-5 w-5" />
            </button>
          </div>
        ))}
      </div>
      <div className="p-4 border-t space-y-2">
        <button
          onClick={onEditInstructions}
          className="w-full px-3 py-2 text-sm border rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
        >
          {editing ? "Cancel" : "Edit AI"}
        </button>
        <button
          onClick={onForceSummary}
          className="w-full px-3 py-2 bg-gray-800 dark:bg-gray-900 text-white rounded-lg font-medium hover:bg-gray-700 dark:hover:bg-gray-800"
        >
          Force Summary
        </button>
      </div>
    </div>
  );
}