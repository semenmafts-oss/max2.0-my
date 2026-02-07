
import React, { useState, useEffect } from 'react';
import { User, Gift, TabType, ReceivedGift, Message, Chat } from './types';
import { MOCK_USERS, GIFT_CATALOG } from './constants';
import ProfileView from './components/ProfileView';
import SearchView from './components/SearchView';
import StoreView from './components/StoreView';
import ChatView from './components/ChatView';
import LoginView from './components/LoginView';

const App: React.FC = () => {
  // Persistence logic: Load from localStorage or use defaults
  const [users, setUsers] = useState<User[]>(() => {
    const saved = localStorage.getItem('maftsir_users');
    return saved ? JSON.parse(saved) : MOCK_USERS;
  });
  
  const [isLoggedIn, setIsLoggedIn] = useState(() => {
    return localStorage.getItem('maftsir_isLoggedIn') === 'true';
  });
  
  const [loggedInUserId, setLoggedInUserId] = useState(() => {
    return localStorage.getItem('maftsir_userId') || '';
  });

  const [currentTab, setCurrentTab] = useState<TabType>('profile');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [chats, setChats] = useState<Chat[]>([]);

  // Sync state to localStorage
  useEffect(() => {
    localStorage.setItem('maftsir_users', JSON.stringify(users));
  }, [users]);

  useEffect(() => {
    localStorage.setItem('maftsir_isLoggedIn', isLoggedIn.toString());
    localStorage.setItem('maftsir_userId', loggedInUserId);
  }, [isLoggedIn, loggedInUserId]);

  const currentUser = users.find(u => u.id === loggedInUserId);
  const isOwner = loggedInUserId === 'u1';

  useEffect(() => {
    if (isLoggedIn && currentUser && chats.length === 0) {
      const initialChats: Chat[] = [
        { 
          id: `self-${currentUser.id}`, 
          participants: [currentUser.id, currentUser.id], 
          lastMessage: 'Твои секретные заметки здесь 🥞', 
          updatedAt: Date.now() 
        }
      ];
      setChats(initialChats);
    }
  }, [isLoggedIn, currentUser]);

  const totalUsers = users.length;
  const onlineUsers = users.filter(u => u.isOnline).length;

  const handleLogin = (phone: string, nickname: string) => {
    const existingUser = users.find(u => u.phone === phone);
    if (existingUser) {
      setLoggedInUserId(existingUser.id);
      setUsers(prev => prev.map(u => u.id === existingUser.id ? { ...u, isOnline: true } : u));
    } else {
      const newUserId = `u${Date.now()}`;
      const newUser: User = {
        id: newUserId,
        nickname: nickname,
        phone: phone,
        displayName: nickname,
        avatar: `https://picsum.photos/seed/${phone}/200`,
        bliniBalance: 1500,
        gifts: [],
        bio: `Новый пользователь max Maftsir. Люблю блины! Мой телефон: ${phone}`,
        status: '🥞 Новичок в Мафцир',
        isOnline: true,
        contacts: []
      };
      setUsers(prev => [...prev, newUser]);
      setLoggedInUserId(newUserId);
    }
    setIsLoggedIn(true);
  };

  const handlePurchase = (gift: Gift, recipient: User, message: string) => {
    if (!currentUser) return;
    
    setUsers(prevUsers => {
      const updated = prevUsers.map(u => {
        if (u.id === currentUser.id) {
          const newBalance = u.bliniBalance - gift.price;
          return { ...u, bliniBalance: newBalance };
        }
        return u;
      });

      return updated.map(u => {
        if (u.id === recipient.id) {
          const newGift: ReceivedGift = {
            giftId: gift.id,
            senderName: currentUser.id === recipient.id ? "Самому себе" : currentUser.displayName,
            receivedAt: Date.now(),
            message: message
          };
          return { ...u, gifts: [newGift, ...u.gifts] };
        }
        return u;
      });
    });
    
    if (recipient.id !== currentUser.id) {
      handleSendMessage(recipient.id, `🎁 Я отправил тебе подарок: ${gift.name}! ${message ? '"' + message + '"' : ''}`, 'text');
    }
    
    alert(`Подарок "${gift.name}" успешно ${recipient.id === currentUser.id ? 'куплен себе' : 'отправлен'}! 🎁`);
    setCurrentTab('profile');
  };

  const handleSellGift = (giftIndex: number) => {
    if (!currentUser) return;
    const giftToSell = currentUser.gifts[giftIndex];
    const giftDetail = GIFT_CATALOG.find(g => g.id === giftToSell.giftId);
    if (!giftDetail) return;

    const sellPrice = Math.floor(giftDetail.price / 2);
    
    setUsers(prev => prev.map(u => {
      if (u.id === currentUser.id) {
        const newGifts = [...u.gifts];
        newGifts.splice(giftIndex, 1);
        return { 
          ...u, 
          bliniBalance: u.bliniBalance + sellPrice,
          gifts: newGifts 
        };
      }
      return u;
    }));
    
    alert(`Подарок продан за ${sellPrice} блинов! 🥞`);
  };

  const handleUpdateNickname = (newNickname: string) => {
    if (!currentUser) return;
    setUsers(prev => prev.map(u => u.id === currentUser.id ? { ...u, nickname: newNickname, displayName: newNickname } : u));
  };

  const handleUpdateStatus = (newStatus: string) => {
    if (!currentUser) return;
    setUsers(prev => prev.map(u => u.id === currentUser.id ? { ...u, status: newStatus } : u));
  };

  const handleAddContact = (targetUserId: string) => {
    if (!currentUser) return;
    setUsers(prev => prev.map(u => {
      if (u.id === currentUser.id) {
        if (u.contacts.includes(targetUserId)) return u;
        return { ...u, contacts: [...u.contacts, targetUserId] };
      }
      return u;
    }));
  };

  const handleAddBlini = (amount: number) => {
    if (!currentUser) return;
    setUsers(prev => prev.map(u => u.id === currentUser.id ? { ...u, bliniBalance: u.bliniBalance + amount } : u));
  };

  const handleSendMessage = (receiverId: string, content: string, type: 'text' | 'voice' | 'circle' | 'sticker') => {
    if (!currentUser) return;
    const isSelf = receiverId === currentUser.id;
    const chatId = isSelf ? `self-${currentUser.id}` : [currentUser.id, receiverId].sort().join('-');
    
    const newMessage: Message = {
      id: `${chatId}-${Date.now()}`,
      senderId: currentUser.id,
      text: type === 'text' || type === 'sticker' ? content : undefined,
      mediaUrl: (type === 'voice' || type === 'circle') ? content : undefined,
      type: type,
      timestamp: Date.now()
    };
    
    setMessages(prev => [...prev, newMessage]);

    setChats(prev => {
      const existing = prev.find(c => c.id === chatId);
      const displayMsg = type === 'text' ? content : (type === 'voice' ? '🎤 Голосовое сообщение' : (type === 'circle' ? '📽 Кружочек' : '🖼 Стикер'));
      if (existing) {
        return [
          { ...existing, lastMessage: displayMsg, updatedAt: Date.now() },
          ...prev.filter(c => c.id !== chatId)
        ];
      } else {
        return [{ id: chatId, participants: [currentUser.id, receiverId], lastMessage: displayMsg, updatedAt: Date.now() }, ...prev];
      }
    });
  };

  const startChatWithUser = (user: User) => {
    if (!currentUser) return;
    const isSelf = user.id === currentUser.id;
    const chatId = isSelf ? `self-${currentUser.id}` : [currentUser.id, user.id].sort().join('-');
    if (!chats.find(c => c.id === chatId)) {
      setChats(prev => [{ id: chatId, participants: [currentUser.id, user.id], lastMessage: '', updatedAt: Date.now() }, ...prev]);
    }
    setActiveChatId(chatId);
    setCurrentTab('chats');
    setSelectedUser(null);
  };

  if (!isLoggedIn || !currentUser) {
    return <LoginView onLogin={handleLogin} />;
  }

  const renderContent = () => {
    if (selectedUser) {
      const freshUser = users.find(u => u.id === selectedUser.id) || selectedUser;
      return (
        <div className="relative h-full flex flex-col bg-white">
          <button 
            onClick={() => setSelectedUser(null)}
            className="absolute top-4 left-4 z-50 bg-white/90 backdrop-blur-sm p-3 rounded-2xl shadow-lg border border-gray-100 text-blue-500 font-black text-xs active:scale-95 transition-transform"
          >
            ← НАЗАД
          </button>
          <div className="flex-1 overflow-y-auto scrollbar-hide">
            <ProfileView 
                user={freshUser} 
                isCurrentUser={freshUser.id === currentUser.id} 
                onUpdateNickname={handleUpdateNickname}
                onUpdateStatus={handleUpdateStatus}
                onAddBlini={handleAddBlini}
                onAddContact={handleAddContact}
                onSellGift={handleSellGift}
                currentUser={currentUser}
                isAdmin={isOwner}
                totalStats={{ total: totalUsers, online: onlineUsers }}
            />
          </div>
          <div className="fixed bottom-28 left-1/2 -translate-x-1/2 w-full max-w-[280px] flex justify-center px-6 z-50">
              <button 
                  onClick={() => startChatWithUser(freshUser)}
                  className="w-full bg-blue-500 text-white font-black py-4 rounded-3xl shadow-[0_10px_30px_rgba(59,130,246,0.3)] hover:bg-blue-600 transition-all flex items-center justify-center space-x-3 active:scale-95 group"
              >
                  <span className="text-xl group-hover:rotate-12 transition-transform">💬</span>
                  <span className="tracking-widest uppercase text-xs">{freshUser.id === currentUser.id ? 'В ИЗБРАННОЕ' : 'НАПИСАТЬ'}</span>
              </button>
          </div>
        </div>
      );
    }

    switch (currentTab) {
      case 'profile':
        return <ProfileView 
          user={currentUser} 
          isCurrentUser={true} 
          onUpdateNickname={handleUpdateNickname} 
          onUpdateStatus={handleUpdateStatus}
          onAddBlini={handleAddBlini} 
          onAddContact={handleAddContact}
          onSellGift={handleSellGift}
          currentUser={currentUser}
          isAdmin={isOwner}
          totalStats={{ total: totalUsers, online: onlineUsers }}
        />;
      case 'search':
        return <SearchView onSelectUser={(u) => setSelectedUser(u)} allUsers={users} />;
      case 'store':
        return <StoreView currentUser={currentUser} users={users} onPurchase={handlePurchase} />;
      case 'chats':
        return <ChatView 
            currentUser={currentUser} 
            users={users} 
            messages={messages} 
            chats={chats} 
            activeChatId={activeChatId}
            setActiveChatId={setActiveChatId}
            onSendMessage={handleSendMessage}
            onOpenProfile={(u) => setSelectedUser(u)}
            onOpenChat={(id) => setActiveChatId(id)} 
        />;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex justify-center selection:bg-blue-100">
      <div className="w-full max-w-md bg-white shadow-[0_0_60px_rgba(0,0,0,0.05)] relative overflow-hidden flex flex-col h-screen">
        <div className="flex-1 relative overflow-y-auto overflow-x-hidden scrollbar-hide">
            {renderContent()}
        </div>

        {/* Navigation bar is hidden when a chat is active or a specific user is selected */}
        {!selectedUser && !activeChatId && (
          <nav className="absolute bottom-0 w-full bg-white/90 backdrop-blur-xl border-t border-gray-100 flex justify-around py-3 px-6 z-[60] shadow-[0_-10px_20px_rgba(0,0,0,0.02)]">
            <button 
              onClick={() => { setActiveChatId(null); setCurrentTab('chats'); }}
              className={`flex flex-col items-center space-y-1 group ${currentTab === 'chats' ? 'text-blue-500' : 'text-gray-300 hover:text-gray-500'}`}
            >
              <div className="relative">
                <span className={`text-2xl transition-transform ${currentTab === 'chats' ? 'scale-110' : 'group-active:scale-90'}`}>💬</span>
                {chats.length > 0 && currentTab !== 'chats' && (
                    <div className="absolute -top-1 -right-2 bg-blue-500 w-4 h-4 rounded-full border-2 border-white flex items-center justify-center text-[8px] font-black text-white">
                        {chats.length}
                    </div>
                )}
              </div>
              <span className="text-[9px] font-black uppercase tracking-widest">Чаты</span>
            </button>
            <button 
              onClick={() => { setActiveChatId(null); setCurrentTab('store'); }}
              className={`flex flex-col items-center space-y-1 group ${currentTab === 'store' ? 'text-blue-500' : 'text-gray-300 hover:text-gray-500'}`}
            >
              <span className={`text-2xl transition-transform ${currentTab === 'store' ? 'scale-110' : 'group-active:scale-90'}`}>🎁</span>
              <span className="text-[9px] font-black uppercase tracking-widest">Магазин</span>
            </button>
            <button 
              onClick={() => { setActiveChatId(null); setCurrentTab('search'); }}
              className={`flex flex-col items-center space-y-1 group ${currentTab === 'search' ? 'text-blue-500' : 'text-gray-300 hover:text-gray-500'}`}
            >
              <span className={`text-2xl transition-transform ${currentTab === 'search' ? 'scale-110' : 'group-active:scale-90'}`}>🔍</span>
              <span className="text-[9px] font-black uppercase tracking-widest">Поиск</span>
            </button>
            <button 
              onClick={() => { setActiveChatId(null); setCurrentTab('profile'); }}
              className={`flex flex-col items-center space-y-1 group ${currentTab === 'profile' ? 'text-blue-500' : 'text-gray-300 hover:text-gray-500'}`}
            >
              <span className={`text-2xl transition-transform ${currentTab === 'profile' ? 'scale-110' : 'group-active:scale-90'}`}>👤</span>
              <span className="text-[9px] font-black uppercase tracking-widest">Профиль</span>
            </button>
          </nav>
        )}
      </div>
    </div>
  );
};

export default App;
