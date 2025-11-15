"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import vscDarkPlus from "react-syntax-highlighter/dist/esm/styles/prism/vsc-dark-plus";
import MessageButtons from "../chat/MessageButtons";

interface MessageBubbleProps {
  message: { role: "user" | "assistant"; content: string };
  sessionId: string | null;
  userId: string | null;
}

export default function MessageBubble({
  message,
  sessionId,
  userId,
}: MessageBubbleProps) {
  const isUser = message.role === "user";

  return (
    <div className={isUser ? "flex justify-end" : "flex justify-start"}>
      {isUser ? (
        <div className="max-w-sm sm:max-w-lg lg:max-w-3xl w-full bg-gray-800 dark:bg-gray-900 text-white p-3 lg:p-4 rounded-2xl shadow-sm text-sm lg:text-base">
          {message.content}
        </div>
      ) : (
        <div className="max-w-[90%] mx-auto w-full text-gray-900 dark:text-white text-sm lg:text-base text-justify">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            rehypePlugins={[rehypeRaw]}
            components={{
              code({ className, children, ...props }) {
                const isInline = !className;
                const match = /language-(\w+)/.exec(className || "");
                const { ref, ...filteredProps } = props;
                return !isInline && match ? (
                  <SyntaxHighlighter
                    style={vscDarkPlus as any}
                    language={match[1] || "plaintext"}
                    PreTag="div"
                    {...filteredProps}
                  >
                    {String(children).replace(/\n$/, "")}
                  </SyntaxHighlighter>
                ) : (
                  <code
                    className="bg-gray-800 px-1.5 py-0.5 rounded text-xs lg:text-sm"
                    {...props}
                  >
                    {children}
                  </code>
                );
              },
            }}
          >
            {message.content}
          </ReactMarkdown>
          <MessageButtons
            message={message.content}
            sessionId={sessionId}
            userId={userId}
          />
        </div>
      )}
    </div>
  );
}
