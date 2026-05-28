const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
async function main() {
  const bookmarks = await p.bookmark.findMany();
  console.log('All Bookmarks:', bookmarks);
}
main().then(() => p.$disconnect()).catch(e => { console.error(e); p.$disconnect(); });
