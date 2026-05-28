// ============================================================
// routes/v1/index.js
// API v1 Route Aggregator
//
// Why this file exists:
//   Importing every module router directly in app.js makes it
//   noisy and hard to maintain. This aggregator owns the v1
//   routing layer — app.js simply mounts it at `/api/v1`.
//
//   Adding a new module = one line here, zero changes to app.js.
// ============================================================

import { Router } from 'express';

import authRoutes         from '../../modules/auth/auth.routes.js';
import userRoutes         from '../../modules/users/users.routes.js';
import postRoutes         from '../../modules/posts/posts.routes.js';
import commentRoutes      from '../../modules/comments/comments.routes.js';
import notificationRoutes from '../../modules/notifications/notifications.routes.js';
import messageRoutes      from '../../modules/messages/messages.routes.js';
import aiRoutes           from '../../modules/ai/ai.routes.js';

const v1Router = Router();

// ─── Mount Module Routers ────────────────────────────────────
// Each module is self-contained: routes → controller → service
// The prefix here + the prefix in app.js combine to form the
// full path, e.g.: /api/v1/auth/register

v1Router.use('/auth',          authRoutes);
v1Router.use('/users',         userRoutes);
v1Router.use('/posts',         postRoutes);
v1Router.use('/comments',      commentRoutes);
v1Router.use('/notifications', notificationRoutes);
v1Router.use('/messages',      messageRoutes);
v1Router.use('/ai',            aiRoutes);

export default v1Router;
