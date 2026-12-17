import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeft, MessageSquare, RefreshCw, Send, Wifi, WifiOff } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

type ChatItem = {
  id: number;
  user1_id: number;
  user2_id: number;
  listing_id?: number | null;
  listing?: { title?: string } | null;
  user1?: { name?: string; profile_photo?: string };
  user2?: { name?: string; profile_photo?: string };
  messages?: MessageItem[];
};

type MessageItem = {
  id: number;
  chat_id: number;
  sender_id: number;
  content: string;
  created_at: string;
  is_read?: boolean;
};

export const Chat: React.FC = () => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const requestedChatId = Number(searchParams.get('id') || 0);
  const [chats, setChats] = useState<ChatItem[]>([]);
  const [activeChat, setActiveChat] = useState<ChatItem | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [messageText, setMessageText] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [connection, setConnection] = useState<'connecting' | 'connected' | 'offline'>('offline');
  const [mobileChatView, setMobileChatView] = useState<'list' | 'chat'>('list');
  const socketRef = useRef<WebSocket | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const closeSocket = () => {
    if (socketRef.current) {
      socketRef.current.onclose = null;
      socketRef.current.close();
      socketRef.current = null;
    }
    setConnection('offline');
  };

  const selectChat = useCallback(async (chat: ChatItem) => {
    closeSocket();
    setError('');
    setActiveChat(chat);
    setMessages([]);
    setMobileChatView('chat');
    try {
      const details = await api.chats.getDetails(chat.id);
      setActiveChat(details);
      setMessages(Array.isArray(details.messages) ? details.messages : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load this conversation.');
      return;
    }

    try {
      setConnection('connecting');
      const socket = new WebSocket(api.chats.getWebSocketUrl(chat.id));
      socketRef.current = socket;
      socket.onopen = () => setConnection('connected');
      socket.onmessage = (event) => {
        try {
          const incoming = JSON.parse(event.data) as MessageItem;
          setMessages((current) => current.some((item) => item.id === incoming.id) ? current : [...current, incoming]);
        } catch {
          setError('Received an unreadable message from the chat server.');
        }
      };
      socket.onerror = () => setConnection('offline');
      socket.onclose = () => setConnection('offline');
    } catch {
      setConnection('offline');
    }
  }, []);

  const loadChats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await api.chats.getMyChats();
      const items = Array.isArray(result) ? result : [];
      setChats(items);
      const preferred = items.find((item: ChatItem) => item.id === requestedChatId) || items[0];
      if (preferred) await selectChat(preferred);
      else {
        closeSocket();
        setActiveChat(null);
        setMessages([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your conversations.');
    } finally {
      setLoading(false);
    }
  }, [requestedChatId, selectChat]);

  useEffect(() => {
    void loadChats();
    return () => {
      if (socketRef.current) socketRef.current.close();
    };
  }, [loadChats]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async (event: React.FormEvent) => {
    event.preventDefault();
    const content = messageText.trim();
    if (!content || !activeChat || sending) return;
    setSending(true);
    setError('');
    try {
      if (socketRef.current?.readyState === WebSocket.OPEN) {
        socketRef.current.send(JSON.stringify({ content }));
      } else {
        const saved = await api.chats.sendMessage(activeChat.id, { content });
        setMessages((current) => current.some((item) => item.id === saved.id) ? current : [...current, saved]);
      }
      setMessageText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Message could not be sent. Your text has been kept so you can retry.');
    } finally {
      setSending(false);
    }
  };

  const filteredChats = chats.filter((chat) => {
    const other = chat.user1_id === user?.id ? chat.user2 : chat.user1;
    return (other?.name || '').toLowerCase().includes(search.toLowerCase()) ||
      (chat.listing?.title || '').toLowerCase().includes(search.toLowerCase());
  });

  if (loading) {
    return <div className="flex min-h-[60vh] items-center justify-center"><RefreshCw className="h-7 w-7 animate-spin text-emerald-600" /></div>;
  }

  return (
    <div className="flex h-[calc(100dvh-64px-3.5rem)] min-h-[480px] w-full overflow-hidden bg-white dark:bg-slate-950">
      <aside className={`w-full shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 md:flex md:w-80 md:flex-col ${mobileChatView === 'chat' ? 'hidden' : 'flex flex-col'}`}>
        <div className="border-b border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between"><h1 className="font-extrabold">Messages</h1><span className="text-xs text-slate-500">{chats.length} chats</span></div>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search neighbors…" className="mt-3 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm outline-none focus:border-emerald-500" />
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          {filteredChats.length ? filteredChats.map((chat) => {
            const other = chat.user1_id === user?.id ? chat.user2 : chat.user1;
            const selected = activeChat?.id === chat.id;
            return <button key={chat.id} onClick={() => void selectChat(chat)} className={`w-full rounded-xl p-3 text-left ${selected ? 'bg-emerald-50 dark:bg-emerald-950/40' : 'hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
              <p className="truncate text-sm font-bold">{other?.name || 'Nearby member'}</p>
              <p className="mt-1 truncate text-xs text-slate-500">{chat.listing?.title || 'Direct conversation'}</p>
            </button>;
          }) : <div className="p-6 text-center"><MessageSquare className="mx-auto h-7 w-7 text-slate-400" /><p className="mt-2 text-sm font-semibold">No conversations yet</p><p className="mt-1 text-xs text-slate-500">Open a community post and choose Message to start coordinating.</p></div>}
        </div>
      </aside>

      <section className={`min-w-0 flex-1 flex-col bg-slate-50 dark:bg-slate-950 ${mobileChatView === 'list' ? 'hidden md:flex' : 'flex'}`}>
        {activeChat ? <>
          <header className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <button onClick={() => setMobileChatView('list')} className="md:hidden" aria-label="Back to conversations"><ArrowLeft className="h-5 w-5" /></button>
              <div className="min-w-0"><p className="truncate text-sm font-bold">{(activeChat.user1_id === user?.id ? activeChat.user2 : activeChat.user1)?.name || 'Neighbor'}</p><p className="truncate text-xs text-slate-500">{activeChat.listing?.title || 'Direct conversation'}</p></div>
            </div>
            <span className={`inline-flex items-center gap-1 text-[10px] font-semibold ${connection === 'connected' ? 'text-emerald-600' : 'text-slate-500'}`}>
              {connection === 'connected' ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {connection === 'connected' ? 'Live' : connection === 'connecting' ? 'Connecting' : 'HTTP fallback'}
            </span>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.length ? messages.map((message) => {
              const mine = message.sender_id === user?.id;
              return <div key={message.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm shadow-sm sm:max-w-[70%] ${mine ? 'rounded-br-sm bg-emerald-600 text-white' : 'rounded-bl-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'}`}>
                  <p className="whitespace-pre-wrap break-words">{message.content}</p>
                  <p className={`mt-1 text-right text-[9px] ${mine ? 'text-emerald-100' : 'text-slate-400'}`}>{new Date(message.created_at).toLocaleString([], { hour: '2-digit', minute: '2-digit' })}</p>
                </div>
              </div>;
            }) : <div className="py-12 text-center text-sm text-slate-500">No messages yet. Say hello to coordinate safely.</div>}
            <div ref={endRef} />
          </div>

          {error && <p role="alert" className="px-4 py-2 text-xs text-rose-600">{error}</p>}
          <form onSubmit={sendMessage} className="flex gap-2 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
            <input value={messageText} onChange={(event) => setMessageText(event.target.value)} maxLength={5000} placeholder="Write a message…" className="min-w-0 flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-3 text-sm outline-none focus:border-emerald-500" />
            <button type="submit" disabled={!messageText.trim() || sending} aria-label="Send message" className="rounded-xl bg-emerald-600 px-4 text-white disabled:opacity-50">{sending ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}</button>
          </form>
        </> : <div className="flex flex-1 flex-col items-center justify-center p-8 text-center"><MessageSquare className="h-10 w-10 text-slate-400" /><h2 className="mt-3 font-bold">Your conversations</h2><p className="mt-1 max-w-xs text-sm text-slate-500">Start a chat from a neighbor's active listing to coordinate help.</p>{error && <p className="mt-3 text-xs text-rose-600">{error}</p>}</div>}
      </section>
    </div>
  );
};
