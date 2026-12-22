import { openBranch } from '../lib/branches.js';
import { now, nowMs } from '../lib/clock.js';
import { randomBytes } from 'node:crypto';
import { and, asc, count, eq, gt, isNull, ne } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z, ZodError } from 'zod';
import { OWNER_ROLE_KEY } from '../access/default-roles.js';
import { isPermission, permissionCatalog, recordAccessLevels } from '../access/permissions.js';
import { auth } from '../auth/auth.js';
import { db } from '../db/client.js';
import { invitation, membership, role, user, workspace } from '../db/schema/index.js';
import { assertCan, requireMember, requireUser } from '../lib/context.js';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors.js';
import { env } from '../env.js';
import { emailEnabled, sendMail, simpleEmail } from '../lib/mail.js';
import { visiblePeople } from '../lib/record-access.js';
import { handOver, joinTeams } from '../lib/org.js';
import { changeFirmType } from '../lib/firm-type.js';
import { firmTypeKeys } from '../modules/firm-kinds.js';
import { normalizePhone } from '../lib/phone.js';
import { allGstRates } from '../modules/quote-math.js';
import { GSTIN_PATTERN, IFSC_PATTERN, indianStates, isValidGstin, PAN_PATTERN, PINCODE_PATTERN, stateKeys, UPI_PATTERN } from '../modules/india.js';

const INVITE_DAYS = 7;
const recordAccessKeys = recordAccessLevels.map((r) => r.key) as ['own', 'team', 'branch', 'all'];

async function activeOwnerCount(workspaceId: string) {
  const [row] = await db
    .select({ value: count() })
    .from(membership)
    .innerJoin(role, eq(role.id, membership.roleId))
    .where(
      and(eq(membership.workspaceId, workspaceId), eq(membership.status, 'active'), eq(role.key, OWNER_ROLE_KEY)),
    );
  return row?.value ?? 0;
}

export async function settingsRoutes(app: FastifyInstance) {
  // ---------- Firm settings ----------
  const optional = (max: number, label: string) =>
    z
      .string()
      .trim()
      .max(max, `${label} can be at most ${max} characters.`)
      .nullish()
      .transform((v) => (v ? v : null));
  const workspaceFields = z.object({
      name: z.string().trim().min(2, 'Enter the organization name.').max(120, 'Organization name can be at most 120 characters.').optional(),
      firmType: z.enum(firmTypeKeys).optional(),
      city: optional(80, 'City'),
      legalName: optional(160, 'Legal name'),
      gstin: optional(15, 'GSTIN')
        .transform((v) => (v ? v.toUpperCase() : null))
        .refine((v) => !v || GSTIN_PATTERN.test(v), 'Enter a valid 15-character GSTIN, for example 27AAPFU0939F1ZV.')
        .refine((v) => !v || !GSTIN_PATTERN.test(v) || isValidGstin(v), 'This GSTIN has a typo: its last character does not match. Check it against your GST certificate.'),
      pan: optional(10, 'PAN')
        .transform((v) => (v ? v.toUpperCase() : null))
        .refine((v) => !v || PAN_PATTERN.test(v), 'Enter a valid PAN, for example ABCDE1234F.'),
      addressLine: optional(300, 'Address'),
      state: z.enum(stateKeys).nullish(),
      pincode: optional(6, 'PIN code').refine((v) => !v || PINCODE_PATTERN.test(v), 'Enter a 6-digit PIN code.'),
      phone: z
        .string()
        .trim()
        .nullish()
        .transform((v, ctx) => {
          if (!v) return null;
          const n = normalizePhone(v);
          if (!n) {
            ctx.addIssue({ code: 'custom', message: 'Enter a valid phone number.' });
            return z.NEVER;
          }
          return n;
        }),
      email: z
        .string()
        .trim()
        .toLowerCase()
        .nullish()
        .transform((v) => (v ? v : null))
        .pipe(z.email('Enter a valid email address.').nullable()),
      website: optional(200, 'Website'),
      googleReviewUrl: optional(300, 'Google review link').refine((v) => !v || /^https:\/\//.test(v), 'Paste the full review link, starting with https://'),
      bankAccountName: optional(120, 'Account name'),
      bankAccountNumber: optional(20, 'Account number')
        .transform((v) => (v ? v.replace(/\s/g, '') : null))
        .refine((v) => !v || /^\d{9,18}$/.test(v), 'Enter the account number, 9 to 18 digits.'),
      bankIfsc: optional(11, 'IFSC')
        .transform((v) => (v ? v.toUpperCase() : null))
        .refine((v) => !v || IFSC_PATTERN.test(v), 'Enter a valid 11-character IFSC, for example HDFC0001234.'),
      bankName: optional(120, 'Bank name'),
      bankBranch: optional(120, 'Branch'),
      upiId: optional(100, 'UPI ID').refine((v) => !v || UPI_PATTERN.test(v), 'Enter a valid UPI ID, for example yourfirm@okhdfcbank.'),
      dealValueIncludesGst: z.boolean().optional(),
      /** First-response time limit for new leads, in minutes; null turns it off. */
      leadResponseMinutes: z.number().int().min(5).max(1440).nullable().optional(),
      /** Automatic payment reminders: days from the due date (−30 to 90). */
      reminderDays: z.array(z.number().int().min(-30).max(90)).max(8).transform((v) => [...new Set(v)].sort((a, b) => a - b)).optional(),
      gstRates: z
        .array(z.number().refine((v) => (allGstRates as readonly number[]).includes(v), 'Choose valid GST rates.'))
        .min(1, 'Keep at least one GST rate.')
        .transform((v) => [...new Set(v)].sort((a, b) => a - b))
        .optional(),
    });
  const workspaceBody = workspaceFields.superRefine((v, ctx) => {
      // The GSTIN starts with the state's GST code.
      if (v.gstin && v.state) {
        const code = indianStates.find((s) => s.key === v.state)?.code;
        if (code && !v.gstin.startsWith(code)) {
          ctx.addIssue({ code: 'custom', path: ['gstin'], message: 'This GSTIN does not match the selected state.' });
        }
      }
      if (v.gstin && v.pan && v.gstin.slice(2, 12) !== v.pan) {
        ctx.addIssue({ code: 'custom', path: ['pan'], message: 'PAN does not match the PAN inside the GSTIN.' });
      }
    });

  app.patch('/api/workspace', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    // Only change the fields that were sent; a partial update must not blank the rest.
    const raw = (request.body ?? {}) as Record<string, unknown>;
    // Validate with the stored values for context (GSTIN against state and PAN), but report
    // only problems in the fields being changed, so old data never blocks an unrelated edit.
    const merged = { ...Object.fromEntries(Object.entries(ctx.workspace).filter(([k]) => !(k in raw))), ...raw };
    const result = workspaceBody.safeParse(merged);
    let parsed: Record<string, unknown>;
    if (result.success) parsed = result.data;
    else {
      const relevant = result.error.issues.filter((i) => typeof i.path[0] === 'string' && i.path[0] in raw);
      if (relevant.length) throw new ZodError(relevant);
      parsed = workspaceFields.partial().parse(raw) as Record<string, unknown>;
    }
    const body = Object.fromEntries(Object.entries(parsed).filter(([k]) => k in raw));
    if (!Object.keys(body).length) return { workspace: { ...ctx.workspace, payuSalt: undefined } };
    // A new first-response limit holds leads that come in from now on, not the ones already waiting.
    if ('leadResponseMinutes' in body && body.leadResponseMinutes !== ctx.workspace.leadResponseMinutes) body.leadResponseSince = body.leadResponseMinutes == null ? null : now();
    const [updated] = await db.update(workspace).set(body).where(eq(workspace.id, ctx.workspace.id)).returning();
    if (updated && updated.firmType !== ctx.workspace.firmType) await changeFirmType(ctx, ctx.workspace.firmType, updated.firmType);
    return { workspace: { ...updated, payuSalt: undefined } };
  });

  // ---------- Users ----------
  /** Everyone in the firm can see the user list (needed to assign records). */
  app.get('/api/members', async (request) => {
    const ctx = await requireMember(request);
    const members = await db
      .select({
        id: membership.id,
        userId: user.id,
        name: user.name,
        email: user.email,
        image: user.image,
        status: membership.status,
        roleId: role.id,
        roleName: role.name,
        roleKey: role.key,
        joinedAt: membership.createdAt,
      })
      .from(membership)
      .innerJoin(user, eq(user.id, membership.userId))
      .innerJoin(role, eq(role.id, membership.roleId))
      .where(eq(membership.workspaceId, ctx.workspace.id))
      .orderBy(asc(user.name));
    const { org } = ctx;
    return {
      members: members.map((m) => ({ ...m, managerId: org.managerOf(m.userId), setManagerId: org.people.get(m.userId)?.setManagerId ?? null, branchId: org.people.get(m.userId)?.branchId ?? null, teamIds: org.teamsOf(m.userId).map((t) => t.id) })),
      teams: [...org.teams.values()],
      sees: visiblePeople(ctx),
    };
  });

  const memberBody = z.object({
    roleId: z.uuid().optional(),
    status: z.enum(['active', 'deactivated']).optional(),
    /** Who they report to; empty means their team's lead. */
    managerId: z.string().max(80).nullish(),
    /** The branch they work from. */
    branchId: z.uuid().optional(),
    /** The teams they are on, replacing the ones they were on. */
    teamIds: z.array(z.uuid()).max(100).optional(),
    /** When someone leaves: who takes over their open work and the people under them. */
    handTo: z.string().max(80).nullish(),
  });

  app.patch<{ Params: { id: string } }>('/api/members/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.users');
    const body = memberBody.parse(request.body);
    const id = z.uuid().parse(request.params.id);

    const [target] = await db
      .select({ membership, role })
      .from(membership)
      .innerJoin(role, eq(role.id, membership.roleId))
      .where(and(eq(membership.id, id), eq(membership.workspaceId, ctx.workspace.id)));
    if (!target) throw notFound('User');

    const isOwnerNow = ctx.role.key === OWNER_ROLE_KEY;
    let newRole = target.role;
    if (body.roleId && body.roleId !== target.role.id) {
      const [found] = await db
        .select()
        .from(role)
        .where(and(eq(role.id, body.roleId), eq(role.workspaceId, ctx.workspace.id)));
      if (!found) throw notFound('Role');
      newRole = found;
    }

    // Only owners can grant or take away the Owner role.
    const touchesOwner = target.role.key === OWNER_ROLE_KEY || newRole.key === OWNER_ROLE_KEY;
    if (touchesOwner && !isOwnerNow) throw forbidden('Only an owner can change another owner.');

    const losesOwner =
      target.role.key === OWNER_ROLE_KEY &&
      target.membership.status === 'active' &&
      (newRole.key !== OWNER_ROLE_KEY || body.status === 'deactivated');
    if (losesOwner && (await activeOwnerCount(ctx.workspace.id)) <= 1) {
      throw conflict('Every organization needs at least one active owner. Make someone else an owner first.');
    }

    const person = target.membership.userId;
    if (body.managerId) {
      if (!ctx.org.people.get(body.managerId)?.active) throw badRequest('Choose a manager who is an active user in your organization.');
      if (ctx.org.makesCircle(person, body.managerId)) throw badRequest('That person already reports to them, directly or through someone else.');
    }
    if (body.handTo) {
      if (body.status !== 'deactivated' || body.handTo === person) throw badRequest('Choose someone else to take over their work.');
      if (!ctx.org.people.get(body.handTo)?.active) throw badRequest('Choose an active user to take over their work.');
    }
    if (body.branchId) await openBranch(ctx, body.branchId);
    const updated = await db.transaction(async (tx) => {
      const [m] = await tx
        .update(membership)
        .set({ roleId: newRole.id, ...(body.status ? { status: body.status } : {}), ...(body.managerId !== undefined ? { managerId: body.managerId } : {}), ...(body.branchId ? { branchId: body.branchId } : {}) })
        .where(eq(membership.id, id))
        .returning();
      if (body.teamIds) await joinTeams(tx, ctx.workspace.id, person, body.teamIds, true);
      if (body.handTo) await handOver(tx, ctx.workspace.id, person, body.handTo);
      return m;
    });
    return { membership: updated };
  });

  /**
   * Admin sets a temporary password for a user who forgot theirs (no email needed).
   * Only for users who belong to this firm alone, so one firm cannot take over an account used elsewhere.
   */
  app.post<{ Params: { id: string } }>('/api/members/:id/reset-password', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.users');
    const id = z.uuid().parse(request.params.id);
    const [target] = await db
      .select({ membership, role })
      .from(membership)
      .innerJoin(role, eq(role.id, membership.roleId))
      .where(and(eq(membership.id, id), eq(membership.workspaceId, ctx.workspace.id)));
    if (!target) throw notFound('User');
    if (target.membership.userId === ctx.user.id) throw badRequest('Change your own password from Your profile.');
    if (target.role.key === OWNER_ROLE_KEY && ctx.role.key !== OWNER_ROLE_KEY) throw forbidden('Only an owner can reset an owner’s password.');
    const [others] = await db
      .select({ value: count() })
      .from(membership)
      .where(and(eq(membership.userId, target.membership.userId), ne(membership.workspaceId, ctx.workspace.id)));
    if ((others?.value ?? 0) > 0) throw conflict('This person also uses ArchCRM with another organization, so only they can change their password.');

    // Easy to read out on a call: no 0/O or 1/l.
    const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
    const bytes = randomBytes(10);
    const temporary = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
    const authCtx = await auth.$context;
    const hash = await authCtx.password.hash(temporary);
    if (await authCtx.internalAdapter.findCredentialAccount(target.membership.userId)) {
      await authCtx.internalAdapter.updatePassword(target.membership.userId, hash);
    } else {
      await authCtx.internalAdapter.createAccount({ userId: target.membership.userId, providerId: 'credential', accountId: target.membership.userId, password: hash });
    }
    await authCtx.internalAdapter.deleteUserSessions(target.membership.userId);
    return { temporaryPassword: temporary };
  });

  // ---------- Roles ----------
  app.get('/api/roles', async (request) => {
    const ctx = await requireMember(request);
    const [roles, counts] = await Promise.all([
      db
        .select({
          id: role.id,
          key: role.key,
          name: role.name,
          description: role.description,
          isSystem: role.isSystem,
          permissions: role.permissions,
          recordAccess: role.recordAccess,
        })
        .from(role)
        .where(eq(role.workspaceId, ctx.workspace.id))
        .orderBy(asc(role.position), asc(role.createdAt), asc(role.name)),
      db
        .select({ roleId: membership.roleId, value: count() })
        .from(membership)
        .where(eq(membership.workspaceId, ctx.workspace.id))
        .groupBy(membership.roleId),
    ]);
    const countByRole = new Map(counts.map((c) => [c.roleId, c.value]));
    return {
      roles: roles.map((r) => ({ ...r, memberCount: countByRole.get(r.id) ?? 0 })),
      catalog: permissionCatalog,
    };
  });

  const roleBody = z.object({
    name: z.string().trim().min(2).max(60),
    description: z.string().trim().max(240).default(''),
    recordAccess: z.enum(recordAccessKeys),
    permissions: z.array(z.string()).refine((list) => list.every(isPermission), 'Unknown permission'),
  });

  /** Create, Edit or Delete without View makes no sense: drop those, and dedupe. */
  const normalizePermissions = (list: string[]) => {
    const set = new Set(list);
    for (const p of [...set]) {
      const [mod, action] = p.split('.');
      if (action && ['create', 'edit', 'delete'].includes(action) && !set.has(`${mod}.view`)) set.delete(p);
    }
    return [...set];
  };

  async function assertUniqueName(workspaceId: string, name: string, exceptId?: string) {
    const rows = await db.select({ id: role.id, name: role.name }).from(role).where(eq(role.workspaceId, workspaceId));
    if (rows.some((r) => r.id !== exceptId && r.name.trim().toLowerCase() === name.trim().toLowerCase())) {
      throw conflict(`A role called "${name.trim()}" already exists.`);
    }
  }

  const slugify = (name: string) =>
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 40) || 'role';

  app.post('/api/roles', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.roles');
    const body = roleBody.parse(request.body);
    const permissions = normalizePermissions(body.permissions);
    if (!permissions.length) throw badRequest('Give the role at least one permission.');
    await assertUniqueName(ctx.workspace.id, body.name);
    const key = `${slugify(body.name)}_${randomBytes(3).toString('hex')}`;
    const [created] = await db
      .insert(role)
      .values({ ...body, key, workspaceId: ctx.workspace.id, permissions })
      .returning();
    return reply.code(201).send({ role: created });
  });

  app.patch<{ Params: { id: string } }>('/api/roles/:id', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.roles');
    const id = z.uuid().parse(request.params.id);
    const body = roleBody.partial().parse(request.body);
    const [target] = await db.select().from(role).where(and(eq(role.id, id), eq(role.workspaceId, ctx.workspace.id)));
    if (!target) throw notFound('Role');
    if (target.key === OWNER_ROLE_KEY) throw forbidden('The Owner role cannot be edited.');
    const permissions = body.permissions ? normalizePermissions(body.permissions) : undefined;
    if (permissions && !permissions.length) throw badRequest('Give the role at least one permission.');
    if (target.id === ctx.role.id && permissions && !permissions.includes('settings.roles')) {
      throw badRequest('You cannot remove "Manage roles" from your own role.');
    }
    if (body.name) await assertUniqueName(ctx.workspace.id, body.name, target.id);
    const [updated] = await db
      .update(role)
      .set({ ...body, ...(permissions ? { permissions } : {}) })
      .where(eq(role.id, id))
      .returning();
    return { role: updated };
  });

  app.delete<{ Params: { id: string } }>('/api/roles/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.roles');
    const id = z.uuid().parse(request.params.id);
    const [target] = await db.select().from(role).where(and(eq(role.id, id), eq(role.workspaceId, ctx.workspace.id)));
    if (!target) throw notFound('Role');
    if (target.isSystem) throw forbidden('Default roles cannot be deleted. You can edit them instead.');
    const [inUse] = await db.select({ value: count() }).from(membership).where(eq(membership.roleId, id));
    if ((inUse?.value ?? 0) > 0) throw conflict('Move the users on this role to another role before deleting it.');
    await db.delete(role).where(eq(role.id, id));
    return reply.code(204).send();
  });

  // ---------- Invitations ----------
  app.get('/api/invitations', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.users');
    const invitations = await db
      .select({
        id: invitation.id,
        email: invitation.email,
        roleId: role.id,
        roleName: role.name,
        token: invitation.token,
        expiresAt: invitation.expiresAt,
        createdAt: invitation.createdAt,
      })
      .from(invitation)
      .innerJoin(role, eq(role.id, invitation.roleId))
      .where(
        and(
          eq(invitation.workspaceId, ctx.workspace.id),
          isNull(invitation.acceptedAt),
          isNull(invitation.revokedAt),
          gt(invitation.expiresAt, now()),
        ),
      )
      .orderBy(asc(invitation.createdAt));
    return { invitations };
  });

  const inviteBody = z.object({ email: z.email().transform((e) => e.toLowerCase()), roleId: z.uuid(), managerId: z.string().max(80).nullish(), branchId: z.uuid().nullish(), teamIds: z.array(z.uuid()).max(100).default([]) });

  app.post('/api/invitations', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.users');
    const body = inviteBody.parse(request.body);

    const [targetRole] = await db
      .select()
      .from(role)
      .where(and(eq(role.id, body.roleId), eq(role.workspaceId, ctx.workspace.id)));
    if (!targetRole) throw notFound('Role');
    if (targetRole.key === OWNER_ROLE_KEY && ctx.role.key !== OWNER_ROLE_KEY) {
      throw forbidden('Only an owner can invite another owner.');
    }

    if (body.managerId && !ctx.org.people.get(body.managerId)?.active) throw badRequest('Choose a manager who is an active user in your organization.');

    const [existing] = await db
      .select({ id: membership.id })
      .from(membership)
      .innerJoin(user, eq(user.id, membership.userId))
      .where(and(eq(membership.workspaceId, ctx.workspace.id), eq(user.email, body.email)));
    if (existing) throw conflict('This person is already a user in your organization.');

    // Replace any earlier pending invite for the same email.
    await db
      .update(invitation)
      .set({ revokedAt: now() })
      .where(
        and(
          eq(invitation.workspaceId, ctx.workspace.id),
          eq(invitation.email, body.email),
          isNull(invitation.acceptedAt),
          isNull(invitation.revokedAt),
        ),
      );

    const [created] = await db
      .insert(invitation)
      .values({
        workspaceId: ctx.workspace.id,
        email: body.email,
        roleId: targetRole.id,
        managerId: body.managerId ?? null,
        branchId: body.branchId ? (await openBranch(ctx, body.branchId)).id : null,
        teamIds: body.teamIds.filter((t) => ctx.org.teams.has(t)),
        token: randomBytes(24).toString('base64url'),
        invitedBy: ctx.user.id,
        expiresAt: new Date(nowMs() + INVITE_DAYS * 24 * 60 * 60 * 1000),
      })
      .returning();
    // By e-mail when the server can send it; the link stays on the screen either way.
    let emailed = false;
    if (emailEnabled()) {
      const url = `${(env.WEB_ORIGINS[0] ?? env.BETTER_AUTH_URL).replace(/\/$/, '')}/invite/${created!.token}`;
      const mail = simpleEmail({ greeting: 'Hello,', body: `${ctx.user.name} has invited you to join ${ctx.workspace.name} on ArchCRM as ${targetRole.name}. The link works for ${INVITE_DAYS} days.`, action: 'Accept the invitation', url, footer: ctx.workspace.name });
      emailed = await sendMail({ to: body.email, subject: `Join ${ctx.workspace.name} on ArchCRM`, text: mail.text, html: mail.html, fromName: ctx.workspace.name }).then(() => true, () => false);
    }
    return reply.code(201).send({ invitation: created, emailed });
  });

  app.delete<{ Params: { id: string } }>('/api/invitations/:id', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.users');
    const id = z.uuid().parse(request.params.id);
    await db
      .update(invitation)
      .set({ revokedAt: now() })
      .where(and(eq(invitation.id, id), eq(invitation.workspaceId, ctx.workspace.id)));
    return reply.code(204).send();
  });

  /** Public: what an invite link is for, so the sign-up page can show it. */
  app.get<{ Params: { token: string } }>('/api/invitations/by-token/:token', async (request) => {
    const [row] = await db
      .select({ invitation, workspaceName: workspace.name, roleName: role.name })
      .from(invitation)
      .innerJoin(workspace, eq(workspace.id, invitation.workspaceId))
      .innerJoin(role, eq(role.id, invitation.roleId))
      .where(eq(invitation.token, request.params.token));
    if (!row) throw notFound('Invitation');
    const { invitation: inv } = row;
    const status = inv.acceptedAt
      ? 'accepted'
      : inv.revokedAt
        ? 'revoked'
        : inv.expiresAt < now()
          ? 'expired'
          : 'pending';
    return { email: inv.email, workspaceName: row.workspaceName, roleName: row.roleName, status };
  });

  app.post<{ Params: { token: string } }>('/api/invitations/by-token/:token/accept', async (request) => {
    const sessionUser = await requireUser(request);
    const [inv] = await db.select().from(invitation).where(eq(invitation.token, request.params.token));
    if (!inv || inv.revokedAt || inv.acceptedAt || inv.expiresAt < now()) {
      throw notFound('Invitation');
    }
    if (inv.email !== sessionUser.email.toLowerCase()) {
      throw forbidden(`This invitation is for ${inv.email}. Sign in with that email to accept it.`);
    }
    await db.transaction(async (tx) => {
      await tx
        .insert(membership)
        .values({ workspaceId: inv.workspaceId, userId: sessionUser.id, roleId: inv.roleId, managerId: inv.managerId, branchId: inv.branchId })
        .onConflictDoUpdate({
          target: [membership.workspaceId, membership.userId],
          set: { roleId: inv.roleId, status: 'active', managerId: inv.managerId, ...(inv.branchId ? { branchId: inv.branchId } : {}) },
          where: ne(membership.status, 'active'),
        });
      await joinTeams(tx, inv.workspaceId, sessionUser.id, inv.teamIds);
      await tx.update(invitation).set({ acceptedAt: now() }).where(eq(invitation.id, inv.id));
    });
    return { workspaceId: inv.workspaceId };
  });
}
