import { getPrisma } from "../src/lib/db";
const g = await getPrisma().gallery.findFirst({ where: { slug: "yep-2026-4w7f96" }, select: { id: true, luotTai: true, taiLanCuoi: true, allowDownload: true } });
console.log(JSON.stringify(g));
