import type { User } from 'firebase/auth';
import {
  addDoc,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type {
  AccountType,
  BlockedUser,
  CommunityItem,
  CommunityMember,
  ConversationItem,
  Language,
  LiveRoomItem,
  MessageItem,
  NotificationItem,
  PlatformSettings,
  PostComment,
  PostItem,
  PostType,
  ReactionType,
  ReportItem,
  StoryItem,
  ThemeMode,
  UserPrivate,
  UserProfile,
  UserSession,
} from '../types/models';
import { authFetch, db, handleFirestoreError, OperationType } from './firebase';
import { extractHashtags } from './i18n';
import { wsClient } from './wsClient';

function sanitizeHandle(raw: string, fallbackUid: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  if (cleaned.length >= 3) return cleaned.slice(0, 24);
  return `bussu_${fallbackUid.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10)}`;
}

export async function ensureUserProfile(
  user: User,
  preferredLang: Language,
  preferredTheme: ThemeMode,
): Promise<UserProfile> {
  const userRef = doc(db, 'users', user.uid);
  const privRef = doc(db, 'users', user.uid, 'private', 'info');

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const profile = snap.data() as UserProfile;
      // Ensure private doc exists & record session silently
      const privSnap = await getDoc(privRef);
      if (!privSnap.exists()) {
        await setDoc(privRef, {
          uid: user.uid,
          email: (user.email || '').slice(0, 180),
          allowDMs: 'everyone',
          allowStoryReplies: true,
          showActivityStatus: true,
          updatedAt: serverTimestamp(),
        });
      }
      void recordCurrentSession(user.uid);
      return profile;
    }

    const baseHandle = sanitizeHandle(
      (user.email || user.displayName || 'utilizador').split('@')[0],
      user.uid,
    );
    const displayName = (user.displayName || baseHandle).slice(0, 60);
    const avatarUrl = (user.photoURL || '').slice(0, 500);

    const newProfile = {
      uid: user.uid,
      handle: baseHandle,
      displayName,
      bio: '',
      avatarUrl,
      coverUrl: '',
      location: 'Guiné-Bissau',
      website: '',
      accountType: 'personal' as AccountType,
      role: 'user' as const,
      isVerified: false,
      isSuspended: false,
      privacy: 'public' as const,
      language: preferredLang,
      theme: preferredTheme,
      followersCount: 0,
      followingCount: 0,
      postsCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    batch.set(userRef, newProfile);
    batch.set(privRef, {
      uid: user.uid,
      email: (user.email || '').slice(0, 180),
      allowDMs: 'everyone',
      allowStoryReplies: true,
      showActivityStatus: true,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    void recordCurrentSession(user.uid);
    const createdSnap = await getDoc(userRef);
    return createdSnap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function recordCurrentSession(uid: string): Promise<void> {
  try {
    const ua = navigator.userAgent;
    const platform = /android/i.test(ua)
      ? 'Android'
      : /iphone|ipad/i.test(ua)
        ? 'iOS'
        : /win/i.test(ua)
          ? 'Windows'
          : /mac/i.test(ua)
            ? 'macOS'
            : /linux/i.test(ua)
              ? 'Linux'
              : 'Web';
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches;
    const device = `${platform} · ${isStandalone ? 'PWA' : 'Browser'}`.slice(0, 120);
    const sessionId = `sess_${platform.toLowerCase()}`;
    const ref = doc(db, 'users', uid, 'sessions', sessionId);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, { active: true, lastActiveAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        uid,
        device,
        platform,
        active: true,
        createdAt: serverTimestamp(),
        lastActiveAt: serverTimestamp(),
      });
    }
  } catch {
    // Non-blocking session tracking
  }
}

export async function fetchUserPrivate(uid: string): Promise<UserPrivate | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
    return snap.exists() ? (snap.data() as UserPrivate) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}/private/info`);
  }
}

export async function updateUserPrivate(
  uid: string,
  data: Pick<UserPrivate, 'email' | 'allowDMs' | 'allowStoryReplies' | 'showActivityStatus'>,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid, 'private', 'info'), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/private/info`);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: Partial<
    Pick<
      UserProfile,
      | 'displayName'
      | 'handle'
      | 'bio'
      | 'avatarUrl'
      | 'coverUrl'
      | 'location'
      | 'website'
      | 'accountType'
      | 'privacy'
      | 'language'
      | 'theme'
    >
  >,
): Promise<void> {
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.displayName !== undefined) clean.displayName = updates.displayName.trim().slice(0, 60);
    if (updates.handle !== undefined) clean.handle = sanitizeHandle(updates.handle, uid);
    if (updates.bio !== undefined) clean.bio = updates.bio.trim().slice(0, 300);
    if (updates.avatarUrl !== undefined) clean.avatarUrl = updates.avatarUrl.slice(0, 500);
    if (updates.coverUrl !== undefined) clean.coverUrl = updates.coverUrl.slice(0, 500);
    if (updates.location !== undefined) clean.location = updates.location.trim().slice(0, 80);
    if (updates.website !== undefined) clean.website = updates.website.trim().slice(0, 200);
    if (updates.accountType !== undefined) clean.accountType = updates.accountType;
    if (updates.privacy !== undefined) clean.privacy = updates.privacy;
    if (updates.language !== undefined) clean.language = updates.language;
    if (updates.theme !== undefined) clean.theme = updates.theme;

    await updateDoc(doc(db, 'users', uid), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function listUsers(max = 50): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), limit(max));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function toggleFollow(
  me: UserProfile,
  target: UserProfile,
  currentlyFollowing: boolean,
): Promise<boolean> {
  const followId = `${me.uid}_${target.uid}`;
  const followRef = doc(db, 'follows', followId);
  try {
    if (currentlyFollowing) {
      await deleteDoc(followRef);
      await updateDoc(doc(db, 'users', me.uid), {
        followingCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'users', target.uid), {
        followersCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
      return false;
    } else {
      await setDoc(followRef, {
        followerUid: me.uid,
        targetUid: target.uid,
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'users', me.uid), {
        followingCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'users', target.uid), {
        followersCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      await createNotification(target.uid, me, 'follow', `${me.displayName} começou a segui-lo.`, me.uid);
      return true;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `follows/${followId}`);
  }
}

export async function getMyFollowingUids(myUid: string): Promise<string[]> {
  try {
    const q = query(collection(db, 'follows'), where('followerUid', '==', myUid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => String(d.data().targetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'follows');
  }
}

export async function createNotification(
  recipientUid: string,
  actor: UserProfile,
  type: NotificationItem['type'],
  text: string,
  targetId = '',
): Promise<void> {
  if (recipientUid === actor.uid) return;
  try {
    await addDoc(collection(db, 'users', recipientUid, 'notifications'), {
      recipientUid,
      actorUid: actor.uid,
      actorName: actor.displayName.slice(0, 60),
      actorAvatar: (actor.avatarUrl || '').slice(0, 500),
      type,
      text: text.slice(0, 240),
      targetId: targetId.slice(0, 128),
      read: false,
      createdAt: serverTimestamp(),
    });
    wsClient.send({
      type: 'notification:new',
      targetUid: recipientUid,
      payload: { type, text, actorName: actor.displayName },
    });
  } catch {
    // Non-blocking notification failure
  }
}

export async function markNotificationRead(uid: string, notifId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid, 'notifications', notifId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/notifications/${notifId}`);
  }
}

export async function listSessions(uid: string): Promise<UserSession[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'sessions'), limit(20)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserSession, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/sessions`);
  }
}

export async function revokeSession(uid: string, sessionId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid, 'sessions', sessionId), {
      active: false,
      lastActiveAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/sessions/${sessionId}`);
  }
}

export async function listBlocks(uid: string): Promise<BlockedUser[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'blocks'), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BlockedUser, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/blocks`);
  }
}

export async function toggleBlockUser(
  myUid: string,
  target: UserProfile,
  blocked: boolean,
): Promise<boolean> {
  const ref = doc(db, 'users', myUid, 'blocks', target.uid);
  try {
    if (blocked) {
      await deleteDoc(ref);
      return false;
    }
    await setDoc(ref, {
      uid: myUid,
      blockedUid: target.uid,
      blockedHandle: target.handle.slice(0, 24),
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${myUid}/blocks/${target.uid}`);
  }
}

export async function createPost(params: {
  author: UserProfile;
  text: string;
  mediaUrls: string[];
  type: PostType;
  visibility?: 'public' | 'followers' | 'community';
  communityId?: string;
  communityName?: string;
  isSponsored?: boolean;
  pollQuestion?: string;
  pollOptions?: string[];
}): Promise<string> {
  try {
    const hashtags = extractHashtags(params.text);
    const payload: Record<string, unknown> = {
      authorUid: params.author.uid,
      authorName: params.author.displayName.slice(0, 60),
      authorHandle: params.author.handle.slice(0, 24),
      authorAvatar: (params.author.avatarUrl || '').slice(0, 500),
      authorVerified: Boolean(params.author.isVerified),
      type: params.type,
      text: params.text.trim().slice(0, 2000),
      mediaUrls: params.mediaUrls.slice(0, 6),
      hashtags,
      visibility: params.visibility || 'public',
      isSponsored: Boolean(params.isSponsored && params.author.accountType === 'business'),
      status: 'published',
      likesCount: 0,
      commentsCount: 0,
      repostsCount: 0,
      sharesCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (params.communityId) {
      payload.communityId = params.communityId.slice(0, 128);
      payload.communityName = (params.communityName || '').slice(0, 80);
    }
    const cleanPollOptions = (params.pollOptions || [])
      .map((o) => o.trim().slice(0, 80))
      .filter(Boolean)
      .slice(0, 4);
    if (params.pollQuestion && params.pollQuestion.trim() && cleanPollOptions.length >= 2) {
      payload.pollQuestion = params.pollQuestion.trim().slice(0, 160);
      payload.pollOptions = cleanPollOptions;
    }

    const docRef = await addDoc(collection(db, 'posts'), payload);
    await updateDoc(doc(db, 'users', params.author.uid), {
      postsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    wsClient.send({ type: 'feed:new', id: docRef.id });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'posts');
  }
}

export async function deletePost(postId: string, authorUid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'posts', postId));
    await updateDoc(doc(db, 'users', authorUid), {
      postsCount: increment(-1),
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `posts/${postId}`);
  }
}

export async function reactToPost(
  post: PostItem,
  actor: UserProfile,
  reaction: ReactionType,
): Promise<boolean> {
  const ref = doc(db, 'posts', post.id, 'reactions', actor.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists() && snap.data().type === reaction) {
      await deleteDoc(ref);
      await updateDoc(doc(db, 'posts', post.id), {
        likesCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
      return false;
    }
    const alreadyExists = snap.exists();
    await setDoc(ref, {
      uid: actor.uid,
      type: reaction,
      createdAt: serverTimestamp(),
    });
    if (!alreadyExists) {
      await updateDoc(doc(db, 'posts', post.id), {
        likesCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      await createNotification(
        post.authorUid,
        actor,
        'like',
        `${actor.displayName} reagiu à sua publicação.`,
        post.id,
      );
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `posts/${post.id}/reactions/${actor.uid}`);
  }
}

export async function repostPost(post: PostItem, actor: UserProfile): Promise<boolean> {
  const ref = doc(db, 'posts', post.id, 'reposts', actor.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await deleteDoc(ref);
      await updateDoc(doc(db, 'posts', post.id), {
        repostsCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
      return false;
    }
    await setDoc(ref, {
      uid: actor.uid,
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'posts', post.id), {
      repostsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await createNotification(
      post.authorUid,
      actor,
      'repost',
      `${actor.displayName} repostou a sua publicação.`,
      post.id,
    );
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `posts/${post.id}/reposts/${actor.uid}`);
  }
}

export async function incrementPostShare(postId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'posts', postId), {
      sharesCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // non-fatal
  }
}

export async function toggleSavePost(uid: string, postId: string, saved: boolean): Promise<boolean> {
  const ref = doc(db, 'users', uid, 'saved', postId);
  try {
    if (saved) {
      await deleteDoc(ref);
      return false;
    }
    await setDoc(ref, { uid, postId, createdAt: serverTimestamp() });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/saved/${postId}`);
  }
}

export async function listSavedPostIds(uid: string): Promise<string[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'saved'), limit(100)));
    return snap.docs.map((d) => d.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/saved`);
  }
}

export async function fetchPollVotes(
  postId: string,
  myUid?: string,
): Promise<{ counts: Record<number, number>; total: number; myVote: number | null }> {
  try {
    const snap = await getDocs(query(collection(db, 'posts', postId, 'pollVotes'), limit(500)));
    const counts: Record<number, number> = {};
    let total = 0;
    let myVote: number | null = null;
    for (const d of snap.docs) {
      const idx = Number(d.data().optionIndex);
      if (Number.isInteger(idx) && idx >= 0 && idx <= 3) {
        counts[idx] = (counts[idx] || 0) + 1;
        total += 1;
        if (myUid && d.id === myUid) myVote = idx;
      }
    }
    return { counts, total, myVote };
  } catch {
    return { counts: {}, total: 0, myVote: null };
  }
}

export async function voteOnPoll(
  postId: string,
  uid: string,
  optionIndex: number,
  currentVote: number | null,
): Promise<number | null> {
  const ref = doc(db, 'posts', postId, 'pollVotes', uid);
  try {
    if (currentVote === optionIndex) {
      await deleteDoc(ref);
      return null;
    }
    await setDoc(ref, {
      uid,
      optionIndex,
      createdAt: serverTimestamp(),
    });
    return optionIndex;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `posts/${postId}/pollVotes/${uid}`);
  }
}

export async function addPostComment(
  post: PostItem,
  actor: UserProfile,
  text: string,
  parentId?: string,
): Promise<void> {
  try {
    const payload: Record<string, unknown> = {
      authorUid: actor.uid,
      authorName: actor.displayName.slice(0, 60),
      authorHandle: actor.handle.slice(0, 24),
      authorAvatar: (actor.avatarUrl || '').slice(0, 500),
      text: text.trim().slice(0, 800),
      createdAt: serverTimestamp(),
    };
    if (parentId) payload.parentId = parentId.slice(0, 128);
    await addDoc(collection(db, 'posts', post.id, 'comments'), payload);
    await updateDoc(doc(db, 'posts', post.id), {
      commentsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await createNotification(
      post.authorUid,
      actor,
      'comment',
      `${actor.displayName} comentou: "${text.trim().slice(0, 60)}"`,
      post.id,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `posts/${post.id}/comments`);
  }
}

export async function listPostComments(postId: string): Promise<PostComment[]> {
  try {
    const q = query(
      collection(db, 'posts', postId, 'comments'),
      orderBy('createdAt', 'asc'),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PostComment, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `posts/${postId}/comments`);
  }
}

export async function createStory(params: {
  author: UserProfile;
  mediaType: 'image' | 'video' | 'text';
  mediaUrl?: string;
  caption: string;
  bgAccent?: string;
  visibility?: 'public' | 'followers';
}): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'stories'), {
      authorUid: params.author.uid,
      authorName: params.author.displayName.slice(0, 60),
      authorHandle: params.author.handle.slice(0, 24),
      authorAvatar: (params.author.avatarUrl || '').slice(0, 500),
      mediaUrl: (params.mediaUrl || '').slice(0, 500),
      mediaType: params.mediaType,
      caption: params.caption.trim().slice(0, 280),
      bgAccent: (params.bgAccent || '#dc2626').slice(0, 24),
      visibility: params.visibility || 'public',
      expiresAtMs: Date.now() + 24 * 60 * 60 * 1000,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'stories');
  }
}

export async function reactToStory(storyId: string, uid: string, type: ReactionType): Promise<void> {
  try {
    await setDoc(doc(db, 'stories', storyId, 'reactions', uid), {
      uid,
      type,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `stories/${storyId}/reactions/${uid}`);
  }
}

export async function createCommunity(params: {
  creator: UserProfile;
  name: string;
  description: string;
  category: string;
  kind: 'group' | 'page';
  visibility: 'public' | 'private';
  coverUrl?: string;
}): Promise<string> {
  try {
    const commRef = doc(collection(db, 'communities'));
    const memberRef = doc(db, 'communities', commRef.id, 'members', params.creator.uid);
    const batch = writeBatch(db);
    batch.set(commRef, {
      name: params.name.trim().slice(0, 80),
      description: params.description.trim().slice(0, 500),
      category: params.category.trim().slice(0, 40),
      kind: params.kind,
      visibility: params.visibility,
      coverUrl: (params.coverUrl || '').slice(0, 500),
      creatorUid: params.creator.uid,
      membersCount: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(memberRef, {
      uid: params.creator.uid,
      displayName: params.creator.displayName.slice(0, 60),
      handle: params.creator.handle.slice(0, 24),
      role: 'admin',
      joinedAt: serverTimestamp(),
    });
    await batch.commit();
    return commRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'communities');
  }
}

export async function joinOrLeaveCommunity(
  community: CommunityItem,
  user: UserProfile,
  isMember: boolean,
): Promise<boolean> {
  const memberRef = doc(db, 'communities', community.id, 'members', user.uid);
  try {
    if (isMember) {
      await deleteDoc(memberRef);
      await updateDoc(doc(db, 'communities', community.id), {
        membersCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
      return false;
    }
    await setDoc(memberRef, {
      uid: user.uid,
      displayName: user.displayName.slice(0, 60),
      handle: user.handle.slice(0, 24),
      role: 'member',
      joinedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'communities', community.id), {
      membersCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `communities/${community.id}/members/${user.uid}`);
  }
}

export async function listCommunityMembers(communityId: string): Promise<CommunityMember[]> {
  try {
    const snap = await getDocs(query(collection(db, 'communities', communityId, 'members'), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommunityMember, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `communities/${communityId}/members`);
  }
}

export async function togglePinCommunityPost(
  communityId: string,
  postId: string,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'communities', communityId), {
      pinnedPostId: postId.slice(0, 128),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `communities/${communityId}`);
  }
}

export async function updateCommunityMemberRole(
  communityId: string,
  memberUid: string,
  role: CommunityMember['role'],
): Promise<void> {
  try {
    await updateDoc(doc(db, 'communities', communityId, 'members', memberUid), { role });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `communities/${communityId}/members/${memberUid}`);
  }
}

export async function startOrGetDirectConversation(
  me: UserProfile,
  other: UserProfile,
): Promise<string> {
  const pair = [me.uid, other.uid].sort();
  const convId = `dm_${pair[0].slice(0, 20)}_${pair[1].slice(0, 20)}`;
  const ref = doc(db, 'conversations', convId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) return convId;
    await setDoc(ref, {
      kind: 'direct',
      title: `${me.displayName} · ${other.displayName}`.slice(0, 80),
      memberUids: pair,
      memberNames: {
        [me.uid]: me.displayName.slice(0, 60),
        [other.uid]: other.displayName.slice(0, 60),
      },
      lastMessageText: '',
      lastSenderUid: me.uid,
      createdBy: me.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return convId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `conversations/${convId}`);
  }
}

export async function createGroupConversation(
  me: UserProfile,
  title: string,
  members: UserProfile[],
): Promise<string> {
  try {
    const memberUids = Array.from(new Set([me.uid, ...members.map((m) => m.uid)])).slice(0, 50);
    const memberNames: Record<string, string> = { [me.uid]: me.displayName.slice(0, 60) };
    for (const m of members) memberNames[m.uid] = m.displayName.slice(0, 60);

    const ref = await addDoc(collection(db, 'conversations'), {
      kind: 'group',
      title: title.trim().slice(0, 80),
      memberUids,
      memberNames,
      lastMessageText: '',
      lastSenderUid: me.uid,
      createdBy: me.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'conversations');
  }
}

export async function sendMessage(
  conv: ConversationItem,
  sender: UserProfile,
  text: string,
  mediaUrl = '',
  mediaType: 'none' | 'image' | 'video' | 'audio' = 'none',
): Promise<MessageItem | null> {
  try {
    const docRef = await addDoc(collection(db, 'conversations', conv.id, 'messages'), {
      senderUid: sender.uid,
      senderName: sender.displayName.slice(0, 60),
      text: text.trim().slice(0, 2000),
      mediaUrl: mediaUrl.slice(0, 500),
      mediaType,
      readBy: [sender.uid],
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'conversations', conv.id), {
      lastMessageText: (text.trim() || `[${mediaType}]`).slice(0, 200),
      lastSenderUid: sender.uid,
      updatedAt: serverTimestamp(),
    });
    wsClient.send({
      type: 'message:created',
      roomId: `conv:${conv.id}`,
      id: docRef.id,
      payload: { text: text.trim(), senderName: sender.displayName, mediaUrl, mediaType },
    });
    for (const memberUid of conv.memberUids) {
      if (memberUid !== sender.uid) {
        void createNotification(
          memberUid,
          sender,
          'message',
          `${sender.displayName}: ${text.trim().slice(0, 60) || 'Nova media'}`,
          conv.id,
        );
      }
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `conversations/${conv.id}/messages`);
  }
}

export async function markMessageRead(convId: string, messageId: string, uid: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'conversations', convId, 'messages', messageId), {
      readBy: arrayUnion(uid),
    });
    wsClient.send({
      type: 'message:read',
      roomId: `conv:${convId}`,
      payload: { messageId },
    });
  } catch {
    // non-fatal
  }
}

export async function submitReport(params: {
  reporterUid: string;
  targetType: ReportItem['targetType'];
  targetId: string;
  reason: string;
  details: string;
  aiSeverity?: string;
}): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'reports'), {
      reporterUid: params.reporterUid,
      targetType: params.targetType,
      targetId: params.targetId.slice(0, 128),
      reason: params.reason.trim().slice(0, 120),
      details: params.details.trim().slice(0, 1000),
      status: 'open',
      aiSeverity: (params.aiSeverity || '').slice(0, 24),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'reports');
  }
}

export async function updateReportStatus(
  reportId: string,
  status: ReportItem['status'],
): Promise<void> {
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${reportId}`);
  }
}

export async function adminUpdateUser(
  targetUid: string,
  updates: Partial<Pick<UserProfile, 'isVerified' | 'isSuspended' | 'role'>>,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUid}`);
  }
}

export async function adminModeratePost(
  postId: string,
  status: PostItem['status'],
): Promise<void> {
  try {
    await updateDoc(doc(db, 'posts', postId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `posts/${postId}`);
  }
}

export async function createLiveRoom(
  host: UserProfile,
  title: string,
  category: string,
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'liveRooms'), {
      hostUid: host.uid,
      hostName: host.displayName.slice(0, 60),
      hostHandle: host.handle.slice(0, 24),
      hostAvatar: (host.avatarUrl || '').slice(0, 500),
      title: title.trim().slice(0, 120),
      category: category.trim().slice(0, 40),
      status: 'live',
      viewersCount: 1,
      startedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'liveRooms');
  }
}

export async function endLiveRoom(roomId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'liveRooms', roomId), { status: 'ended' });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `liveRooms/${roomId}`);
  }
}

export async function fetchPlatformSettings(): Promise<PlatformSettings | null> {
  try {
    const snap = await getDoc(doc(db, 'platform', 'settings'));
    return snap.exists() ? (snap.data() as PlatformSettings) : null;
  } catch {
    return null;
  }
}

export async function savePlatformSettings(
  adminUid: string,
  settings: Omit<PlatformSettings, 'updatedBy' | 'updatedAt'>,
): Promise<void> {
  try {
    await setDoc(doc(db, 'platform', 'settings'), {
      ...settings,
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'platform/settings');
  }
}

// BussuDjuntu AI server calls
export async function callAIDraft(topic: string, tone: string, language: Language) {
  const res = await authFetch('/api/ai/draft', {
    method: 'POST',
    body: JSON.stringify({ topic, tone, language }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'AI draft failed');
  return data as { improvedText: string; captions: string[]; hashtags: string[] };
}

export async function callAITranslate(text: string, targetLanguage: Language) {
  const res = await authFetch('/api/ai/translate', {
    method: 'POST',
    body: JSON.stringify({ text, targetLanguage }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'AI translation failed');
  return data as { translatedText: string; detectedLanguage: string };
}

export async function callAISummarize(text: string, language: Language) {
  const res = await authFetch('/api/ai/summarize', {
    method: 'POST',
    body: JSON.stringify({ text, language }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'AI summary failed');
  return data as { summary: string; keyPoints: string[] };
}

export async function callAIModerate(text: string, language: Language) {
  const res = await authFetch('/api/ai/moderate', {
    method: 'POST',
    body: JSON.stringify({ text, language }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'AI moderation failed');
  return data as {
    safe: boolean;
    isSpam: boolean;
    severity: 'low' | 'medium' | 'high';
    categories: string[];
    reason: string;
    recommendation: 'allow' | 'review' | 'block';
  };
}

export async function callAISemanticSearch(
  queryText: string,
  candidates: Array<{ id: string; text: string; kind: string }>,
  language: Language,
) {
  const res = await authFetch('/api/ai/search', {
    method: 'POST',
    body: JSON.stringify({ query: queryText, candidates, language }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'AI semantic search failed');
  return data as { rankedIds: string[]; explanation: string };
}

export async function callAIAdminAssist(
  metrics: Record<string, unknown>,
  question: string,
  language: Language,
) {
  const res = await authFetch('/api/ai/admin', {
    method: 'POST',
    body: JSON.stringify({ metrics, question, language }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'AI admin assist failed');
  return data as { briefing: string; priorities: string[]; suggestedActions: string[] };
}

export async function fetchAllReportsAdmin(): Promise<ReportItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(100)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReportItem, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reports');
  }
}

export async function fetchAllLiveRooms(): Promise<LiveRoomItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'liveRooms'), orderBy('startedAt', 'desc'), limit(30)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LiveRoomItem, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'liveRooms');
  }
}
