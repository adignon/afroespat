import { z } from 'zod';
import {
  BlockerTarget,
  GuideStatus,
  Phase,
  PlanCode,
  StepCategory,
  UserOrigin,
} from '../enums/generated.js';
import { cursorQuerySchema, pageSchema, uuidSchema } from './pagination.js';

/**
 * Administration — contenu, annonces, drapeaux, modèles de parcours et guides.
 *
 * AJOUT du lot « administration et contenu légal » : ces schémas sont ceux des
 * routes que 15 §7 promettait (`/pages`, `/announcements`, `/flags`,
 * `/users/:id/{note,delete-now,export}`, `/stats/migrations`, `/impact/export`) et
 * que 03 §5.2 et 05 §4 renvoient à l'administration (`/journey-templates/*`,
 * `/guides`). Même règle que `admin.ts` : `packages/shared` est la source unique,
 * le front importe ces bornes au lieu de les recopier.
 */

// ── Pages statiques (15 §4.1) ───────────────────────────────────────────────

/** Les deux documents dont une nouvelle version redemande le consentement (01 §2.10). */
export const CONSENT_PAGE_SLUGS = ['cgu', 'confidentialite'] as const;

/** Les quatre pages légales que la plateforme doit porter (01 §2.10, mentions LCEN, cookies). */
export const LEGAL_PAGE_SLUGS = ['cgu', 'confidentialite', 'cookies', 'mentions-legales'] as const;

export const PAGE_BODY_MAX = 200_000;

export const pageSlugSchema = z
  .string()
  .trim()
  .min(2)
  .max(60)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Lettres minuscules, chiffres et tirets.');

/** Un brouillon : le titre, le corps en Markdown, et un résumé des changements. */
export const pageDraftSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    body: z.string().min(1).max(PAGE_BODY_MAX),
    changelog: z.string().trim().min(1).max(500).optional(),
  })
  .strict();
export type PageDraft = z.infer<typeof pageDraftSchema>;

export const pageCreateSchema = pageDraftSchema.extend({ slug: pageSlugSchema }).strict();
export type PageCreate = z.infer<typeof pageCreateSchema>;

/** `GET /pages/:slug` — la page EN VIGUEUR, telle que la lisent les membres. */
export const staticPagePublicSchema = z.object({
  slug: z.string(),
  title: z.string(),
  body: z.string(),
  /** Le numéro de la version en vigueur, en chaîne (`consents.version`). */
  version: z.string(),
  publishedAt: z.string(),
});
export type StaticPagePublic = z.infer<typeof staticPagePublicSchema>;

// ── Annonces (15 §4.2) ──────────────────────────────────────────────────────

/** Le ciblage : « villes, pays, phases, plans » — un tableau vide ou absent veut dire tous. */
export const audienceSchema = z
  .object({
    cityIds: z.array(uuidSchema).max(200).optional(),
    countryIds: z.array(uuidSchema).max(200).optional(),
    phases: z.array(z.enum(Phase)).max(10).optional(),
    plans: z.array(z.enum(PlanCode)).max(10).optional(),
  })
  .strict();
export type Audience = z.infer<typeof audienceSchema>;

export const ANNOUNCEMENT_TITLE_MAX = 120;
export const ANNOUNCEMENT_BODY_MAX = 500;

export const announcementWriteSchema = z
  .object({
    title: z.string().trim().min(1).max(ANNOUNCEMENT_TITLE_MAX),
    body: z.string().trim().min(1).max(ANNOUNCEMENT_BODY_MAX),
    target: audienceSchema.nullable().optional(),
    startsAt: z.coerce.date(),
    endsAt: z.coerce.date().nullable().optional(),
  })
  .strict()
  .refine((v) => v.endsAt === null || v.endsAt === undefined || v.endsAt > v.startsAt, {
    message: 'La fin doit suivre le début.',
    path: ['endsAt'],
  });
export type AnnouncementWrite = z.infer<typeof announcementWriteSchema>;

export const announcementListQuerySchema = cursorQuerySchema
  .extend({ state: z.enum(['active', 'upcoming', 'ended', 'all']).default('all') })
  .strict();
export type AnnouncementListQuery = z.infer<typeof announcementListQuerySchema>;

/** `GET /announcements/active` — l'annonce du membre, ou `null`. */
export const activeAnnouncementSchema = z.object({
  announcement: z
    .object({ id: z.string(), title: z.string(), body: z.string(), startsAt: z.string() })
    .nullable(),
});
export type ActiveAnnouncement = z.infer<typeof activeAnnouncementSchema>;

// ── Feature flags (15 §4.3) ─────────────────────────────────────────────────

export const flagKeySchema = z
  .string()
  .trim()
  .min(2)
  .max(80)
  .regex(/^[a-z0-9]+(?:[._-][a-z0-9]+)*$/, 'Minuscules, chiffres, points, tirets et soulignés.');

export const flagWriteSchema = z
  .object({
    key: flagKeySchema,
    isEnabled: z.boolean(),
    /** 0 à 100 : la part des membres concernés, par hachage stable de l'identifiant. */
    rolloutPct: z.number().int().min(0).max(100).default(100),
    conditions: audienceSchema.nullable().optional(),
  })
  .strict();
export type FlagWrite = z.infer<typeof flagWriteSchema>;

export const flagUpdateSchema = z
  .object({
    isEnabled: z.boolean().optional(),
    rolloutPct: z.number().int().min(0).max(100).optional(),
    conditions: audienceSchema.nullable().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: 'Rien à modifier.' });
export type FlagUpdate = z.infer<typeof flagUpdateSchema>;

/** `GET /me/flags` — l'état de chaque drapeau pour CE membre. */
export const myFlagsSchema = z.object({ flags: z.record(z.string(), z.boolean()) });
export type MyFlags = z.infer<typeof myFlagsSchema>;

// ── Fiche membre : note, suppression immédiate, export (15 §3.2) ────────────

export const MEMBER_NOTE_MAX = 2000;

/** Suppression immédiate : le motif ET la saisie du pseudo (15 §3.2). */
export const memberDeleteNowSchema = z
  .object({
    reason: z.string().trim().min(20).max(500),
    confirmHandle: z.string().trim().min(1).max(60),
  })
  .strict();
export type MemberDeleteNow = z.infer<typeof memberDeleteNowSchema>;

/**
 * SUPPRESSION DÉFINITIVE d'un compte et de ses contenus — pas l'anonymisation RGPD ci-dessus, qui garde la ligne
 * du membre (« Membre supprimé ») et laisse ses contenus lisibles. Ici tout part : le compte, ses publications,
 * événements, guides, parcours, annonces, conversations privées. Elle n'est permise que pour un compte qui ne
 * porte aucune preuve légale à conserver (voir `MEMBER_ERASE_NOT_ALLOWED`).
 *
 * `dryRun` : le travail est fait dans une transaction qu'on ANNULE à la fin, et la réponse dit ce qui aurait été
 * supprimé. C'est l'aperçu avant de confirmer.
 */
export const memberEraseSchema = z
  .object({
    reason: z.string().trim().min(20).max(500),
    confirmHandle: z.string().trim().min(1).max(60),
    dryRun: z.boolean().optional(),
  })
  .strict();
export type MemberErase = z.infer<typeof memberEraseSchema>;

/** Le même geste sur plusieurs comptes : on confirme par le NOMBRE de comptes, pas par un pseudo. */
export const MEMBER_BULK_ERASE_MAX = 100;
export const memberBulkEraseSchema = z
  .object({
    ids: z.array(z.string().uuid()).min(1).max(MEMBER_BULK_ERASE_MAX),
    reason: z.string().trim().min(20).max(500),
    confirmCount: z.number().int().min(1).max(MEMBER_BULK_ERASE_MAX),
    dryRun: z.boolean().optional(),
  })
  .strict();
export type MemberBulkErase = z.infer<typeof memberBulkEraseSchema>;

/** Ce qu'une suppression définitive a retiré (ou retirerait, en aperçu), compte par compte. */
export const memberEraseResultSchema = z
  .object({
    userId: z.string().uuid(),
    handle: z.string(),
    dryRun: z.boolean(),
    removed: z.record(z.number().int()),
  })
  .strict();
export type MemberEraseResult = z.infer<typeof memberEraseResultSchema>;

export const memberBulkEraseResultSchema = z
  .object({
    dryRun: z.boolean(),
    erased: z.array(memberEraseResultSchema),
    refused: z.array(z.object({ userId: z.string().uuid(), code: z.string(), message: z.string() }).strict()),
  })
  .strict();
export type MemberBulkEraseResult = z.infer<typeof memberBulkEraseResultSchema>;
export const memberNoteSchema = z.object({ body: z.string().trim().min(1).max(MEMBER_NOTE_MAX) }).strict();
export type MemberNoteInput = z.infer<typeof memberNoteSchema>;

// ── Modèles de parcours (03 §5.2) ───────────────────────────────────────────

export const templateCodeSchema = z
  .string()
  .trim()
  .min(2)
  .max(40)
  .regex(/^[A-Z][A-Z0-9_]*$/, 'Majuscules, chiffres et soulignés.');

export const templateWriteSchema = z
  .object({
    code: templateCodeSchema,
    nameFr: z.string().trim().min(1).max(120),
    description: z.string().trim().max(500).nullable().optional(),
    targetPhase: z.enum(Phase),
    icon: z.string().trim().max(40).nullable().optional(),
    isActive: z.boolean().default(true),
    sortOrder: z.number().int().min(0).max(1000).default(100),
    createsJourney: z.boolean().default(true),
  })
  .strict();
export type TemplateWrite = z.infer<typeof templateWriteSchema>;
export const templateUpdateSchema = templateWriteSchema
  .partial()
  .omit({ code: true })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: 'Rien à modifier.' });
export type TemplateUpdate = z.infer<typeof templateUpdateSchema>;

export const stepDefinitionWriteSchema = z
  .object({
    code: templateCodeSchema,
    nameFr: z.string().trim().min(1).max(160),
    description: z.string().trim().max(1000).nullable().optional(),
    category: z.enum(StepCategory),
    defaultDurationDays: z.number().int().min(0).max(1500).nullable().optional(),
    guideId: uuidSchema.nullable().optional(),
    blockerTarget: z.enum(BlockerTarget).default('NONE'),
    blockerTemplate: z.string().trim().max(1000).nullable().optional(),
    isMajorMilestone: z.boolean().default(false),
    isRisky: z.boolean().default(false),
    riskMessage: z.string().trim().max(500).nullable().optional(),
    documentChecklist: z.array(z.string().trim().min(1).max(160)).max(40).default([]),
  })
  .strict();
export type StepDefinitionWrite = z.infer<typeof stepDefinitionWriteSchema>;
export const stepDefinitionUpdateSchema = stepDefinitionWriteSchema
  .partial()
  .omit({ code: true })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: 'Rien à modifier.' });
export type StepDefinitionUpdate = z.infer<typeof stepDefinitionUpdateSchema>;

export const versionCreateSchema = z
  .object({
    /** Null = version générique ; un pays = déclinaison par pays d'origine. */
    originCountryId: uuidSchema.nullable().optional(),
    /** Part de la version publiée la plus proche (03 §5.2 : « copie de la version publiée ou vide »). */
    copyPublished: z.boolean().default(true),
    changelog: z.string().trim().max(1000).nullable().optional(),
  })
  .strict();
export type VersionCreate = z.infer<typeof versionCreateSchema>;

/**
 * La composition ORDONNÉE d'une version : l'ordre du tableau est la position.
 * Les dépendances désignent les étapes par leur INDEX dans ce tableau — les
 * lignes `template_steps` sont recréées à chaque enregistrement, leurs
 * identifiants ne sont donc pas stables.
 */
export const versionStepsSchema = z
  .object({
    steps: z
      .array(
        z
          .object({
            stepDefinitionId: uuidSchema,
            isOptional: z.boolean().default(false),
            /** Négatif = après l'arrivée. */
            daysBeforeArrival: z.number().int().min(-1500).max(1500).nullable().optional(),
            overrides: z
              .object({
                nameFr: z.string().trim().min(1).max(160).optional(),
                blockerTemplate: z.string().trim().max(1000).optional(),
              })
              .strict()
              .nullable()
              .optional(),
          })
          .strict(),
      )
      .max(60),
    dependencies: z
      .array(z.object({ step: z.number().int().min(0).max(59), dependsOn: z.number().int().min(0).max(59) }).strict())
      .max(200)
      .default([]),
    changelog: z.string().trim().max(1000).nullable().optional(),
  })
  .strict();
export type VersionSteps = z.infer<typeof versionStepsSchema>;

export const versionPublishSchema = z
  .object({ changelog: z.string().trim().min(1).max(1000).optional() })
  .strict();
export type VersionPublish = z.infer<typeof versionPublishSchema>;

export const correctionQuerySchema = cursorQuerySchema
  .extend({ status: z.enum(['PENDING', 'ACCEPTED', 'REJECTED']).default('PENDING') })
  .strict();
export type CorrectionQuery = z.infer<typeof correctionQuerySchema>;

export const correctionDecisionSchema = z.discriminatedUnion('decision', [
  z.object({ decision: z.literal('ACCEPT') }).strict(),
  z
    .object({
      decision: z.literal('REJECT'),
      reason: z.string().trim().min(10, 'Un motif d’au moins 10 caractères.').max(500),
    })
    .strict(),
]);
export type CorrectionDecision = z.infer<typeof correctionDecisionSchema>;

// ── Guides, côté équipe (05 §4) ─────────────────────────────────────────────

export const adminGuidesQuerySchema = cursorQuerySchema
  .extend({
    status: z.enum(GuideStatus).optional(),
    /** `flagged` : signalés obsolètes ; `escalated` : propositions escaladées. */
    view: z.enum(['all', 'flagged']).default('all'),
  })
  .strict();
export type AdminGuidesQuery = z.infer<typeof adminGuidesQuerySchema>;

export const adminGuideStatusSchema = z
  .object({
    status: z.enum(['FLAGGED', 'UNPUBLISHED', 'PUBLISHED']),
    reason: z.string().trim().min(10).max(500),
  })
  .strict();
export type AdminGuideStatus = z.infer<typeof adminGuideStatusSchema>;

export const adminGuideRevertSchema = z
  .object({ versionId: uuidSchema, reason: z.string().trim().min(10).max(500) })
  .strict();
export type AdminGuideRevert = z.infer<typeof adminGuideRevertSchema>;

export const adminGuideMaintainedSchema = z.object({ maintainedByCommunity: z.boolean() }).strict();
export type AdminGuideMaintained = z.infer<typeof adminGuideMaintainedSchema>;

export const adminProposalDecisionSchema = z.discriminatedUnion('decision', [
  z.object({ decision: z.literal('ACCEPT') }).strict(),
  z
    .object({
      decision: z.literal('REJECT'),
      reason: z.string().trim().min(10).max(500),
    })
    .strict(),
]);
export type AdminProposalDecision = z.infer<typeof adminProposalDecisionSchema>;

// ── Impact : export (15 §5.3) ───────────────────────────────────────────────

export const impactExportQuerySchema = z
  .object({ quarter: z.string().regex(/^\d{4}-[TQ][1-4]$/).optional() })
  .strict();

// ── Contenus des membres : liste, retrait, suppression ─────────────────────

/** Les contenus que l'administration gère directement, hors dossier de modération. */
/** Les contenus ÉCRITS PAR DES MEMBRES. */
export const ADMIN_MEMBER_CONTENT_TYPES = [
  'GUIDE',
  'EVENT',
  'POST',
  'HELP_REQUEST',
  'HOUSING',
  'JOB',
  'PRO',
  'COMMUNITY',
  'STORY',
  'CITY_TIP',
  'JOURNEY',
  'CONVERSATION',
  'MODERATION_CASE',
] as const;
/**
 * Les éléments GÉRÉS PAR L'ÉQUIPE : alertes arnaques, référentiels, modèles et étapes de parcours, partenaires. Leur
 * suppression est RÉELLE mais refusée tant que l'élément est utilisé quelque part (le refus dit combien de fois).
 */
export const ADMIN_TEAM_CONTENT_TYPES = [
  'SCAM_ALERT',
  'LANGUAGE',
  'SKILL',
  'PROFESSION',
  'COUNTRY',
  'CITY',
  'STEP_DEFINITION',
  'JOURNEY_TEMPLATE',
  'PARTNER',
  'PLACEMENT',
] as const;
export const ADMIN_CONTENT_TYPES = [...ADMIN_MEMBER_CONTENT_TYPES, ...ADMIN_TEAM_CONTENT_TYPES] as const;
export const adminContentTypeSchema = z.enum(ADMIN_CONTENT_TYPES);
export type AdminContentType = z.infer<typeof adminContentTypeSchema>;

const jourSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/**
 * `GET /admin/contents` : UN type à la fois (les champs diffèrent), filtrable, du plus récent au plus ancien.
 * `state` : les contenus en ligne (défaut), les contenus retirés, ou les deux. `origin` est celle de l'AUTEUR.
 */
export const adminContentQuerySchema = cursorQuerySchema
  .extend({
    type: adminContentTypeSchema,
    q: z.string().trim().min(2).max(120).optional(),
    origin: z.enum(UserOrigin).optional(),
    state: z.enum(['active', 'removed', 'all']).default('active'),
    createdFrom: jourSchema.optional(),
    createdTo: jourSchema.optional(),
  })
  .strict();
export type AdminContentQuery = z.infer<typeof adminContentQuerySchema>;

export const adminContentRowSchema = z
  .object({
    id: uuidSchema,
    type: adminContentTypeSchema,
    title: z.string(),
    authorHandle: z.string().nullable(),
    authorOrigin: z.enum(UserOrigin).nullable(),
    cityName: z.string().nullable(),
    createdAt: z.string().datetime(),
    removed: z.boolean(),
  })
  .strict();
export type AdminContentRow = z.infer<typeof adminContentRowSchema>;
export const adminContentPageSchema = pageSchema(adminContentRowSchema);
export type AdminContentPage = z.infer<typeof adminContentPageSchema>;

export const ADMIN_CONTENT_BULK_MAX = 100;

/**
 * Retirer, rétablir, supprimer définitivement : la même charge. `confirmCount` n'est EXIGÉ que pour la suppression
 * définitive (le nombre d'éléments, saisi par l'équipe) ; `dryRun` compte sans rien changer.
 */
export const adminContentActionSchema = z
  .object({
    items: z
      .array(z.object({ type: adminContentTypeSchema, id: uuidSchema }).strict())
      .min(1)
      .max(ADMIN_CONTENT_BULK_MAX),
    reason: z.string().trim().min(10).max(500),
    confirmCount: z.number().int().min(1).max(ADMIN_CONTENT_BULK_MAX).optional(),
    dryRun: z.boolean().optional(),
  })
  .strict();
export type AdminContentAction = z.infer<typeof adminContentActionSchema>;

export const adminContentActionResultSchema = z
  .object({
    dryRun: z.boolean(),
    done: z.number().int(),
    refused: z.array(z.object({ type: adminContentTypeSchema, id: uuidSchema, message: z.string() }).strict()),
  })
  .strict();
export type AdminContentActionResult = z.infer<typeof adminContentActionResultSchema>;

// ── Modification d'un contenu (édition par l'équipe) ────────────────────────

export type AdminContentFieldKind = 'text' | 'textarea' | 'number' | 'datetime' | 'select';

export interface AdminContentField {
  readonly key: string;
  readonly label: string;
  readonly kind: AdminContentFieldKind;
  /** Longueur maximale (texte) ou valeur maximale (nombre). */
  readonly max?: number;
  readonly options?: readonly { readonly value: string; readonly label: string }[];
  /** Un champ facultatif peut être vidé (`null`). */
  readonly optional?: boolean;
}

const opt = (...paires: readonly (readonly [string, string])[]) => paires.map(([value, label]) => ({ value, label }));

/**
 * LES CHAMPS QUE L'ÉQUIPE PEUT CORRIGER, par type de contenu. Source unique : l'API valide contre cette table, l'écran
 * en tire son formulaire. Rien d'autre ne se modifie par ce chemin (auteur, ville, dates de création, compteurs…).
 */
export const ADMIN_CONTENT_EDIT_FIELDS: Readonly<Record<AdminContentType, readonly AdminContentField[]>> = {
  GUIDE: [
    { key: 'title', label: 'Titre', kind: 'text', max: 140 },
    {
      key: 'category',
      label: 'Catégorie',
      kind: 'select',
      options: opt(
        ['PRE_DEPARTURE', 'Avant le départ'],
        ['ARRIVAL', 'Arrivée'],
        ['HOUSING', 'Logement'],
        ['DAILY_LIFE', 'Vie quotidienne'],
        ['WORK_STUDIES', 'Travail et études'],
        ['SCAM_ALERTS', 'Alertes arnaques'],
      ),
    },
    { key: 'body', label: 'Texte (première page)', kind: 'textarea', max: PAGE_BODY_MAX },
    {
      key: 'status',
      label: 'État',
      kind: 'select',
      options: opt(['PUBLISHED', 'Publié'], ['UNPUBLISHED', 'Dépublié'], ['ARCHIVED', 'Archivé']),
    },
  ],
  EVENT: [
    { key: 'title', label: 'Titre', kind: 'text', max: 140 },
    { key: 'description', label: 'Description', kind: 'textarea', max: 5000, optional: true },
    { key: 'venueName', label: 'Lieu', kind: 'text', max: 140, optional: true },
    { key: 'addressText', label: 'Adresse', kind: 'text', max: 200, optional: true },
    { key: 'startsAt', label: 'Début', kind: 'datetime' },
    { key: 'endsAt', label: 'Fin', kind: 'datetime', optional: true },
    { key: 'capacity', label: 'Places', kind: 'number', max: 100000, optional: true },
    {
      key: 'status',
      label: 'État',
      kind: 'select',
      options: opt(['SCHEDULED', 'Prévu'], ['CANCELLED', 'Annulé'], ['DONE', 'Terminé']),
    },
  ],
  POST: [
    { key: 'body', label: 'Texte', kind: 'textarea', max: 5000 },
    {
      key: 'type',
      label: 'Type',
      kind: 'select',
      options: opt(['VICTORY', 'Victoire'], ['QUESTION', 'Question'], ['INFO', 'Information'], ['DISCUSSION', 'Discussion']),
    },
    { key: 'status', label: 'État', kind: 'select', options: opt(['PUBLISHED', 'Publiée'], ['HIDDEN', 'Masquée']) },
  ],
  HELP_REQUEST: [
    { key: 'title', label: 'Titre', kind: 'text', max: 140 },
    { key: 'body', label: 'Texte', kind: 'textarea', max: 5000 },
    {
      key: 'status',
      label: 'État',
      kind: 'select',
      options: opt(['OPEN', 'Ouverte'], ['RESOLVED', 'Résolue'], ['ARCHIVED', 'Archivée']),
    },
  ],
  HOUSING: [
    { key: 'title', label: 'Titre', kind: 'text', max: 140 },
    { key: 'description', label: 'Description', kind: 'textarea', max: 5000 },
    { key: 'district', label: 'Quartier', kind: 'text', max: 100, optional: true },
    { key: 'priceCents', label: 'Loyer (centimes)', kind: 'number', max: 100_000_000, optional: true },
    {
      key: 'status',
      label: 'État',
      kind: 'select',
      options: opt(['ACTIVE', 'Active'], ['PAUSED', 'En pause'], ['TAKEN', 'Pourvue'], ['EXPIRED', 'Expirée']),
    },
  ],
  JOB: [
    { key: 'title', label: 'Titre', kind: 'text', max: 140 },
    { key: 'description', label: 'Description', kind: 'textarea', max: 5000 },
    { key: 'companyName', label: 'Entreprise', kind: 'text', max: 140, optional: true },
    { key: 'contractType', label: 'Contrat', kind: 'text', max: 60, optional: true },
    { key: 'status', label: 'État', kind: 'select', options: opt(['ACTIVE', 'Active'], ['EXPIRED', 'Expirée']) },
  ],
  PRO: [
    { key: 'businessName', label: 'Nom de l’activité', kind: 'text', max: 140, optional: true },
    { key: 'description', label: 'Description', kind: 'textarea', max: 3000, optional: true },
    { key: 'priceHint', label: 'Indication de prix', kind: 'text', max: 100, optional: true },
    { key: 'status', label: 'État', kind: 'select', options: opt(['ACTIVE', 'Active'], ['PAUSED', 'En pause']) },
  ],
  COMMUNITY: [
    { key: 'name', label: 'Nom', kind: 'text', max: 100 },
    { key: 'description', label: 'Description', kind: 'textarea', max: 2000, optional: true },
  ],
  STORY: [
    { key: 'body', label: 'Texte', kind: 'textarea', max: 500 },
    { key: 'placeLabel', label: 'Lieu', kind: 'text', max: 100, optional: true },
  ],
  CITY_TIP: [
    { key: 'body', label: 'Texte', kind: 'textarea', max: 2000 },
    { key: 'venueName', label: 'Lieu', kind: 'text', max: 140, optional: true },
  ],
  JOURNEY: [
    { key: 'title', label: 'Titre', kind: 'text', max: 140 },
    {
      key: 'status',
      label: 'État',
      kind: 'select',
      options: opt(['ACTIVE', 'Actif'], ['PAUSED', 'En pause'], ['COMPLETED', 'Abouti'], ['ARCHIVED', 'Archivé']),
    },
    { key: 'visibility', label: 'Visibilité', kind: 'select', options: opt(['PRIVATE', 'Privé'], ['SHARED', 'Partagé'], ['PUBLIC', 'Public']) },
  ],
  // Rien à corriger : ces éléments se suppriment ou se gèrent depuis leur écran dédié.
  CONVERSATION: [],
  MODERATION_CASE: [],
  SCAM_ALERT: [],
  LANGUAGE: [],
  SKILL: [],
  PROFESSION: [],
  COUNTRY: [],
  CITY: [],
  STEP_DEFINITION: [],
  JOURNEY_TEMPLATE: [],
  PARTNER: [],
  PLACEMENT: [],
};

/** Ce que l'équipe peut faire de chaque type (liste et suppression définitive : tous). Source du tableau de l'écran. */
export const ADMIN_CONTENT_CAPACITES: Readonly<Record<AdminContentType, { readonly retirer: boolean; readonly modifier: boolean }>> = {
  GUIDE: { retirer: true, modifier: true },
  EVENT: { retirer: true, modifier: true },
  POST: { retirer: true, modifier: true },
  HELP_REQUEST: { retirer: true, modifier: true },
  HOUSING: { retirer: true, modifier: true },
  JOB: { retirer: true, modifier: true },
  PRO: { retirer: true, modifier: true },
  COMMUNITY: { retirer: true, modifier: true },
  STORY: { retirer: true, modifier: true },
  CITY_TIP: { retirer: true, modifier: true },
  JOURNEY: { retirer: true, modifier: true },
  CONVERSATION: { retirer: false, modifier: false },
  MODERATION_CASE: { retirer: false, modifier: false },
  SCAM_ALERT: { retirer: false, modifier: false },
  LANGUAGE: { retirer: false, modifier: false },
  SKILL: { retirer: false, modifier: false },
  PROFESSION: { retirer: false, modifier: false },
  COUNTRY: { retirer: false, modifier: false },
  CITY: { retirer: false, modifier: false },
  STEP_DEFINITION: { retirer: false, modifier: false },
  JOURNEY_TEMPLATE: { retirer: false, modifier: false },
  PARTNER: { retirer: false, modifier: false },
  PLACEMENT: { retirer: false, modifier: false },
};

/** Le contenu tel que le formulaire le montre : les valeurs actuelles, par clé de champ. */
export const adminContentDetailSchema = z
  .object({
    id: uuidSchema,
    type: adminContentTypeSchema,
    values: z.record(z.string(), z.union([z.string(), z.number(), z.null()])),
  })
  .strict();
export type AdminContentDetail = z.infer<typeof adminContentDetailSchema>;

export const adminContentUpdateSchema = z
  .object({
    reason: z.string().trim().min(10).max(500),
    changes: z
      .record(z.string(), z.union([z.string(), z.number(), z.null()]))
      .refine((c) => Object.keys(c).length > 0, 'Aucune modification.'),
  })
  .strict();
export type AdminContentUpdate = z.infer<typeof adminContentUpdateSchema>;

// ── Codes d'erreur ──────────────────────────────────────────────────────────

export const ADMIN_CONTENT_ERROR_CODES = {
  PAGE_SLUG_TAKEN: 409,
  PAGE_NO_DRAFT: 409,
  PAGE_NOT_DELETABLE: 409,
  FLAG_KEY_TAKEN: 409,
  TEMPLATE_CODE_TAKEN: 409,
  /** Un type de parcours que des membres suivent ne se supprime pas : on le désactive. */
  TEMPLATE_IN_USE: 409,
  STEP_CODE_TAKEN: 409,
  VERSION_NOT_DRAFT: 409,
  VERSION_EMPTY: 422,
  VERSION_CYCLE: 422,
  VERSION_DEPENDENCY_INVALID: 422,
  VERSION_SLOT_TAKEN: 409,
  CORRECTION_ALREADY_DECIDED: 409,
  MEMBER_DELETE_CONFIRMATION: 422,
  MEMBER_ERASE_NOT_ALLOWED: 409,
  MEMBER_ERASE_COUNT: 422,
  CONTENT_ERASE_COUNT: 422,
  CONTENT_NOT_FOUND: 404,
  CONTENT_FIELD_INVALID: 422,
  GUIDE_NOT_ESCALATED: 409,
  IMPACT_QUARTER_OPEN: 409,
  IMPACT_QUOTE_NOT_CONSENTED: 409,
  IMPACT_SOURCE_NOT_FOUND: 404,
} as const;
export type AdminContentErrorCode = keyof typeof ADMIN_CONTENT_ERROR_CODES;

export const ADMIN_CONTENT_ERROR_MESSAGES: Record<AdminContentErrorCode, string> = {
  PAGE_SLUG_TAKEN: 'Une page porte déjà cet identifiant.',
  PAGE_NO_DRAFT: 'Cette page n’a pas de brouillon à publier.',
  PAGE_NOT_DELETABLE: 'Une page déjà publiée ne se supprime pas : publiez une nouvelle version.',
  FLAG_KEY_TAKEN: 'Un drapeau porte déjà cette clé.',
  TEMPLATE_CODE_TAKEN: 'Un type de parcours porte déjà ce code.',
  TEMPLATE_IN_USE:
    'Des membres suivent déjà ce parcours : il ne peut pas être supprimé. Désactivez-le pour ne plus le proposer.',
  STEP_CODE_TAKEN: 'Une définition d’étape porte déjà ce code.',
  VERSION_NOT_DRAFT: 'Seul un brouillon peut être modifié ou publié.',
  VERSION_EMPTY: 'Une version doit compter au moins une étape.',
  VERSION_CYCLE: 'Les dépendances forment une boucle : une étape ne peut dépendre d’elle-même, même de loin.',
  VERSION_DEPENDENCY_INVALID: 'Une dépendance désigne une étape qui n’existe pas dans cette version.',
  VERSION_SLOT_TAKEN: 'Un brouillon existe déjà pour ce type et ce pays.',
  CORRECTION_ALREADY_DECIDED: 'Cette proposition a déjà été traitée.',
  MEMBER_DELETE_CONFIRMATION: 'Saisissez le pseudo du membre pour confirmer la suppression.',
  MEMBER_ERASE_NOT_ALLOWED:
    'Ce compte porte des preuves à conserver (consentements, sanctions) : utilisez la suppression RGPD, qui l’anonymise.',
  MEMBER_ERASE_COUNT: 'Le nombre saisi ne correspond pas au nombre de comptes sélectionnés.',
  CONTENT_ERASE_COUNT: 'Le nombre saisi ne correspond pas au nombre de contenus sélectionnés.',
  CONTENT_NOT_FOUND: 'Ce contenu n’existe pas.',
  CONTENT_FIELD_INVALID: 'Une valeur ne respecte pas le format attendu.',
  GUIDE_NOT_ESCALATED: 'Cette proposition n’a pas été escaladée à l’équipe.',
  IMPACT_QUARTER_OPEN: 'Ce trimestre n’est pas clos : son rapport ne peut pas encore être calculé.',
  IMPACT_QUOTE_NOT_CONSENTED: 'L’auteur n’a pas donné son accord pour être cité : le contenu ne peut pas figurer au rapport.',
  IMPACT_SOURCE_NOT_FOUND: 'Ce contenu n’existe pas ou n’est plus publié.',
};

// ── Actions d'audit de ce module ────────────────────────────────────────────

export const ADMIN_CONTENT_AUDIT_ACTIONS = {
  pageCreated: 'page.created',
  pageDrafted: 'page.drafted',
  pagePublished: 'page.published',
  pageDeleted: 'page.deleted',
  announcementCreated: 'announcement.created',
  announcementUpdated: 'announcement.updated',
  announcementDeleted: 'announcement.deleted',
  flagCreated: 'flag.created',
  flagChanged: 'flag.changed',
  flagDeleted: 'flag.deleted',
  memberNoteAdded: 'user.note_added',
  userDeletedNow: 'user.deleted_now',
  userErased: 'user.erased',
  contentRemoved: 'content.removed',
  contentRestored: 'content.restored',
  contentErased: 'content.erased',
  contentUpdated: 'content.updated',
  userExported: 'user.exported',
  templateCreated: 'template.created',
  templateUpdated: 'template.updated',
  templateDeleted: 'template.deleted',
  stepDefinitionCreated: 'step_definition.created',
  stepDefinitionUpdated: 'step_definition.updated',
  templateVersionCreated: 'template.version_created',
  templateVersionEdited: 'template.version_edited',
  templateVersionPublished: 'template.publish',
  templateVersionArchived: 'template.version_archived',
  correctionDecided: 'template.correction_decided',
  guideStatusForced: 'guide.status_forced',
  guideReverted: 'guide.reverted',
  guideMaintainedToggled: 'guide.maintained_toggled',
  guideProposalDecided: 'guide.proposal_decided_by_staff',
  impactExported: 'impact.exported',
  impactRecomputed: 'impact.recomputed',
  impactQuoteApproved: 'impact.quote_approved',
  impactQuoteWithdrawn: 'impact.quote_withdrawn',
} as const;

// ── Consentement redemandé (01 §2.10) ───────────────────────────────────────

/** `GET /me/consents` : l'état courant, et ce qu'il reste à (re)demander. */
export const myConsentsSchema = z.object({
  items: z
    .array(z.object({ type: z.string(), granted: z.boolean(), version: z.string(), outdated: z.boolean() }).passthrough())
    .default([]),
  outstanding: z.array(z.string()),
});
export type MyConsents = z.infer<typeof myConsentsSchema>;

/** Le document que chaque type de consentement référence (01 §2.10). */
export const CONSENT_DOCUMENT_SLUGS = { TERMS: 'cgu', PRIVACY: 'confidentialite' } as const;

export type AdminContentChangesResult =
  | { readonly ok: true; readonly data: Readonly<Record<string, string | number | Date | null>> }
  | { readonly ok: false; readonly field: string; readonly message: string };

/**
 * Valide les modifications demandées contre `ADMIN_CONTENT_EDIT_FIELDS` : clés connues, bornes, valeurs de liste, dates.
 * PURE (aucun accès base) : l'API s'en sert avant d'écrire, et un test l'éprouve sans base.
 */
export function validateAdminContentChanges(
  type: AdminContentType,
  changes: Readonly<Record<string, string | number | null>>,
): AdminContentChangesResult {
  const champs = new Map(ADMIN_CONTENT_EDIT_FIELDS[type].map((f) => [f.key, f]));
  const data: Record<string, string | number | Date | null> = {};
  for (const [key, brute] of Object.entries(changes)) {
    const champ = champs.get(key);
    if (champ === undefined) return { ok: false, field: key, message: 'Ce champ ne se modifie pas.' };
    if (brute === null || (typeof brute === 'string' && brute.trim() === '')) {
      if (champ.optional !== true) return { ok: false, field: key, message: 'Ce champ est obligatoire.' };
      data[key] = null;
      continue;
    }
    switch (champ.kind) {
      case 'text':
      case 'textarea': {
        if (typeof brute !== 'string') return { ok: false, field: key, message: 'Un texte est attendu.' };
        const t = brute.trim();
        if (champ.max !== undefined && t.length > champ.max) {
          return { ok: false, field: key, message: `Au plus ${champ.max} caractères.` };
        }
        data[key] = t;
        break;
      }
      case 'number': {
        const n = typeof brute === 'number' ? brute : Number(brute);
        if (!Number.isInteger(n) || n < 0 || (champ.max !== undefined && n > champ.max)) {
          return { ok: false, field: key, message: 'Un entier positif est attendu.' };
        }
        data[key] = n;
        break;
      }
      case 'datetime': {
        const d = new Date(String(brute));
        if (Number.isNaN(d.getTime())) return { ok: false, field: key, message: 'Une date valide est attendue.' };
        data[key] = d;
        break;
      }
      case 'select': {
        if (typeof brute !== 'string' || !(champ.options ?? []).some((o) => o.value === brute)) {
          return { ok: false, field: key, message: 'Valeur non autorisée.' };
        }
        data[key] = brute;
        break;
      }
    }
  }
  return { ok: true, data };
}
