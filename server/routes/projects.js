import { Router } from 'express';
import { createRequireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { projectUpsertSchema } from '../schemas/project.js';

export function createProjectsRouter(deps = {}) {
  const store = deps.store;
  const requireAuth = createRequireAuth(store);
  const router = Router();

  router.use(requireAuth);

  router.get('/', (req, res) => {
    const projects = store
      .listProjectsByUser(req.user.username)
      .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
    return res.json({ projects });
  });

  router.get('/:id', (req, res) => {
    const record = store.getProject(req.params.id);
    // 不属于当前用户一律按不存在处理，避免暴露他人作品
    if (!record || record.userId !== req.user.username) {
      return res.status(404).json({ error: '作品不存在' });
    }
    return res.json({ project: record });
  });

  router.put('/:id', validate(projectUpsertSchema), async (req, res, next) => {
    const id = req.params.id;
    const existing = store.getProject(id);
    // 已存在但不属于当前用户：按不存在处理，杜绝越权改写/抢占他人作品
    if (existing && existing.userId !== req.user.username) {
      return res.status(404).json({ error: '作品不存在' });
    }
    // 强制归属当前登录用户，忽略任何客户端传入的 userId；body 已经过 schema 白名单清洗
    const record = { ...req.body, id, userId: req.user.username };
    try {
      if (typeof store.putProjectPersisted === 'function') await store.putProjectPersisted(id, record);
      else await store.putProject(id, record);
      return res.json({ project: record });
    } catch (error) {
      return next(error);
    }
  });

  router.delete('/:id', (req, res) => {
    const existing = store.getProject(req.params.id);
    if (!existing || existing.userId !== req.user.username) {
      return res.status(404).json({ error: '作品不存在' });
    }
    store.deleteProject(req.params.id);
    return res.json({ ok: true });
  });

  return router;
}
