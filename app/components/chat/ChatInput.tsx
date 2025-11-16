"use client";
import { useRef } from "react";

interface ChatInputProps {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  isGenerating: boolean;
  onStopGeneration: () => void;
  disabled?: boolean;
}

export default function ChatInput({
  value,
  onChange,
  onSend,
  isGenerating,
  onStopGeneration,
  disabled = false
}: ChatInputProps) {
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSend();
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    onChange(value);
    e.target.style.height = "auto";
    e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px";
  };

  return (
    <div className="max-w-4xl mx-auto flex gap-2">
      <textarea
        ref={inputRef}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        placeholder="Ask about code..."
        className="flex-1 p-3 lg:p-4 border rounded-xl bg-gray-50 dark:bg-gray-700 text-sm focus:outline-none focus:ring-2 focus:ring-gray-500 resize-none min-h-12 max-h-32"
        rows={1}
        disabled={disabled}
      />
      <button
        onClick={isGenerating ? onStopGeneration : onSend}
        disabled={!value.trim() && !isGenerating}
        className="px-4 lg:px-6 py-3 lg:py-4 bg-gray-800 dark:bg-gray-900 hover:bg-gray-700 dark:hover:bg-gray-800 active:bg-gray-900 dark:active:bg-black text-white rounded-xl font-bold flex items-center gap-2 text-sm lg:text-base shadow-lg hover:shadow-xl transition-all duration-200"
      >
        {isGenerating ? "Stop" : "Send"}
      </button>
    </div>
  );
}