
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { User, StudySession, UserRole, StudyType, AppNotification } from './types';
import { auth, db } from './firebase.ts';
import { 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut,
  sendPasswordResetEmail,
  updatePassword as firebaseUpdatePassword
} from 'firebase/auth';
import { 
  collection, 
  doc, 
  getDoc, 
  setDoc, 
  addDoc, 
  updateDoc, 
  query, 
  where, 
  orderBy,
  onSnapshot,
  limit,
  Timestamp
} from 'firebase/firestore';

interface AppContextType {
  currentUser: User | null;
  sessions: StudySession[];
  users: User[];
  notifications: AppNotification[];
  setCurrentUser: (user: User | null) => void;
  addSession: (session: any, targetUserId?: string) => Promise<void>;
  registerUser: (name: string, email: string, role: UserRole, password?: string, profilePhoto?: string) => Promise<User | null>;
  loginUser: (email: string, password?: string) => Promise<User | null>;
  resetPassword: (email: string) => Promise<void>;
  updateUserStatus: (userId: string, isBlocked: boolean) => Promise<void>;
  toggleBlueBadge: (userId: string) => Promise<void>;
  changePassword: (userId: string, newPassword: string) => Promise<void>;
  updateUser: (userId: string, data: Partial<User>) => Promise<void>;
  isDarkMode: boolean;
  toggleDarkMode: () => void;
  markNotificationRead: (id: string) => void;
  clearNotifications: () => void;
  updateGoal: (mins: number) => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isDarkMode, setIsDarkMode] = useState(() => localStorage.getItem('darkMode') !== 'false');

  const createNotification = async (userId: string, title: string, message: string, type: AppNotification['type']) => {
    try {
      await addDoc(collection(db, "notifications"), {
        userId,
        title,
        message,
        type,
        isRead: false,
        createdAt: new Date().toISOString()
      });
    } catch (e) {
      console.error("Error creating notification:", e);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          const userDoc = await getDoc(doc(db, "users", fbUser.uid));
          if (userDoc.exists()) {
            const userData = userDoc.data() as User;
            if (userData.isBlocked) {
              await signOut(auth);
              setCurrentUser(null);
            } else {
              setCurrentUser(userData);
            }
          }
        } catch (e) {
          console.error("Auth monitor error:", e);
        }
      } else {
        setCurrentUser(null);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!currentUser) {
      setNotifications([]);
      return;
    }
    const q = query(
      collection(db, "notifications"),
      where("userId", "==", currentUser.id),
      orderBy("createdAt", "desc"),
      limit(25)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const notifList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AppNotification));
      setNotifications(notifList);
    });
    return () => unsubscribe();
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser) {
      setSessions([]);
      return;
    }
    const q = currentUser.role === UserRole.ADMIN 
      ? query(collection(db, "sessions"))
      : query(collection(db, "sessions"), where("userId", "==", currentUser.id));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const sessionList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as StudySession));
      const sortedSessions = sessionList.sort((a, b) => {
        const dateCompare = b.date.localeCompare(a.date);
        if (dateCompare !== 0) return dateCompare;
        return b.startTime.localeCompare(a.startTime);
      });
      setSessions(sortedSessions);
    });
    return () => unsubscribe();
  }, [currentUser]);

  useEffect(() => {
    if (currentUser?.role !== UserRole.ADMIN) {
      setUsers([]);
      return;
    }
    const unsubscribe = onSnapshot(collection(db, "users"), (snapshot) => {
      const userList = snapshot.docs.map(doc => ({ ...doc.data() } as User));
      setUsers(userList);
    });
    return () => unsubscribe();
  }, [currentUser]);

  useEffect(() => {
    localStorage.setItem('darkMode', isDarkMode.toString());
    if (isDarkMode) document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  }, [isDarkMode]);

  const loginUser = async (email: string, password?: string) => {
    const result = await signInWithEmailAndPassword(auth, email, password || '');
    const userDoc = await getDoc(doc(db, "users", result.user.uid));
    return userDoc.exists() ? (userDoc.data() as User) : null;
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email);
  };

  const registerUser = async (name: string, email: string, role: UserRole, password?: string, profilePhoto?: string) => {
    const result = await createUserWithEmailAndPassword(auth, email, password || '');
    const newUser: User = {
      id: result.user.uid,
      name,
      email,
      role,
      profilePhoto: profilePhoto || '',
      createdAt: new Date().toISOString(),
      isBlocked: false,
      isVerified: false,
      dailyGoalMinutes: 120
    };
    await setDoc(doc(db, "users", result.user.uid), newUser);
    await createNotification(result.user.uid, "স্বাগতম!", `ডিজিটাল স্টাডি ডায়েরিতে আপনাকে স্বাগতম, ${name}!`, 'motivation');
    setCurrentUser(newUser);
    return newUser;
  };

  const addSession = async (data: any, targetUserId?: string) => {
    const finalUserId = targetUserId || currentUser?.id;
    if (!finalUserId) return;

    try {
      const durationMinutes = Math.round((new Date(data.endTime).getTime() - new Date(data.startTime).getTime()) / 60000);
      const sessionDate = data.date || new Date(data.startTime).toISOString().split('T')[0];
      
      await addDoc(collection(db, "sessions"), {
        ...data,
        userId: finalUserId,
        durationMinutes,
        date: sessionDate
      });
      
      if (currentUser?.id === finalUserId) {
        await createNotification(finalUserId, "সেশন যুক্ত হয়েছে", `${data.subject} বিষয়ের সেশনটি সফলভাবে সেভ হয়েছে।`, 'motivation');
      } else {
        await createNotification(finalUserId, "অ্যাডমিন এন্ট্রি", `অ্যাডমিন আপনার একাউন্টে ${data.subject} বিষয়ের একটি সেশন যুক্ত করেছেন।`, 'analytics');
      }
    } catch (e) { console.error(e); }
  };

  const updateGoal = async (minutes: number) => {
    if (!currentUser) return;
    try {
      await updateDoc(doc(db, "users", currentUser.id), { dailyGoalMinutes: minutes });
      setCurrentUser(prev => prev ? { ...prev, dailyGoalMinutes: minutes } : null);
      await createNotification(currentUser.id, "লক্ষ্য আপডেট হয়েছে", `আপনার নতুন লক্ষ্য: ${Math.floor(minutes/60)} ঘণ্টা।`, 'goal');
    } catch (e) { console.error(e); }
  };

  const updateUserStatus = async (userId: string, isBlocked: boolean) => {
    try { await updateDoc(doc(db, "users", userId), { isBlocked }); } catch (e) { console.error(e); }
  };

  const toggleBlueBadge = async (userId: string) => {
    try {
      const userRef = doc(db, "users", userId);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) { await updateDoc(userRef, { isVerified: !userSnap.data().isVerified }); }
    } catch (e) { console.error(e); }
  };

  const changePassword = async (userId: string, newPassword: string) => {
    if (auth.currentUser) await firebaseUpdatePassword(auth.currentUser, newPassword);
  };

  const updateUser = async (userId: string, data: Partial<User>) => {
    try {
      await updateDoc(doc(db, "users", userId), data);
      if (currentUser?.id === userId) setCurrentUser(prev => prev ? { ...prev, ...data } : null);
    } catch (e) { console.error(e); }
  };

  const toggleDarkMode = () => setIsDarkMode(prev => !prev);
  const markNotificationRead = async (id: string) => {
    try { await updateDoc(doc(db, "notifications", id), { isRead: true }); } catch (e) { console.error(e); }
  };
  const clearNotifications = () => { setNotifications([]); };

  return (
    <AppContext.Provider value={{
      currentUser, users, sessions, notifications, setCurrentUser: (u) => { if(!u) signOut(auth); setCurrentUser(u); }, 
      addSession, registerUser, loginUser, resetPassword, updateUserStatus, toggleBlueBadge, changePassword, updateUser, updateGoal, 
      isDarkMode, toggleDarkMode, markNotificationRead, clearNotifications
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
};
