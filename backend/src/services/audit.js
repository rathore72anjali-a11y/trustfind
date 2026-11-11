const { query } = require('../db');

async function audit(req, action, entityType, entityId, metadata) {
  const actorId = req?.user?.id || null;
  await query(
    `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, ip_address, user_agent, metadata)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      actorId,
      action,
      entityType,
      entityId ? String(entityId) : null,
      req?.ip || null,
      req?.headers?.['user-agent'] ? String(req.headers['user-agent']).slice(0, 255) : null,
      metadata ? JSON.stringify(metadata) : null
    ]
  );
}

module.exports = { audit };
