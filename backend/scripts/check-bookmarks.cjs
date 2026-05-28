const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
async function main() {
  const bc = await p.bookmark.count();
  const pc = await p.post.count();
  console.log('bookmarks:', bc, 'posts:', pc);
  const bm = await p.bookmark.findMany({ take: 3 });
  console.log('sample:', JSON.stringify(bm, null, 2));
}
main()
  .then(() => p.$disconnect())
  .catch(e => { console.error('ERROR:', e.message); p.$disconnect(); });
