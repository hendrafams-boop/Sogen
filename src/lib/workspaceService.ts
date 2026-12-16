import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from './firebase';
import type {
  BioLinkRecord,
  BrandKitRecord,
  ConnectedAccountRecord,
  InboxCommentRecord,
  LeadEntryRecord,
  SavedTemplateRecord,
  SocialPostRecord,
  WorkspaceMemberRecord,
} from '../types';

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export async function ensureUserWorkspace(
  uid: string,
  displayName: string,
  email: string | null
): Promise<{workspaceId: string; workspaceName: string}> {
  const userPath = `users/${uid}`;
  let workspaceId = `ws_${uid.slice(0, 16)}`.replace(/[^a-zA-Z0-9_-]/g, '_');
  let workspaceName = displayName ? `Studio ${displayName.split(' ')[0]}` : 'Studio UMKM Saya';

  try {
    const userSnap = await getDoc(doc(db, 'users', uid));
    if (userSnap.exists()) {
      const data = userSnap.data();
      if (typeof data.defaultWorkspaceId === 'string' && data.defaultWorkspaceId) {
        workspaceId = data.defaultWorkspaceId;
      }
    } else {
      await setDoc(doc(db, 'users', uid), {
        uid,
        displayName: (displayName || 'Kreator SocialGen').slice(0, 100),
        email: (email || '').slice(0, 200),
        defaultWorkspaceId: workspaceId,
        language: 'id',
        theme: 'light',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userPath);
  }

  const wsPath = `workspaces/${workspaceId}`;
  try {
    const wsSnap = await getDoc(doc(db, 'workspaces', workspaceId));
    if (!wsSnap.exists()) {
      await setDoc(doc(db, 'workspaces', workspaceId), {
        name: workspaceName.slice(0, 80),
        ownerUid: uid,
        businessCategory: 'UMKM & Kreator Digital',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'workspaces', workspaceId, 'members', uid), {
        uid,
        displayName: (displayName || 'Owner').slice(0, 100),
        role: 'owner',
        addedBy: uid,
        createdAt: serverTimestamp(),
      });
    } else {
      workspaceName = String(wsSnap.data().name || workspaceName);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, wsPath);
  }

  return {workspaceId, workspaceName};
}

export async function listUserWorkspaces(uid: string): Promise<Array<{id: string; name: string}>> {
  const path = 'workspaces';
  try {
    const q = query(collection(db, path), where('ownerUid', '==', uid), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({id: d.id, name: String(d.data().name || 'Workspace')}));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function listPosts(workspaceId: string): Promise<SocialPostRecord[]> {
  const path = `workspaces/${workspaceId}/posts`;
  try {
    const q = query(collection(db, path), orderBy('updatedAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<SocialPostRecord, 'id'>)}));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveSocialPost(
  workspaceId: string,
  uid: string,
  post: Omit<SocialPostRecord, 'id' | 'authorUid' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const postId = existingId || makeSafeId('post');
  const path = `workspaces/${workspaceId}/posts/${postId}`;

  const safePayload = {
    title: post.title.trim().slice(0, 100),
    description: post.description.trim().slice(0, 500),
    postType: post.postType.slice(0, 40),
    mediaType: post.mediaType,
    aspectRatio: post.aspectRatio,
    platforms: post.platforms.slice(0, 7),
    caption: post.caption.slice(0, 2200),
    hashtags: post.hashtags.slice(0, 15).map((h) => String(h).slice(0, 60)),
    cta: post.cta.slice(0, 200),
    tone: post.tone,
    templateId: (post.templateId || 'tpl-kopi-umkm').slice(0, 64),
    textOverlay: (post.textOverlay || '').slice(0, 160),
    filterPreset: (post.filterPreset || 'none').slice(0, 40),
    visualPresetUrl: (post.visualPresetUrl || '').startsWith('data:')
      ? ''
      : (post.visualPresetUrl || '').slice(0, 500),
    isAiVisual: Boolean(post.isAiVisual),
    videoScript: (post.videoScript || '').slice(0, 3000),
    productTag: (post.productTag || '').slice(0, 120),
    scheduledAt: (post.scheduledAt || '').slice(0, 40),
    status: post.status,
    reviewNote: (post.reviewNote || '').slice(0, 300),
    views: Math.max(0, Number(post.views || 0)),
    likes: Math.max(0, Number(post.likes || 0)),
    comments: Math.max(0, Number(post.comments || 0)),
    shares: Math.max(0, Number(post.shares || 0)),
  };

  try {
    if (existingId) {
      await updateDoc(doc(db, 'workspaces', workspaceId, 'posts', postId), {
        ...safePayload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'workspaces', workspaceId, 'posts', postId), {
        ...safePayload,
        authorUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return postId;
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function updatePostApproval(
  workspaceId: string,
  postId: string,
  status: SocialPostRecord['status'],
  reviewNote: string
): Promise<void> {
  const path = `workspaces/${workspaceId}/posts/${postId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'posts', postId), {
      status,
      reviewNote: reviewNote.slice(0, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updatePostMetrics(
  workspaceId: string,
  postId: string,
  metrics: {views: number; likes: number; comments: number; shares: number}
): Promise<void> {
  const path = `workspaces/${workspaceId}/posts/${postId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'posts', postId), {
      views: Math.max(0, metrics.views),
      likes: Math.max(0, metrics.likes),
      comments: Math.max(0, metrics.comments),
      shares: Math.max(0, metrics.shares),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deletePost(workspaceId: string, postId: string): Promise<void> {
  const path = `workspaces/${workspaceId}/posts/${postId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'posts', postId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function getBrandKit(workspaceId: string): Promise<BrandKitRecord | null> {
  const path = `workspaces/${workspaceId}/brandKits/default`;
  try {
    const snap = await getDoc(doc(db, 'workspaces', workspaceId, 'brandKits', 'default'));
    if (!snap.exists()) return null;
    return {id: snap.id, ...(snap.data() as Omit<BrandKitRecord, 'id'>)};
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveBrandKit(
  workspaceId: string,
  uid: string,
  kit: Omit<BrandKitRecord, 'id' | 'ownerUid'>
): Promise<void> {
  const path = `workspaces/${workspaceId}/brandKits/default`;
  try {
    const existing = await getDoc(doc(db, 'workspaces', workspaceId, 'brandKits', 'default'));
    const payload = {
      brandName: kit.brandName.trim().slice(0, 80) || 'Brand Saya',
      primaryColor: kit.primaryColor.slice(0, 20),
      secondaryColor: kit.secondaryColor.slice(0, 20),
      fontPreference: kit.fontPreference.slice(0, 50),
      watermarkText: kit.watermarkText.slice(0, 60),
      autoWatermark: Boolean(kit.autoWatermark),
      updatedAt: serverTimestamp(),
    };
    if (existing.exists()) {
      await updateDoc(doc(db, 'workspaces', workspaceId, 'brandKits', 'default'), payload);
    } else {
      await setDoc(doc(db, 'workspaces', workspaceId, 'brandKits', 'default'), {
        ...payload,
        ownerUid: uid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function listTemplates(workspaceId: string): Promise<SavedTemplateRecord[]> {
  const path = `workspaces/${workspaceId}/templates`;
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<SavedTemplateRecord, 'id'>)}));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createTemplate(
  workspaceId: string,
  uid: string,
  tpl: Omit<SavedTemplateRecord, 'id' | 'authorUid'>
): Promise<string> {
  const id = makeSafeId('tpl');
  const path = `workspaces/${workspaceId}/templates/${id}`;
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'templates', id), {
      name: tpl.name.trim().slice(0, 80),
      postType: tpl.postType.slice(0, 40),
      tone: tpl.tone.slice(0, 30),
      templateStyle: tpl.templateStyle.slice(0, 50),
      captionTemplate: tpl.captionTemplate.slice(0, 1500),
      hashtagSet: tpl.hashtagSet.slice(0, 15).map((h) => String(h).slice(0, 50)),
      authorUid: uid,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteTemplate(workspaceId: string, id: string): Promise<void> {
  const path = `workspaces/${workspaceId}/templates/${id}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'templates', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function listAccounts(workspaceId: string): Promise<ConnectedAccountRecord[]> {
  const path = `workspaces/${workspaceId}/accounts`;
  try {
    const q = query(collection(db, path), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<ConnectedAccountRecord, 'id'>)}));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createAccount(
  workspaceId: string,
  uid: string,
  acc: Omit<ConnectedAccountRecord, 'id' | 'ownerUid'>
): Promise<string> {
  const id = makeSafeId('acc');
  const path = `workspaces/${workspaceId}/accounts/${id}`;
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'accounts', id), {
      platform: acc.platform,
      handle: acc.handle.trim().slice(0, 80),
      accountName: acc.accountName.trim().slice(0, 80),
      followersCount: Math.max(0, Number(acc.followersCount || 0)),
      status: acc.status,
      ownerUid: uid,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteAccount(workspaceId: string, id: string): Promise<void> {
  const path = `workspaces/${workspaceId}/accounts/${id}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'accounts', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function listBioLinks(workspaceId: string): Promise<BioLinkRecord[]> {
  const path = `workspaces/${workspaceId}/bioLinks`;
  try {
    const q = query(collection(db, path), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<BioLinkRecord, 'id'>)}));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createBioLink(
  workspaceId: string,
  uid: string,
  item: Omit<BioLinkRecord, 'id' | 'ownerUid'>
): Promise<string> {
  const id = makeSafeId('bio');
  const path = `workspaces/${workspaceId}/bioLinks/${id}`;
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'bioLinks', id), {
      label: item.label.trim().slice(0, 80),
      url: item.url.trim().slice(0, 300),
      category: (item.category || 'Toko').slice(0, 40),
      clicks: Math.max(0, Number(item.clicks || 0)),
      conversions: Math.max(0, Number(item.conversions || 0)),
      revenueIdr: Math.max(0, Number(item.revenueIdr || 0)),
      active: Boolean(item.active),
      ownerUid: uid,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateBioLinkStats(
  workspaceId: string,
  id: string,
  patch: Partial<Pick<BioLinkRecord, 'active' | 'clicks' | 'conversions' | 'revenueIdr'>>
): Promise<void> {
  const path = `workspaces/${workspaceId}/bioLinks/${id}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'bioLinks', id), patch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteBioLink(workspaceId: string, id: string): Promise<void> {
  const path = `workspaces/${workspaceId}/bioLinks/${id}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'bioLinks', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function listLeads(workspaceId: string): Promise<LeadEntryRecord[]> {
  const path = `workspaces/${workspaceId}/leads`;
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<LeadEntryRecord, 'id'>)}));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createLead(
  workspaceId: string,
  uid: string,
  lead: Omit<LeadEntryRecord, 'id' | 'ownerUid'>
): Promise<string> {
  const id = makeSafeId('lead');
  const path = `workspaces/${workspaceId}/leads/${id}`;
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'leads', id), {
      name: lead.name.trim().slice(0, 80),
      contact: lead.contact.trim().slice(0, 120),
      sourcePlatform: lead.sourcePlatform.slice(0, 40),
      campaignTitle: (lead.campaignTitle || '').slice(0, 100),
      estimatedValueIdr: Math.max(0, Number(lead.estimatedValueIdr || 0)),
      ownerUid: uid,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function listInboxComments(workspaceId: string): Promise<InboxCommentRecord[]> {
  const path = `workspaces/${workspaceId}/inboxComments`;
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<InboxCommentRecord, 'id'>)}));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createInboxComment(
  workspaceId: string,
  uid: string,
  comment: Omit<InboxCommentRecord, 'id' | 'ownerUid'>
): Promise<string> {
  const id = makeSafeId('cmt');
  const path = `workspaces/${workspaceId}/inboxComments/${id}`;
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'inboxComments', id), {
      platform: comment.platform,
      authorHandle: comment.authorHandle.trim().slice(0, 80),
      message: comment.message.trim().slice(0, 500),
      replyText: (comment.replyText || '').slice(0, 500),
      replied: Boolean(comment.replied),
      ownerUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function replyInboxComment(workspaceId: string, id: string, replyText: string): Promise<void> {
  const path = `workspaces/${workspaceId}/inboxComments/${id}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'inboxComments', id), {
      replyText: replyText.trim().slice(0, 500),
      replied: true,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function listMembers(workspaceId: string): Promise<WorkspaceMemberRecord[]> {
  const path = `workspaces/${workspaceId}/members`;
  try {
    const q = query(collection(db, path), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({id: d.id, ...(d.data() as Omit<WorkspaceMemberRecord, 'id'>)}));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addMember(
  workspaceId: string,
  addedByUid: string,
  member: {uid: string; displayName: string; role: 'owner' | 'editor' | 'reviewer'}
): Promise<void> {
  const safeUid = member.uid.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  const path = `workspaces/${workspaceId}/members/${safeUid}`;
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'members', safeUid), {
      uid: safeUid,
      displayName: member.displayName.trim().slice(0, 100),
      role: member.role,
      addedBy: addedByUid,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}
