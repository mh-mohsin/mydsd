
export enum UserRole {
  USER = 'user',
  ADMIN = 'admin'
}

export enum StudyType {
  READING = 'Reading',
  VIDEO_CLASS = 'Video Class',
  REVISION = 'Revision',
  PRACTICE = 'Practice',
  GROUP_STUDY = 'Group Study',
  OTHERS = 'Others'
}

export interface StudySession {
  id: string;
  userId: string;
  subject: string;
  topic: string;
  startTime: string; // ISO String
  endTime: string;   // ISO String
  studyType: StudyType;
  notes?: string;
  durationMinutes: number;
  date: string; // YYYY-MM-DD
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'motivation' | 'goal' | 'streak' | 'analytics' | 'reminder';
  isRead: boolean;
  createdAt: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  password?: string; // Added for mock authentication
  role: UserRole;
  profilePhoto?: string;
  createdAt: string;
  isBlocked: boolean;
  isVerified?: boolean; 
  dailyGoalMinutes: number;
}

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
}
