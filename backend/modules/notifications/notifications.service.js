import { query } from '../../config/db.js';
import { emitNotification } from '../../config/socket.js';

export const createNotification = async ({ recipientId, actorId, type, referenceId }) => {
  if (recipientId === actorId) return;
  const { rows: [n] } = await query(
    'INSERT INTO notifications (recipient_id,actor_id,type,reference_id) VALUES ($1,$2,$3,$4) RETURNING *',
    [recipientId, actorId, type, referenceId]
  );
  const { rows: [actor] } = await query('SELECT id,username,full_name,avatar_url FROM users WHERE id=$1', [actorId]);
  emitNotification(recipientId, { ...n, actor });
};

export const getNotifications = async (userId, { limit = 30, offset = 0 }) => {
  const { rows } = await query(
    \`SELECT n.*,u.username AS actor_username,u.full_name AS actor_name,u.avatar_url AS actor_avatar
     FROM notifications n JOIN users u ON u.id=n.actor_id
     WHERE n.recipient_id=$1 ORDER BY n.created_at DESC LIMIT $2 OFFSET $3\`,
    [userId, limit, offset]
  );
  return rows;
};

export const markAllRead = async (userId) => {
  await query('UPDATE notifications SET is_read=true WHERE recipient_id=$1', [userId]);
};
