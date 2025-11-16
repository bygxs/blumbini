"use client";
import { ChevronDownIcon } from "@heroicons/react/24/outline";
import { useRef, useState } from "react";

const MODELS: any[] = [/* your models array */];
const PERSONALITIES: any[] = [/* your personalities array */];

interface AISettingsProps {
  selectedModel: string;
  selectedPersonality: string;
  onModelChange: (modelId: string) => void;
  onPersonalityChange: (personalityId: string) => void;
}

export default function AISettings({
  selectedModel,
  selectedPersonality,
  onModelChange,
  onPersonalityChange
}: AISettingsProps) {
  const [modelOpen, setModelOpen] = useState(false);
  const [personalityOpen, setPersonalityOpen] = useState(false);
  const modelDropdownRef = useRef<HTMLDivElement>(null);
  const personalityDropdownRef = useRef<HTMLDivElement>(null);

  // Your existing click-outside logic here...
  // Your existing changeModel/changePersonality logic here...

  return (
    <div className="flex gap-2 lg:gap-2 items-center">
      {/* Model Dropdown - your existing JSX */}
      <div className="relative" ref={modelDropdownRef}>
        <button
          onClick={() => setModelOpen(!modelOpen)}
          className="flex items-center gap-1 px-3 py-2 text-sm border rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 bg-white dark:bg-gray-800 shadow-sm"
        >
          <span className="hidden sm:inline">Model</span>
          <span className="sm:hidden">AI Models</span>
          <ChevronDownIcon className="h-4 w-4" />
        </button>
        {modelOpen && (
          <div className="absolute right-0 mt-1 w-56 bg-white dark:bg-gray-800 border rounded-lg shadow-lg z-50 max-h-60 overflow-y-auto">
            {MODELS.map((m) => (
              <button
                key={m.id}
                onClick={() => {
                  onModelChange(m.id);
                  setModelOpen(false);
                }}
                className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 ${
                  selectedModel === m.id
                    ? "bg-purple-100 dark:bg-purple-900"
                    : ""
                }`}
              >
                {m.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Personality Dropdown - your existing JSX */}
      <div className="relative" ref={personalityDropdownRef}>
        <button
          onClick={() => setPersonalityOpen(!personalityOpen)}
          className="flex items-center gap-1 px-3 py-2 text-sm border rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 bg-white dark:bg-gray-800 shadow-sm"
        >
          <span className="font-semibold">
            {PERSONALITIES.find((p) => p.id === selectedPersonality)?.name || "Personality"}
          </span>
          <ChevronDownIcon className="h-4 w-4" />
        </button>
        {personalityOpen && (
          <div className="absolute right-0 mt-1 w-48 bg-white dark:bg-gray-800 border rounded-lg shadow-lg z-50">
            {PERSONALITIES.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  onPersonalityChange(p.id);
                  setPersonalityOpen(false);
                }}
                className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 ${
                  selectedPersonality === p.id
                    ? "bg-purple-100 dark:bg-purple-900"
                    : ""
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}