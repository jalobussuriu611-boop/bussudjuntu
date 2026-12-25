import type { Timestamp } from 'firebase/firestore';

export type Language = 'pt' | 'fr' | 'en' | 'gcr';
export type ThemeMode = 'dark' | 'light';
export type AccountType = 'personal' | 'creator' | 'business';
export type UserRole = 'user' | 'moderator' | 'admin';
export type PostType = 'text' | 'photo' | 'carousel' | 'video';
export type ReactionType = 'like' | 'love' | 'fire' | 'clap';
export type NavSection =
  | 'feed'
  | 'discover'
  | 'videos'
  | 'messages'
  | 'communities'
  | 'ai'
  | 'notifications'
  | 'live'
  | 'profile'
  | 'settings'
  | 'admin';

export interface UserProfile {
  uid: string;
  handle: string;
  displayName: string;
  bio?: string;
  avatarUrl?: string;
  coverUrl?: string;
  location?: string;
  website?: string;
  accountType: AccountType;
  role: UserRole;
  isVerified: boolean;
  isSuspended: boolean;
  privacy: 'public' | 'followers';
  language: Language;
  theme: ThemeMode;
  followersCount: number;
  followingCount: number;
  postsCount: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface UserPrivate {
  uid: string;
  email: string;
  allowDMs: 'everyone' | 'followers';
  allowStoryReplies: boolean;
  showActivityStatus: boolean;
  updatedAt?: Timestamp | null;
}

export interface UserSession {
  id: string;
  uid: string;
  device: string;
  platform: string;
  active: boolean;
  createdAt?: Timestamp | null;
  lastActiveAt?: Timestamp | null;
}

export interface BlockedUser {
  id: string;
  uid: string;
  blockedUid: string;
  blockedHandle: string;
  createdAt?: Timestamp | null;
}

export interface NotificationItem {
  id: string;
  recipientUid: string;
  actorUid: string;
  actorName: string;
  actorAvatar?: string;
  type: 'follow' | 'like' | 'comment' | 'repost' | 'mention' | 'message' | 'community' | 'system';
  text: string;
  targetId?: string;
  read: boolean;
  createdAt?: Timestamp | null;
}

export interface PostItem {
  id: string;
  authorUid: string;
  authorName: string;
  authorHandle: string;
  authorAvatar?: string;
  authorVerified: boolean;
  type: PostType;
  text: string;
  mediaUrls: string[];
  hashtags: string[];
  communityId?: string;
  communityName?: string;
  visibility: 'public' | 'followers' | 'community';
  isSponsored: boolean;
  status: 'published' | 'flagged' | 'removed';
  likesCount: number;
  commentsCount: number;
  repostsCount: number;
  sharesCount: number;
  pollQuestion?: string;
  pollOptions?: string[];
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PostComment {
  id: string;
  authorUid: string;
  authorName: string;
  authorHandle: string;
  authorAvatar?: string;
  text: string;
  parentId?: string;
  createdAt?: Timestamp | null;
}

export interface StoryItem {
  id: string;
  authorUid: string;
  authorName: string;
  authorHandle: string;
  authorAvatar?: string;
  mediaUrl?: string;
  mediaType: 'image' | 'video' | 'text';
  caption: string;
  bgAccent?: string;
  visibility: 'public' | 'followers';
  expiresAtMs: number;
  createdAt?: Timestamp | null;
}

export interface CommunityItem {
  id: string;
  name: string;
  description: string;
  category: string;
  kind: 'group' | 'page';
  visibility: 'public' | 'private';
  coverUrl?: string;
  creatorUid: string;
  membersCount: number;
  pinnedPostId?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CommunityMember {
  id: string;
  uid: string;
  displayName: string;
  handle: string;
  role: 'admin' | 'moderator' | 'member';
  joinedAt?: Timestamp | null;
}

export interface ConversationItem {
  id: string;
  kind: 'direct' | 'group';
  title: string;
  memberUids: string[];
  memberNames?: Record<string, string>;
  lastMessageText: string;
  lastSenderUid: string;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface MessageItem {
  id: string;
  senderUid: string;
  senderName: string;
  text: string;
  mediaUrl?: string;
  mediaType: 'none' | 'image' | 'video' | 'audio';
  readBy: string[];
  createdAt?: Timestamp | null;
}

export interface ReportItem {
  id: string;
  reporterUid: string;
  targetType: 'post' | 'user' | 'comment' | 'community' | 'story';
  targetId: string;
  reason: string;
  details?: string;
  status: 'open' | 'reviewed' | 'resolved' | 'dismissed';
  aiSeverity?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface LiveRoomItem {
  id: string;
  hostUid: string;
  hostName: string;
  hostHandle: string;
  hostAvatar?: string;
  title: string;
  category: string;
  status: 'live' | 'ended';
  viewersCount: number;
  startedAt?: Timestamp | null;
}

export interface PlatformSettings {
  siteName: string;
  allowNewSignups: boolean;
  autoModeration: boolean;
  adsEnabled: boolean;
  maintenanceMode: boolean;
  updatedBy: string;
  updatedAt?: Timestamp | null;
}
