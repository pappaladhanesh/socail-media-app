// Debug script: check bookmark persistence
import prisma from '../../config/prisma.js';

const bookmarkCount = await prisma.bookmark.count();
const postCount = await prisma.post.count();
const sample = await prisma.bookmark.findMany({
  take: 3,
  include: { post: { select: { id: true, content: true } } }
});
console.log({ bookmarkCount, postCount, sample });
await prisma.$disconnect();
