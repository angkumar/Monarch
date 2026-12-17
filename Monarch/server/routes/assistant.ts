import { Hono } from 'hono';
import { and, desc, eq } from 'drizzle-orm';
import { requireAuth, requireBusiness, type AppEnv } from '../auth';
import { db, newId, nowIso } from '../db';
import { aiConversations, aiMessages } from '../db/schema';
import { AppError, parse, readJson, safeJson } from '../lib/http';
import { enforceRateLimit } from '../lib/rate-limit';
import { assistantMessageSchema } from '@shared/schemas';
import { answerQuestion } from '../services/assistant';
import { aiConfig } from '../services/ai';

const assistantRoutes = new Hono<AppEnv>();
assistantRoutes.use('*', requireAuth, requireBusiness);

assistantRoutes.get('/status', (c) => {
  const config = aiConfig();
  return c.json({
    data: {
      aiEnabled: config.enabled,
      model: config.enabled ? config.model : null,
      mode: config.enabled ? 'model-assisted' : 'computed',
    },
  });
});

assistantRoutes.get('/conversations', (c) => {
  const businessId = c.get('businessId');
  const user = c.get('user');
  const rows = db
    .select()
    .from(aiConversations)
    .where(and(eq(aiConversations.businessId, businessId), eq(aiConversations.userId, user.id)))
    .orderBy(desc(aiConversations.updatedAt))
    .all();
  return c.json({ data: rows });
});

assistantRoutes.post('/conversations', (c) => {
  const businessId = c.get('businessId');
  const user = c.get('user');
  const id = newId();
  db.insert(aiConversations)
    .values({
      id,
      businessId,
      userId: user.id,
      title: 'New conversation',
      createdAt: nowIso(),
      updatedAt: nowIso(),
    })
    .run();
  return c.json({ data: { id, title: 'New conversation', messages: [] } }, 201);
});

assistantRoutes.get('/conversations/:id', (c) => {
  const businessId = c.get('businessId');
  const user = c.get('user');
  const conversation = db
    .select()
    .from(aiConversations)
    .where(
      and(
        eq(aiConversations.id, c.req.param('id')),
        eq(aiConversations.businessId, businessId),
        eq(aiConversations.userId, user.id),
      ),
    )
    .get();
  if (!conversation) throw new AppError(404, 'conversation_not_found', 'Conversation not found.');
  const messages = db
    .select()
    .from(aiMessages)
    .where(eq(aiMessages.conversationId, conversation.id))
    .orderBy(aiMessages.createdAt)
    .all()
    .map((message) => ({
      ...message,
      citations: safeJson<unknown[]>(message.citationsJson, []),
      meta: safeJson<Record<string, unknown> | null>(message.metaJson, null),
    }));
  return c.json({ data: { ...conversation, messages } });
});

assistantRoutes.post('/conversations/:id/messages', async (c) => {
  const businessId = c.get('businessId');
  const business = c.get('business');
  const user = c.get('user');
  enforceRateLimit(c, 'assistant', 30, 60 * 1000, user.id);
  const input = parse(assistantMessageSchema, await readJson(c));
  const conversation = db
    .select()
    .from(aiConversations)
    .where(
      and(
        eq(aiConversations.id, c.req.param('id')),
        eq(aiConversations.businessId, businessId),
        eq(aiConversations.userId, user.id),
      ),
    )
    .get();
  if (!conversation) throw new AppError(404, 'conversation_not_found', 'Conversation not found.');

  const userMessageId = newId();
  const createdAt = nowIso();
  db.insert(aiMessages)
    .values({
      id: userMessageId,
      businessId,
      conversationId: conversation.id,
      role: 'user',
      content: input.content,
      createdAt,
    })
    .run();

  const answer = await answerQuestion(businessId, input.content, business.currency);
  const assistantMessageId = newId();
  db.insert(aiMessages)
    .values({
      id: assistantMessageId,
      businessId,
      conversationId: conversation.id,
      role: 'assistant',
      content: answer.content,
      citationsJson: JSON.stringify(answer.citations),
      metaJson: JSON.stringify(answer.meta),
      model: answer.meta.mode === 'model' ? answer.meta.model ?? null : null,
      createdAt: nowIso(),
    })
    .run();
  db.update(aiConversations)
    .set({
      title:
        conversation.title === 'New conversation'
          ? input.content.slice(0, 60)
          : conversation.title,
      updatedAt: nowIso(),
    })
    .where(eq(aiConversations.id, conversation.id))
    .run();

  const messages = db
    .select()
    .from(aiMessages)
    .where(eq(aiMessages.conversationId, conversation.id))
    .orderBy(aiMessages.createdAt)
    .all()
    .map((message) => ({
      ...message,
      citations: safeJson<unknown[]>(message.citationsJson, []),
      meta: safeJson<Record<string, unknown> | null>(message.metaJson, null),
    }));

  return c.json({ data: { messages, answerMeta: answer.meta } }, 201);
});

assistantRoutes.delete('/conversations/:id', (c) => {
  const businessId = c.get('businessId');
  const user = c.get('user');
  const conversation = db
    .select()
    .from(aiConversations)
    .where(
      and(
        eq(aiConversations.id, c.req.param('id')),
        eq(aiConversations.businessId, businessId),
        eq(aiConversations.userId, user.id),
      ),
    )
    .get();
  if (!conversation) throw new AppError(404, 'conversation_not_found', 'Conversation not found.');
  db.delete(aiConversations).where(eq(aiConversations.id, conversation.id)).run();
  return c.json({ data: { ok: true } });
});

export default assistantRoutes;
