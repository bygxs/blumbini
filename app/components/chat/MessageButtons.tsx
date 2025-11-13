"use client";

interface MessageButtonsProps {
  message: string;
  sessionId: string | null;
  userId: string | null;
}

export default function MessageButtons({ message, sessionId, userId }: MessageButtonsProps) {
  const handleRate = async (ratingType: string) => {
    if (!sessionId || !userId) return;
    
    await fetch('/api/rate-message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        sessionId,
        messageContent: message.slice(0, 500),
        ratingType
      })
    });
  };

  return (
    <div className="flex gap-2 mt-2 justify-end">
      <button 
        onClick={() => handleRate('save')}
        className="px-2 py-1 text-xs bg-green-500 rounded hover:bg-green-600 transition-colors"
        title="Save this"
      >
        💾 Save
      </button>
      <button 
        onClick={() => handleRate('remind')}
        className="px-2 py-1 text-xs bg-yellow-500 rounded hover:bg-yellow-600 transition-colors"
        title="Remind me later"
      >
        ⏰ Remind
      </button>
      <button 
        onClick={() => handleRate('important')}
        className="px-2 py-1 text-xs bg-blue-500 rounded hover:bg-blue-600 transition-colors"
        title="This is important"
      >
        👍 Important
      </button>
      <button 
        onClick={() => handleRate('code')}
        className="px-2 py-1 text-xs bg-purple-500 rounded hover:bg-purple-600 transition-colors"
        title="Code reference"
      >
        {'</>'} Code
      </button>
    </div>
  );
}