import { unsavedRoutes } from './lib/unsaved.js';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import { fromNodeHeaders } from 'better-auth/node';
import Fastify, { type FastifyServerOptions } from 'fastify';
import { sql } from 'drizzle-orm';
import { ZodError } from 'zod';
import './lib/zod-messages.js';
import { auth } from './auth/auth.js';
import { db } from './db/client.js';
import { env } from './env.js';
import { HttpError } from './lib/errors.js';
import { WORKSPACE_HEADER } from './lib/context.js';
import { CHANGE_AGE_HEADER, CHANGE_HEADER, CHANGE_USER_HEADER, sentChangeHooks } from './lib/sent-changes.js';
import { accountRoutes } from './routes/account.js';
import { dashboardRoutes } from './routes/dashboard.js';
import { notificationRoutes } from './routes/notifications.js';
import { reasonRoutes } from './routes/reasons.js';
import { importRoutes } from './routes/imports.js';
import { recordRoutes } from './routes/records.js';
import { contactRoutes } from './routes/contacts.js';
import { customFileRoutes } from './routes/custom-files.js';
import { validationHooks, validationRuleRoutes } from './routes/validation-rules.js';
import { searchRoutes } from './routes/search.js';
import { figureRoutes } from './routes/figures.js';
import { journeyRoutes } from './routes/journey.js';
import { customFieldRoutes, fieldAccessHooks, linkNameHooks } from './routes/custom-fields.js';
import { teamRoutes } from './routes/teams.js';
import { branchRoutes } from './routes/branches.js';
import { checklistRoutes } from './routes/checklists.js';
import { billingRoutes } from './routes/billing.js';
import { payuRoutes } from './routes/payu.js';
import { messageRoutes } from './routes/messages.js';
import { siteOpsRoutes } from './routes/site-ops.js';
import { stockRoutes } from './routes/stock.js';
import { marketingRoutes } from './routes/marketing.js';
import { developerRoutes } from './routes/developer.js';
import { bookingRoutes } from './routes/booking.js';
import { portalMessageRoutes } from './routes/portal-messages.js';
import { contactRelationRoutes } from './routes/contact-relations.js';
import { setupRoutes } from './routes/setup.js';
import { auditHooks, auditRoutes } from './routes/audit.js';
import { privacyRoutes } from './routes/privacy.js';
import { consentRoutes } from './routes/consents.js';
import { mapRoutes } from './routes/map.js';
import { automationHookRoutes, automationHooks, automationRoutes } from './routes/automations.js';
import { quoteLibraryRoutes, quotationRoutes } from './routes/quotations.js';
import { quoteCatalogueRoutes } from './routes/quote-catalogue.js';
import { projectToolRoutes } from './routes/project-tools.js';
import { purchaseBillRoutes } from './routes/purchase-bills.js';
import { purchasePayRoutes } from './routes/purchase-pay.js';
import { invoiceMoreRoutes } from './routes/invoices-more.js';
import { moneyFileRoutes } from './routes/money-files.js';
import { snagShareRoutes } from './routes/snag-share.js';
import { portalRoutes } from './routes/portals.js';
import { commissionRoutes } from './routes/commissions.js';
import { adLabelRoutes } from './routes/ad-labels.js';
import { approvalRoutes } from './routes/approvals.js';
import { customObjectRoutes } from './routes/custom-objects.js';
import { layoutRoutes } from './routes/layouts.js';
import { aiRoutes } from './routes/ai.js';
import { aiQuoteRoutes } from './routes/ai-quotes.js';
import { summaryRoutes } from './routes/summaries.js';
import { quotationMoreRoutes } from './routes/quotations-more.js';
import { paymentRoutes } from './routes/payments.js';
import { quoteMediaRoutes } from './routes/quote-media.js';
import { fileRoutes } from './routes/files.js';
import { designBriefRoutes } from './routes/design-brief.js';
import { questionnaireRoutes } from './routes/questionnaire.js';
import { designListRoutes } from './routes/design-list.js';
import { leadMergeRoutes } from './routes/lead-merge.js';
import { calendarRoutes } from './routes/calendar.js';
import { designSetRoutes } from './routes/design-sets.js';
import { documentRoutes } from './routes/documents.js';
import { esignRoutes } from './routes/esign.js';
import { whatsappRoutes } from './routes/whatsapp.js';
import { inboxRoutes } from './routes/inbox.js';
import { reportScheduleRoutes } from './routes/report-schedules.js';
import { documentMarkupRoutes } from './routes/document-markups.js';
import { purchaseRateRoutes } from './routes/purchase-rates.js';
import { warrantyRoutes } from './routes/warranty.js';
import { contractRoutes } from './routes/contracts.js';
import { assertStorage } from './lib/storage.js';
import { requireMember } from './lib/context.js';
import { projectRoutes } from './routes/projects.js';
import { purchaseRoutes } from './routes/purchase.js';
import { viewRoutes } from './routes/views.js';
import { reportRoutes } from './routes/reports.js';
import { invoiceRoutes } from './routes/invoices.js';
import { dealRoutes } from './routes/deals.js';
import { mediaRoutes } from './routes/media.js';
import { taskRoutes } from './routes/tasks.js';
import { visitRoutes } from './routes/visits.js';
import { leadRoutes } from './routes/leads.js';
import { leadPathRoutes } from './routes/lead-path.js';
import { platformRoutes } from './routes/platform.js';
import { publicRoutes } from './routes/public.js';
import { settingsRoutes } from './routes/settings.js';
import { captureRoutes } from './routes/capture.js';
import { supportHooks } from './lib/support.js';
import { campaignRoutes } from './routes/campaigns.js';
import { leadSourceRoutes } from './routes/lead-sources.js';

export async function buildApp(options: FastifyServerOptions = {}) {
  const app = Fastify({ trustProxy: true, ...options });

  // Accept empty JSON bodies (some auth calls, like sign-out, send none).
  app.removeContentTypeParser('application/json');
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (_request, body, done) => {
    if (!body) return done(null, undefined);
    try {
      done(null, JSON.parse(body as string));
    } catch {
      done(new HttpError(400, 'invalid_json', 'The request body is not valid JSON.'), undefined);
    }
  });

  // Photos and videos are shown by the web app on another subdomain of the same site.
  await app.register(helmet, { crossOriginResourcePolicy: { policy: 'same-site' } });
  const appCors = {
    origin: [...env.WEB_ORIGINS, ...(env.ADMIN_ORIGIN ? [env.ADMIN_ORIGIN] : [])],
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', WORKSPACE_HEADER, CHANGE_HEADER, CHANGE_AGE_HEADER, CHANGE_USER_HEADER],
    maxAge: 86400,
  };
  // Website forms and the lead API are called from firms' own websites, so any origin may call
  // /api/capture/* (without cookies). Everything else only accepts the ArchCRM apps.
  const captureCors = { origin: true, credentials: false, methods: ['GET', 'POST', 'OPTIONS'], allowedHeaders: ['Content-Type', 'Authorization', 'X-Api-Key'], maxAge: 86400 };
  await app.register(cors, {
    delegator: (request, callback) => callback(null, request.url?.startsWith('/api/capture/') ? captureCors : appCors),
  });

  unsavedRoutes(app);
  supportHooks(app);

  // Every upload by a member counts against the plan's storage, wherever in the app it is made.
  app.addHook('preHandler', async (request) => {
    if (!String(request.headers['content-type'] ?? '').startsWith('multipart/form-data') || /^\/api\/(public|capture|platform)\//.test(request.url)) return;
    const { workspace } = await requireMember(request);
    await assertStorage(workspace, Number(request.headers['content-length'] ?? 0));
  });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof HttpError) {
      return reply.code(error.statusCode).send({ code: error.code, message: error.message, ...error.details });
    }
    if (error instanceof ZodError) {
      return reply.code(400).send({
        code: 'invalid_input',
        // Name the problem in the message too, for screens that only show one line.
        message: error.issues.length === 1 ? error.issues[0]!.message : 'Some fields need attention: ' + error.issues.map((i) => i.message).join(' '),
        fields: error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    // A record points at a file that is not in storage. The route had already set the file's own headers.
    const io = error as NodeJS.ErrnoException;
    if (io.code === 'ENOENT' && io.syscall === 'open') {
      request.log.warn(error);
      reply.removeHeader('content-disposition').removeHeader('content-length').removeHeader('cache-control');
      // Opened in a tab of its own, a person reads this; a client's link says who can send it again.
      const theirs = /^\/api\/(public|portal)/.test(request.url);
      const words = theirs ? 'This file can’t be opened at the moment. Please ask the people who sent it to you to send it again.' : 'This file is missing. Upload it again from where you found it.';
      if (String(request.headers['sec-fetch-dest'] ?? '') === 'document' || String(request.headers.accept ?? '').startsWith('text/html')) {
        reply.header('content-security-policy', "default-src 'none'");
        return reply.type('text/html; charset=utf-8').code(404).send(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>File missing</title><h1>File missing</h1><p>${words}</p>`);
      }
      return reply.type('application/json; charset=utf-8').code(404).send({ code: 'file_missing', message: words });
    }
    const statusCode = (error as { statusCode?: number }).statusCode;
    if (statusCode && statusCode < 500) {
      return reply.code(statusCode).send({ code: 'bad_request', message: (error as Error).message });
    }
    request.log.error(error);
    if (env.NODE_ENV === 'test') console.error(error);
    return reply.code(500).send({ code: 'server_error', message: 'Something went wrong. Please try again.' });
  });

  app.get('/health', async () => {
    await db.execute(sql`select 1`);
    return { status: 'ok' };
  });

  // Better Auth handles sign-up, sign-in, sign-out and sessions under /api/auth/*.
  app.route({
    method: ['GET', 'POST'],
    url: '/api/auth/*',
    async handler(request, reply) {
      const url = new URL(request.url, env.BETTER_AUTH_URL);
      const response = await auth.handler(
        new Request(url, {
          method: request.method,
          headers: fromNodeHeaders(request.headers),
          ...(request.body ? { body: JSON.stringify(request.body) } : {}),
        }),
      );
      reply.status(response.status);
      response.headers.forEach((value, key) => {
        if (key.toLowerCase() !== 'set-cookie') reply.header(key, value);
      });
      const cookies = response.headers.getSetCookie();
      if (cookies.length) reply.header('set-cookie', cookies);
      return reply.send(response.body ? await response.text() : null);
    },
  });

  await app.register(accountRoutes);
  await app.register(settingsRoutes);
  automationHooks(app);
  fieldAccessHooks(app);
  validationHooks(app);
  linkNameHooks(app);
  auditHooks(app);
  // Last, so the answer it keeps is the one the person was sent.
  sentChangeHooks(app);
  await app.register(auditRoutes);
  await app.register(privacyRoutes);
  await app.register(consentRoutes);
  await app.register(mapRoutes);
  await app.register(automationRoutes);
  await app.register(automationHookRoutes);
  await app.register(leadRoutes);
  await app.register(leadPathRoutes);
  await app.register(dashboardRoutes);
  await app.register(notificationRoutes);
  await app.register(reasonRoutes);
  await app.register(dealRoutes);
  await app.register(contactRoutes);
  await app.register(searchRoutes);
  await app.register(figureRoutes);
  await app.register(journeyRoutes);
  await app.register(customFieldRoutes);
  await app.register(customFileRoutes);
  await app.register(validationRuleRoutes);
  await app.register(teamRoutes);
  await app.register(branchRoutes);
  await app.register(checklistRoutes);
  await app.register(billingRoutes);
  await app.register(payuRoutes);
  await app.register(messageRoutes);
  await app.register(siteOpsRoutes);
  await app.register(stockRoutes);
  await app.register(marketingRoutes);
  await app.register(developerRoutes);
  await app.register(bookingRoutes);
  await app.register(portalMessageRoutes);
  await app.register(contactRelationRoutes);
  await app.register(setupRoutes);
  await app.register(importRoutes);
  await app.register(recordRoutes);
  await app.register(quotationRoutes);
  await app.register(quotationMoreRoutes);
  await app.register(quoteLibraryRoutes);
  await app.register(quoteCatalogueRoutes);
  await app.register(projectToolRoutes);
  await app.register(purchaseBillRoutes);
  await app.register(purchasePayRoutes);
  await app.register(designBriefRoutes);
  await app.register(questionnaireRoutes);
  await app.register(designListRoutes);
  await app.register(leadMergeRoutes);
  await app.register(calendarRoutes);
  await app.register(documentRoutes);
  await app.register(designSetRoutes);
  await app.register(esignRoutes);
  await app.register(whatsappRoutes);
  await app.register(inboxRoutes);
  await app.register(reportScheduleRoutes);
  await app.register(documentMarkupRoutes);
  await app.register(purchaseRateRoutes);
  await app.register(warrantyRoutes);
  await app.register(contractRoutes);
  await app.register(projectRoutes);
  await app.register(purchaseRoutes);
  await app.register(viewRoutes);
  await app.register(reportRoutes);
  await app.register(invoiceRoutes);
  await app.register(invoiceMoreRoutes);
  await app.register(moneyFileRoutes);
  await app.register(snagShareRoutes);
  await app.register(portalRoutes);
  await app.register(commissionRoutes);
  await app.register(approvalRoutes);
  await app.register(adLabelRoutes);
  await app.register(customObjectRoutes);
  await app.register(layoutRoutes);
  await app.register(aiRoutes);
  await app.register(summaryRoutes);
  await app.register(aiQuoteRoutes);
  await app.register(paymentRoutes);
  await app.register(quoteMediaRoutes);
  await app.register(fileRoutes);
  await app.register(visitRoutes);
  await app.register(taskRoutes);
  await app.register(mediaRoutes);
  await app.register(publicRoutes);
  await app.register(platformRoutes);
  await app.register(campaignRoutes);
  await app.register(leadSourceRoutes);
  await app.register(captureRoutes);

  return app;
}
