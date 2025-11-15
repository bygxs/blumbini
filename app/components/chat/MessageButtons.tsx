"use client";

import {
  BookmarkIcon,
  ClockIcon,
  StarIcon,
  CodeBracketIcon,
} from "@heroicons/react/24/outline";

interface MessageButtonsProps {
  message: string;
  sessionId: string | null;
  userId: string | null;
}

export default function MessageButtons({
  message,
  sessionId,
  userId,
}: MessageButtonsProps) {
  const handleRate = async (ratingType: string) => {
    if (!sessionId || !userId) return;

    await fetch("/api/rate-message", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId,
        sessionId,
        messageContent: message.slice(0, 500),
        ratingType,
      }),
    });
  };

  return (
    <div className="flex gap-3 mt-3 justify-end">
      <button
        onClick={() => handleRate("save")}
        className="p-1 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors"
        title="Save this"
      >
        <BookmarkIcon className="h-4 w-4" />
      </button>
      <button
        onClick={() => handleRate("remind")}
        className="p-1 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors"
        title="Remind me later"
      >
        <ClockIcon className="h-4 w-4" />
      </button>
      <button
        onClick={() => handleRate("important")}
        className="p-1 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors"
        title="This is important"
      >
        <StarIcon className="h-4 w-4" />
      </button>
      <button
        onClick={() => handleRate("code")}
        className="p-1 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors"
        title="Code reference"
      >
        <CodeBracketIcon className="h-4 w-4" />
      </button>
    </div>
  );
}
