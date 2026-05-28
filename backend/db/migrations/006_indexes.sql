CREATE INDEX idx_users_search ON users
  USING GIN(to_tsvector('english', coalesce(full_name,'') || ' ' || username));

CREATE INDEX idx_posts_user_created ON posts(user_id, created_at DESC)
  WHERE is_deleted = false;

CREATE INDEX idx_posts_active ON posts(created_at DESC)
  WHERE is_deleted = false;

CREATE INDEX idx_follows_follower_created  ON follows(follower_id,  created_at DESC);
CREATE INDEX idx_follows_following_created ON follows(following_id, created_at DESC);

CREATE INDEX idx_comments_post_parent ON comments(post_id, parent_id, created_at ASC)
  WHERE is_toxic = false;

CREATE INDEX idx_messages_unseen ON messages(conversation_id, sender_id)
  WHERE is_seen = false;

CREATE INDEX idx_notifs_recipient_created ON notifications(recipient_id, created_at DESC);
