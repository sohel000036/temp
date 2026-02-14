"use client";

import React, { useEffect, useRef, useState } from "react";

type Message = {
  id: string;
  role: "user" | "ai";
  content: string;
};

type UserRole = "guest" | "customer" | "admin";

type LoggedInUser = {
  userId: string;
  role: UserRole;
};

type ChatHistoryItem = {
  role: "user" | "ai";
  content: string;
};

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isVerified, setIsVerified] = useState(false);

  const [loginUserId, setLoginUserId] = useState("");
  const [authUser, setAuthUser] = useState<LoggedInUser | null>(null);
  const [loginError, setLoginError] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const handleLogin = async () => {
    const userId = loginUserId.trim();
    if (!userId) {
      setLoginError("Enter user ID");
      return;
    }

    setIsLoggingIn(true);
    setLoginError("");

    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ userId }),
      });

      const data = await response.json();

      if (!response.ok) {
        setAuthUser(null);
        setIsVerified(false);
        setLoginError(data.error || "Wrong credentials");
        return;
      }

      setAuthUser(data.user as LoggedInUser);
      setIsVerified(true);
      setLoginError("");
    } catch (error) {
      console.error("Login error:", error);
      setAuthUser(null);
      setIsVerified(false);
      setLoginError("Login failed");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = () => {
    setAuthUser(null);
    setIsVerified(false);
    setLoginError("");
  };

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: input,
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      const history: ChatHistoryItem[] = [...messages, userMessage]
        .slice(-20)
        .map((msg) => ({
          role: msg.role,
          content: msg.content,
        }));

      const response = await fetch("/api/agent-chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: userMessage.content,
          history,
          userRole: authUser?.role ?? "guest",
          userId: authUser?.userId ?? null,
        }),
      });

      if (!response.ok) {
        throw new Error("Network response was not ok");
      }

      const data = await response.json();

      if (data.state) {
        setIsVerified(Boolean(data.state.isTransactionVerified));
      }

      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "ai",
        content: data.reply || "No response from agent.",
      };

      setMessages((prev) => [...prev, aiMessage]);
    } catch (error) {
      console.error("Error sending message:", error);
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "ai",
        content: "Sorry, something went wrong. Please check the console.",
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="chat-container">
      <header className="chat-header">
        <div>
          <h1 style={{ fontSize: "1.25rem", fontWeight: "bold" }}>Slnko AI Assistant</h1>
          <p style={{ fontSize: "0.75rem", color: "#94a3b8" }}>Multi-Agent System</p>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <input
              value={loginUserId}
              onChange={(e) => setLoginUserId(e.target.value)}
              placeholder="customer-001"
              style={{ background: "#1e293b", color: "white", padding: "6px 8px", borderRadius: 4 }}
            />
            <button onClick={handleLogin} disabled={isLoggingIn} className="send-button">
              {isLoggingIn ? "..." : "Login"}
            </button>
            <button onClick={handleLogout} className="send-button" style={{ background: "#374151" }}>
              Logout
            </button>
          </div>
          <div style={{ marginTop: 6, fontSize: 12, color: "#cbd5e1" }}>
            {authUser ? `Logged in: ${authUser.userId} (${authUser.role})` : "Not logged in (Guest)"}
          </div>
          {loginError ? <div style={{ marginTop: 4, fontSize: 12, color: "#fca5a5" }}>{loginError}</div> : null}
          <div style={{ marginTop: 5 }}>
            <span className={`status-badge ${isVerified ? "verified" : "unverified"}`}>
              {isVerified ? "Verified" : "Unverified"}
            </span>
          </div>
        </div>
      </header>

      <div className="messages-area">
        {messages.map((msg) => (
          <div key={msg.id} className={`message-bubble ${msg.role === "user" ? "user-message" : "ai-message"}`}>
            {msg.content}
          </div>
        ))}
        {isLoading && (
          <div className="message-bubble ai-message" style={{ opacity: 0.7 }}>
            ... answering your question
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="input-area">
        <input
          className="chat-input"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSend()}
          placeholder="Type your message..."
        />
        <button className="send-button" onClick={handleSend} disabled={isLoading}>
          {isLoading ? "..." : "Send"}
        </button>
      </div>
    </div>
  );
}
