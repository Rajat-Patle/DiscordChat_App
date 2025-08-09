import React, { useEffect, useRef, useState } from "react";
import { MdAttachFile, MdSend } from "react-icons/md";
import useChatContext from "../context/ChatContext";
import { useNavigate } from "react-router";
import SockJS from "sockjs-client";
import { Stomp } from "@stomp/stompjs";
import toast from "react-hot-toast";
import { baseURL } from "../config/AxiosHelper";
import { getMessagess } from "../services/RoomService";
import { timeAgo } from "../config/helper";
import userIcon from "../assets/user.png";

const ChatPage = () => {
  const {
    roomId,
    currentUser,
    connected,
    setConnected,
    setRoomId,
    setCurrentUser,
  } = useChatContext();

  const navigate = useNavigate();
  const chatBoxRef = useRef(null);

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [stompClient, setStompClient] = useState(null);
  const [userCount, setUserCount] = useState(0);

  // Redirect if not connected
  useEffect(() => {
    if (!connected) {
      navigate("/");
    }
  }, [connected, roomId, currentUser, navigate]);

  // Load chat history
  useEffect(() => {
    async function loadMessages() {
      try {
        const messages = await getMessagess(roomId);
        setMessages(messages);
      } catch (error) {
        console.error("Failed to load messages", error);
      }
    }
    if (connected) {
      loadMessages();
    }
  }, [connected, roomId]);

  // Auto scroll chat
  useEffect(() => {
    if (chatBoxRef.current) {
      chatBoxRef.current.scroll({
        top: chatBoxRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages]);

  // Connect WebSocket
  useEffect(() => {
    if (!connected) return;

    const sock = new SockJS(`${baseURL}/chat`);
    const client = Stomp.over(sock);

    client.connect({}, () => {
      setStompClient(client);
      toast.success("Connected");

      // Message listener
      client.subscribe(`/topic/room/${roomId}`, (message) => {
        const newMessage = JSON.parse(message.body);
        setMessages((prev) => [...prev, newMessage]);
      });

      // User count listener
      client.subscribe(`/topic/room/${roomId}/users`, (message) => {
        const count = JSON.parse(message.body);
        setUserCount(count);
      });
    });

    return () => {
      if (client) client.disconnect();
    };
  }, [connected, roomId]);

  // Send message
  const sendMessage = () => {
    if (stompClient && connected && input.trim()) {
      const message = {
        sender: currentUser,
        content: input,
        roomId: roomId,
      };

      stompClient.send(
        `/app/sendMessage/${roomId}`,
        {},
        JSON.stringify(message)
      );
      setInput("");
    }
  };

  // Logout
  const handleLogout = () => {
    if (stompClient) stompClient.disconnect();
    setConnected(false);
    setRoomId("");
    setCurrentUser("");
    navigate("/");
  };

  const avatarUrl = "https://avatar.iran.liara.run/public";

  return (
    <div className="bg-[#0d1117] h-screen flex flex-col">
      {/* Header */}
      <header className="w-full bg-[#161b22] flex justify-between items-center px-6 py-3 shadow-md">
        <h1 className="text-white text-lg font-semibold">
          Room: <span className="text-blue-400">#{roomId}</span>
        </h1>

        <h1 className="text-white text-lg font-semibold">
          User: <span className="text-green-500">{currentUser}</span>
        </h1>

        {/* User count icon */}
        <div className="flex items-center gap-2">
          <img src={userIcon} alt="User Icon" className="w-6 h-6" />
          <span className="text-white text-sm">{userCount}</span>
        </div>

        <button
          onClick={handleLogout}
          className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-md font-medium"
        >
          Leave Room
        </button>
      </header>

      {/* Chat messages */}
      <main ref={chatBoxRef} className="flex-1 overflow-auto px-6 py-4">
        {messages.map((message, index) => {
          const isCurrentUser = message.sender === currentUser;

          return (
            <div
              key={index}
              className={`flex mb-4 ${
                isCurrentUser ? "justify-end" : "justify-start"
              }`}
            >
              {!isCurrentUser && (
                <img
                  src={avatarUrl}
                  alt={message.sender}
                  className="w-10 h-10 rounded-full mr-2"
                />
              )}

              <div
                className={`p-3 rounded-lg max-w-sm ${
                  isCurrentUser
                    ? "bg-green-700 text-white"
                    : "bg-gray-800 text-white"
                }`}
              >
                <p className="text-sm font-bold">{message.sender}</p>
                <p className="text-base">{message.content}</p>
                <p className="text-xs text-gray-300">
                  {timeAgo(message.timeStamp)}
                </p>
              </div>

              {isCurrentUser && (
                <img
                  src={avatarUrl}
                  alt={message.sender}
                  className="w-10 h-10 rounded-full ml-2"
                />
              )}
            </div>
          );
        })}
      </main>

      {/* Input area */}
      <div className="bg-[#161b22] px-6 py-3 flex items-center gap-3">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && sendMessage()}
          type="text"
          placeholder="Type your message..."
          className="flex-1 bg-[#0d1117] text-white px-4 py-2 rounded-full border border-gray-600 focus:outline-none"
        />
        <button className="bg-gray-700 p-2 rounded-full text-white hover:bg-gray-600">
          <MdAttachFile size={20} />
        </button>
        <button
          onClick={sendMessage}
          className="bg-blue-600 p-2 rounded-full text-white hover:bg-blue-500"
        >
          <MdSend size={20} />
        </button>
      </div>
    </div>
  );
};

export default ChatPage;
