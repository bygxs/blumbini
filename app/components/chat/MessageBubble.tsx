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
        <div className="max-w-2xl w-full md:w-4/5 bg-blue-600 text-white p-4 rounded-2xl shadow-sm">
          {message.content}
          <MessageButtons
            message={message.content}
            sessionId={sessionId}
            userId={userId}
          />
        </div>
      ) : (
        <div className="max-w-2xl w-full md:w-4/5 bg-gradient-to-r from-purple-500 to-pink-500 text-white p-5 rounded-2xl shadow-lg font-medium">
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
                    className="bg-gray-800 px-1.5 py-0.5 rounded text-sm"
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
