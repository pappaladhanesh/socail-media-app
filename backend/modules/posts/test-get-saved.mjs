import { PrismaClient } from '@prisma/client';
import { getSavedPosts } from './posts.service.js';

const p = new PrismaClient();

async function main() {
  const bookmarks = await p.bookmark.findMany();
  if (bookmarks.length === 0) return console.log('no bookmarks');
  const userId = bookmarks[0].userId;
  console.log('Fetching saved posts for user:', userId);
  const result = await getSavedPosts(userId, {});
  console.log('Result:', JSON.stringify(result, null, 2));
}

main().then(() => p.$disconnect()).catch(e => { console.error(e); p.$disconnect(); });
