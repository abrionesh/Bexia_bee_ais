import type { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  FIELD_LIMITS,
  type BrandProfile,
  type BusinessRecord,
  type EventLogItem,
  type PlanId,
  type PostItem,
  type PostStatus,
  type UserProfile,
} from '../types';

function clampStr(val: string | undefined | null, max: number, fallback = ''): string {
  const str = (val ?? fallback).toString().trim();
  return str.slice(0, max);
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `id_${Date.now()}`;
}

function sanitizeDate(raw: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : new Date().toISOString().slice(0, 10);
}

function sanitizeTime(raw: string): string {
  return /^\d{2}:\d{2}$/.test(raw) ? raw : '10:30';
}

function sanitizeServices(arr: string[]): string[] {
  return (Array.isArray(arr) ? arr : [])
    .map((s) => clampStr(s, FIELD_LIMITS.serviceItem))
    .filter(Boolean)
    .slice(0, FIELD_LIMITS.servicesMax);
}

function sanitizeQuestions(arr: string[]): string[] {
  return (Array.isArray(arr) ? arr : [])
    .map((q) => clampStr(q, FIELD_LIMITS.questionItem))
    .filter(Boolean)
    .slice(0, FIELD_LIMITS.questionsMax);
}

function sanitizeHashtags(arr: string[]): string[] {
  return (Array.isArray(arr) ? arr : [])
    .map((h) => {
      const clean = clampStr(h, FIELD_LIMITS.hashtagItem);
      if (!clean) return '';
      return clean.startsWith('#') ? clean : `#${clean}`;
    })
    .filter(Boolean)
    .slice(0, FIELD_LIMITS.hashtagsMax);
}

export async function ensureUserProfile(fbUser: FirebaseUser): Promise<UserProfile> {
  const userPath = `users/${fbUser.uid}`;
  const privatePath = `users/${fbUser.uid}/private/info`;
  const userRef = doc(db, 'users', fbUser.uid);
  const privateRef = doc(db, 'users', fbUser.uid, 'private', 'info');

  const isBootstrapAdmin =
    fbUser.email === BOOTSTRAP_ADMIN_EMAIL && fbUser.emailVerified === true;

  try {
    const snap = await getDoc(userRef);
    const privSnap = await getDoc(privateRef);

    if (!snap.exists()) {
      const displayName = clampStr(
        fbUser.displayName || fbUser.email?.split('@')[0] || 'Usuario BexIA',
        120,
        'Usuario BexIA'
      );
      const role = isBootstrapAdmin ? 'admin' : 'usuario';

      await setDoc(userRef, {
        uid: fbUser.uid,
        displayName,
        role,
        plan: 'inicial',
        planStatus: 'activo',
        simulatedCardLast4: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await setDoc(privateRef, {
        email: clampStr(fbUser.email || 'sin-correo@bexia.es', 180),
        billingName: displayName,
        taxId: '',
        updatedAt: serverTimestamp(),
      });

      return {
        uid: fbUser.uid,
        displayName,
        email: fbUser.email || '',
        emailVerified: fbUser.emailVerified,
        role,
        plan: 'inicial',
        planStatus: 'activo',
        simulatedCardLast4: '',
      };
    }

    const data = snap.data();
    if (!privSnap.exists() && fbUser.email) {
      await setDoc(privateRef, {
        email: clampStr(fbUser.email, 180),
        billingName: clampStr(data.displayName || 'Usuario BexIA', 140),
        taxId: '',
        updatedAt: serverTimestamp(),
      });
    }

    return {
      uid: fbUser.uid,
      displayName: String(data.displayName || fbUser.displayName || 'Usuario BexIA'),
      email: fbUser.email || (privSnap.exists() ? String(privSnap.data().email || '') : ''),
      emailVerified: fbUser.emailVerified,
      role: isBootstrapAdmin || data.role === 'admin' ? 'admin' : 'usuario',
      plan: (data.plan as PlanId) || 'inicial',
      planStatus: data.planStatus || 'activo',
      simulatedCardLast4: String(data.simulatedCardLast4 || ''),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath || privatePath);
  }
}

export function subscribeUserBusinesses(
  uid: string,
  isAdmin: boolean,
  onData: (businesses: BusinessRecord[]) => void
): Unsubscribe {
  const path = 'businesses';
  const q = isAdmin
    ? query(collection(db, path))
    : query(collection(db, path), where('ownerId', '==', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: BusinessRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId || ''),
          name: String(data.name || ''),
          websiteUrl: String(data.websiteUrl || ''),
          sector: String(data.sector || ''),
          valueProposition: String(data.valueProposition || ''),
          services: Array.isArray(data.services) ? data.services.map(String) : [],
          tone: String(data.tone || ''),
          targetAudience: String(data.targetAudience || ''),
          missingInfoQuestions: Array.isArray(data.missingInfoQuestions)
            ? data.missingInfoQuestions.map(String)
            : [],
          confirmedDetails: String(data.confirmedDetails || ''),
          status: data.status || 'listo',
          isDemo: Boolean(data.isDemo),
          createdAt: data.createdAt?.toDate?.()?.toISOString?.() || '',
          updatedAt: data.updatedAt?.toDate?.()?.toISOString?.() || '',
        };
      });
      list.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeBusinessPosts(
  businessId: string,
  uid: string,
  isAdmin: boolean,
  onData: (posts: PostItem[]) => void
): Unsubscribe {
  const path = 'posts';
  const q = isAdmin
    ? query(collection(db, path), where('businessId', '==', businessId))
    : query(
        collection(db, path),
        where('businessId', '==', businessId),
        where('ownerId', '==', uid)
      );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: PostItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          businessId: String(data.businessId || ''),
          ownerId: String(data.ownerId || ''),
          index: Number(data.index || 1),
          blockId: data.blockId,
          blockLabel: String(data.blockLabel || ''),
          platform: data.platform === 'facebook' ? 'facebook' : 'instagram',
          format: data.format || 'post',
          headline: String(data.headline || ''),
          bodyText: String(data.bodyText || ''),
          caption: String(data.caption || ''),
          hashtags: Array.isArray(data.hashtags) ? data.hashtags.map(String) : [],
          cta: String(data.cta || ''),
          imageSuggestion: String(data.imageSuggestion || ''),
          scheduledDate: String(data.scheduledDate || ''),
          scheduledTime: String(data.scheduledTime || ''),
          status: (data.status as PostStatus) || 'borrador',
          errorReason: String(data.errorReason || ''),
          metaReadyPayload: data.metaReadyPayload || {
            endpoint: 'POST /v21.0/{ig-user-id}/media',
            channel: 'instagram',
            publishMode: 'simulated',
            readyForGraphApi: true,
          },
        };
      });
      list.sort((a, b) => a.index - b.index);
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function fetchBusinessPostsOnce(
  businessId: string,
  uid: string,
  isAdmin: boolean
): Promise<PostItem[]> {
  const path = 'posts';
  const q = isAdmin
    ? query(collection(db, path), where('businessId', '==', businessId))
    : query(
        collection(db, path),
        where('businessId', '==', businessId),
        where('ownerId', '==', uid)
      );

  try {
    const snapshot = await getDocs(q);
    const list: PostItem[] = snapshot.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        businessId: String(data.businessId || ''),
        ownerId: String(data.ownerId || ''),
        index: Number(data.index || 1),
        blockId: data.blockId,
        blockLabel: String(data.blockLabel || ''),
        platform: data.platform === 'facebook' ? 'facebook' : 'instagram',
        format: data.format || 'post',
        headline: String(data.headline || ''),
        bodyText: String(data.bodyText || ''),
        caption: String(data.caption || ''),
        hashtags: Array.isArray(data.hashtags) ? data.hashtags.map(String) : [],
        cta: String(data.cta || ''),
        imageSuggestion: String(data.imageSuggestion || ''),
        scheduledDate: String(data.scheduledDate || ''),
        scheduledTime: String(data.scheduledTime || ''),
        status: (data.status as PostStatus) || 'borrador',
        errorReason: String(data.errorReason || ''),
        metaReadyPayload: data.metaReadyPayload || {
          endpoint: 'POST /v21.0/{ig-user-id}/media',
          channel: 'instagram',
          publishMode: 'simulated',
          readyForGraphApi: true,
        },
      };
    });
    list.sort((a, b) => a.index - b.index);
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeEvents(
  uid: string,
  isAdmin: boolean,
  onData: (events: EventLogItem[]) => void
): Unsubscribe {
  const path = 'events';
  const q = isAdmin
    ? query(collection(db, path))
    : query(collection(db, path), where('ownerId', '==', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: EventLogItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId || ''),
          businessId: String(data.businessId || ''),
          postId: String(data.postId || ''),
          eventType: data.eventType,
          platform: data.platform || 'system',
          status: data.status || 'ok',
          summary: String(data.summary || ''),
          metaEndpointPreview: String(data.metaEndpointPreview || ''),
          createdAtIso: data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
        };
      });
      list.sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeAdminUsers(onData: (users: UserProfile[]) => void): Unsubscribe {
  const path = 'users';
  return onSnapshot(
    query(collection(db, path)),
    (snapshot) => {
      const list: UserProfile[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          uid: d.id,
          displayName: String(data.displayName || 'Usuario'),
          email: '',
          emailVerified: true,
          role: data.role === 'admin' ? 'admin' : 'usuario',
          plan: (data.plan as PlanId) || 'inicial',
          planStatus: data.planStatus || 'activo',
          simulatedCardLast4: String(data.simulatedCardLast4 || ''),
        };
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function saveNewBusinessAndPosts(
  uid: string,
  brand: BrandProfile,
  posts: Omit<PostItem, 'id' | 'businessId' | 'ownerId'>[],
  isDemo = false
): Promise<{ businessId: string; posts: PostItem[] }> {
  const businessId = sanitizeId(`biz_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const bizPath = `businesses/${businessId}`;

  try {
    // Paso 1: Crear primero el negocio padre para satisfacer el Master Gate en firestore.rules
    await setDoc(doc(db, 'businesses', businessId), {
      ownerId: uid,
      name: clampStr(brand.name, FIELD_LIMITS.businessName, 'Mi negocio'),
      websiteUrl: clampStr(brand.websiteUrl, FIELD_LIMITS.websiteUrl, 'https://ejemplo.es'),
      sector: clampStr(brand.sector, FIELD_LIMITS.sector, 'Servicios'),
      valueProposition: clampStr(brand.valueProposition, FIELD_LIMITS.valueProposition),
      services: sanitizeServices(brand.services),
      tone: clampStr(brand.tone, FIELD_LIMITS.tone, 'Cercano y profesional'),
      targetAudience: clampStr(brand.targetAudience, FIELD_LIMITS.targetAudience),
      missingInfoQuestions: sanitizeQuestions(brand.missingInfoQuestions),
      confirmedDetails: clampStr(brand.confirmedDetails, FIELD_LIMITS.confirmedDetails),
      status: 'listo',
      isDemo,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Paso 2: Guardar las 20 publicaciones, franjas de calendario y evento inicial en lote
    const batch = writeBatch(db);
    const createdPosts: PostItem[] = [];

    for (const p of posts.slice(0, 20)) {
      const postId = sanitizeId(`${businessId}_p${p.index}`);
      const schedDate = sanitizeDate(p.scheduledDate);
      const schedTime = sanitizeTime(p.scheduledTime);
      const platform = p.platform === 'facebook' ? 'facebook' : 'instagram';

      const payload = {
        businessId,
        ownerId: uid,
        index: Number(p.index),
        blockId: p.blockId,
        blockLabel: clampStr(p.blockLabel, 120),
        platform,
        format: p.format || 'post',
        headline: clampStr(p.headline, FIELD_LIMITS.headline, `Publicación ${p.index}`),
        bodyText: clampStr(p.bodyText, FIELD_LIMITS.bodyText),
        caption: clampStr(p.caption, FIELD_LIMITS.caption),
        hashtags: sanitizeHashtags(p.hashtags),
        cta: clampStr(p.cta, FIELD_LIMITS.cta),
        imageSuggestion: clampStr(p.imageSuggestion, FIELD_LIMITS.imageSuggestion),
        scheduledDate: schedDate,
        scheduledTime: schedTime,
        status: (p.status as PostStatus) || 'borrador',
        errorReason: clampStr(p.errorReason, FIELD_LIMITS.errorReason),
        metaReadyPayload: {
          endpoint:
            platform === 'instagram'
              ? 'POST /v21.0/{ig-user-id}/media'
              : 'POST /v21.0/{page-id}/feed',
          channel: platform,
          publishMode: 'simulated' as const,
          readyForGraphApi: true,
        },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      batch.set(doc(db, 'posts', postId), payload);

      batch.set(doc(db, 'calendarSlots', postId), {
        businessId,
        ownerId: uid,
        postId,
        date: schedDate,
        time: schedTime,
        platform,
        title: clampStr(p.headline, FIELD_LIMITS.headline, `Publicación ${p.index}`),
        status: (p.status as PostStatus) || 'borrador',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      createdPosts.push({
        id: postId,
        ...payload,
        createdAt: undefined,
        updatedAt: undefined,
      } as unknown as PostItem);
    }

    const eventId = sanitizeId(`ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
    batch.set(doc(db, 'events', eventId), {
      ownerId: uid,
      businessId,
      postId: '',
      eventType: 'posts_generated',
      platform: 'system',
      status: 'ok',
      summary: clampStr(
        `Generadas ${createdPosts.length} publicaciones para ${brand.name}.`,
        FIELD_LIMITS.summary
      ),
      metaEndpointPreview: 'BEXIA_PIPELINE /generate-20',
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return { businessId, posts: createdPosts };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, bizPath);
  }
}

export async function updateBusinessBrand(
  businessId: string,
  brand: BrandProfile
): Promise<void> {
  const path = `businesses/${businessId}`;
  try {
    await updateDoc(doc(db, 'businesses', businessId), {
      name: clampStr(brand.name, FIELD_LIMITS.businessName, 'Mi negocio'),
      websiteUrl: clampStr(brand.websiteUrl, FIELD_LIMITS.websiteUrl),
      sector: clampStr(brand.sector, FIELD_LIMITS.sector),
      valueProposition: clampStr(brand.valueProposition, FIELD_LIMITS.valueProposition),
      services: sanitizeServices(brand.services),
      tone: clampStr(brand.tone, FIELD_LIMITS.tone),
      targetAudience: clampStr(brand.targetAudience, FIELD_LIMITS.targetAudience),
      missingInfoQuestions: sanitizeQuestions(brand.missingInfoQuestions),
      confirmedDetails: clampStr(brand.confirmedDetails, FIELD_LIMITS.confirmedDetails),
      status: 'listo',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updatePostInFirestore(
  post: PostItem,
  updates: Partial<PostItem>,
  eventInfo?: {
    eventType: EventLogItem['eventType'];
    status: EventLogItem['status'];
    summary: string;
    metaEndpointPreview: string;
  }
): Promise<void> {
  const path = `posts/${post.id}`;
  try {
    const batch = writeBatch(db);
    const nextPlatform = updates.platform || post.platform;
    const nextDate = sanitizeDate(updates.scheduledDate ?? post.scheduledDate);
    const nextTime = sanitizeTime(updates.scheduledTime ?? post.scheduledTime);
    const nextStatus = updates.status ?? post.status;
    const nextHeadline = clampStr(updates.headline ?? post.headline, FIELD_LIMITS.headline);

    batch.update(doc(db, 'posts', post.id), {
      headline: nextHeadline,
      bodyText: clampStr(updates.bodyText ?? post.bodyText, FIELD_LIMITS.bodyText),
      caption: clampStr(updates.caption ?? post.caption, FIELD_LIMITS.caption),
      hashtags: sanitizeHashtags(updates.hashtags ?? post.hashtags),
      cta: clampStr(updates.cta ?? post.cta, FIELD_LIMITS.cta),
      imageSuggestion: clampStr(
        updates.imageSuggestion ?? post.imageSuggestion,
        FIELD_LIMITS.imageSuggestion
      ),
      platform: nextPlatform,
      format: updates.format ?? post.format,
      scheduledDate: nextDate,
      scheduledTime: nextTime,
      status: nextStatus,
      errorReason: clampStr(updates.errorReason ?? post.errorReason, FIELD_LIMITS.errorReason),
      metaReadyPayload: {
        endpoint:
          nextPlatform === 'instagram'
            ? 'POST /v21.0/{ig-user-id}/media'
            : 'POST /v21.0/{page-id}/feed',
        channel: nextPlatform,
        publishMode: 'simulated',
        readyForGraphApi: true,
      },
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'calendarSlots', post.id), {
      date: nextDate,
      time: nextTime,
      platform: nextPlatform,
      title: nextHeadline,
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });

    if (eventInfo) {
      const eventId = sanitizeId(`ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
      batch.set(doc(db, 'events', eventId), {
        ownerId: post.ownerId,
        businessId: post.businessId,
        postId: post.id,
        eventType: eventInfo.eventType,
        platform: nextPlatform,
        status: eventInfo.status,
        summary: clampStr(eventInfo.summary, FIELD_LIMITS.summary),
        metaEndpointPreview: clampStr(eventInfo.metaEndpointPreview, 300),
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function upgradeUserPlanSimulated(
  uid: string,
  businessId: string,
  plan: PlanId,
  cardLast4: string
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      plan,
      planStatus: 'activo',
      simulatedCardLast4: cardLast4.replace(/\D/g, '').slice(-4).padStart(4, '0'),
      updatedAt: serverTimestamp(),
    });

    const eventId = sanitizeId(`ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
    batch.set(doc(db, 'events', eventId), {
      ownerId: uid,
      businessId: sanitizeId(businessId || 'sistema'),
      postId: '',
      eventType: 'plan_upgraded',
      platform: 'system',
      status: 'ok',
      summary: `Cambio de plan simulado a "${plan.toUpperCase()}".`,
      metaEndpointPreview: 'BEXIA_BILLING /simulate-checkout',
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function logFirestoreEvent(params: {
  ownerId: string;
  businessId: string;
  postId?: string;
  eventType: EventLogItem['eventType'];
  platform: EventLogItem['platform'];
  status: EventLogItem['status'];
  summary: string;
  metaEndpointPreview: string;
}): Promise<void> {
  const eventId = sanitizeId(`ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `events/${eventId}`;
  try {
    await setDoc(doc(db, 'events', eventId), {
      ownerId: params.ownerId,
      businessId: sanitizeId(params.businessId || 'sistema'),
      postId: clampStr(params.postId || '', 128),
      eventType: params.eventType,
      platform: params.platform,
      status: params.status,
      summary: clampStr(params.summary, FIELD_LIMITS.summary),
      metaEndpointPreview: clampStr(params.metaEndpointPreview, 300),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeSystemAiConfig(
  onData: (config: import('../types').AdminAiConfig | null) => void
): Unsubscribe {
  const path = 'systemConfig/ai_settings';
  return onSnapshot(
    doc(db, 'systemConfig', 'ai_settings'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const d = snap.data();
      onData({
        models: Array.isArray(d.models) ? d.models : [],
        dailyBudgetEur: typeof d.dailyBudgetEur === 'number' ? d.dailyBudgetEur : 0.25,
        localHtmlOnlyByDefault: Boolean(d.localHtmlOnlyByDefault ?? true),
        allowPaidAiFallback: Boolean(d.allowPaidAiFallback ?? false),
        defaultVariantCount:
          d.defaultVariantCount === 1 || d.defaultVariantCount === 5 ? d.defaultVariantCount : 3,
        updatedAtIso: d.updatedAt?.toDate?.()?.toISOString?.() || '',
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function saveSystemAiConfig(
  config: import('../types').AdminAiConfig
): Promise<void> {
  const path = 'systemConfig/ai_settings';
  try {
    const cleanModels = config.models.slice(0, 12).map((m, idx) => ({
      id: sanitizeId(m.id),
      provider: m.provider,
      modelName: clampStr(m.modelName, 120, 'modelo'),
      label: clampStr(m.label, 120, 'Modelo'),
      enabled: Boolean(m.enabled),
      priority: Math.max(1, Math.min(50, Math.round(idx + 1))),
      costTier: m.costTier,
      inputRateEurPer1M: Math.max(0, Math.min(100, Number(m.inputRateEurPer1M) || 0)),
      outputRateEurPer1M: Math.max(0, Math.min(100, Number(m.outputRateEurPer1M) || 0)),
      notes: clampStr(m.notes, 240),
    }));

    await setDoc(doc(db, 'systemConfig', 'ai_settings'), {
      models: cleanModels,
      dailyBudgetEur: Math.max(0, Math.min(1000, Number(config.dailyBudgetEur) || 0)),
      localHtmlOnlyByDefault: Boolean(config.localHtmlOnlyByDefault),
      allowPaidAiFallback: Boolean(config.allowPaidAiFallback),
      defaultVariantCount:
        config.defaultVariantCount === 1 || config.defaultVariantCount === 5
          ? config.defaultVariantCount
          : 3,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeMessageTemplates(
  isAdmin: boolean,
  onData: (templates: import('../types').MessageTemplateRecord[]) => void
): Unsubscribe {
  const path = 'messageTemplates';
  const q = isAdmin
    ? query(collection(db, path))
    : query(collection(db, path), where('active', '==', true));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: import('../types').MessageTemplateRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          platform: data.platform === 'facebook' ? 'facebook' : 'instagram',
          format: data.format || 'post',
          blockId: data.blockId || 'propuesta_valor',
          title: String(data.title || ''),
          skeletonHeadline: String(data.skeletonHeadline || ''),
          skeletonBody: String(data.skeletonBody || ''),
          skeletonCaption: String(data.skeletonCaption || ''),
          skeletonCta: String(data.skeletonCta || ''),
          variants: Array.isArray(data.variants) ? data.variants.map(String).slice(0, 5) : [],
          active: Boolean(data.active),
          updatedAtIso: data.updatedAt?.toDate?.()?.toISOString?.() || '',
        };
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function saveMessageTemplate(
  tpl: import('../types').MessageTemplateRecord
): Promise<void> {
  const cleanId = sanitizeId(tpl.id);
  const path = `messageTemplates/${cleanId}`;
  try {
    await setDoc(doc(db, 'messageTemplates', cleanId), {
      id: cleanId,
      platform: tpl.platform === 'facebook' ? 'facebook' : 'instagram',
      format: tpl.format,
      blockId: tpl.blockId,
      title: clampStr(tpl.title, 140, 'Plantilla'),
      skeletonHeadline: clampStr(tpl.skeletonHeadline, 240),
      skeletonBody: clampStr(tpl.skeletonBody, 1200),
      skeletonCaption: clampStr(tpl.skeletonCaption, 1500),
      skeletonCta: clampStr(tpl.skeletonCta, 280),
      variants: (Array.isArray(tpl.variants) ? tpl.variants : [])
        .map((v) => clampStr(v, 1000))
        .filter(Boolean)
        .slice(0, 5),
      active: Boolean(tpl.active),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
