import { databaseIsConfigured } from "@/lib/db";
import { jsonStore } from "./json";
import { prismaStore } from "./prisma";
import type { Store } from "./shared";

export type {
  BiaMuc,
  CreateGalleryInput,
  GalleryMeta,
  ListCount,
  Gallery,
  GoiMuc,
  KhuGioiThieu,
  LoaiBaoXong,
  MucXong,
  Selection,
  SelectionList,
  ToggleSelectionInput,
} from "./shared";
export { slugify } from "./shared";

/**
 * Co DATABASE_URL thi dung Postgres, khong thi dung file JSON.
 * Nho vay chay o may khong can dung den database, con len Vercel — noi he thong
 * file chi doc — thi bat buoc phai co DATABASE_URL.
 */
const store: Store = databaseIsConfigured() ? prismaStore : jsonStore;

export function storageKind(): "postgres" | "json" {
  return databaseIsConfigured() ? "postgres" : "json";
}

// Boc lai thay vi gan thang `store.listGalleries` de khong phu thuoc vao
// viec cac ham co dung `this` hay khong.
export const listGalleries: Store["listGalleries"] = () => store.listGalleries();
export const getGalleryBySlug: Store["getGalleryBySlug"] = (slug) =>
  store.getGalleryBySlug(slug);

export const getGalleryById: Store["getGalleryById"] = (id) =>
  store.getGalleryById(id);
export const createGallery: Store["createGallery"] = (input) => store.createGallery(input);
export const deleteGallery: Store["deleteGallery"] = (id) => store.deleteGallery(id);
export const getLists: Store["getLists"] = (galleryId) => store.getLists(galleryId);
export const getSelections: Store["getSelections"] = (galleryId) =>
  store.getSelections(galleryId);
export const toggleSelection: Store["toggleSelection"] = (input) =>
  store.toggleSelection(input);
export const setSelectionNote: Store["setSelectionNote"] = (listId, driveFileId, visitorId, note) =>
  store.setSelectionNote(listId, driveFileId, visitorId, note);
export const updateGalleryMeta: Store["updateGalleryMeta"] = (id, meta) =>
  store.updateGalleryMeta(id, meta);
export const listCounts: Store["listCounts"] = () => store.listCounts();
export const datTreeMoc: Store["datTreeMoc"] = (id) => store.datTreeMoc(id);

export const setCover: Store["setCover"] = (id, fileId) => store.setCover(id, fileId);
export const setAccess: Store["setAccess"] = (id, code) => store.setAccess(id, code);
export const setMessage: Store["setMessage"] = (id, message) =>
  store.setMessage(id, message);

export const setClientName: Store["setClientName"] = (id, clientName) =>
  store.setClientName(id, clientName);
export const setFeatured: Store["setFeatured"] = (id, featured) =>
  store.setFeatured(id, featured);

export const setKhuGioiThieu: Store["setKhuGioiThieu"] = (id, khu) =>
  store.setKhuGioiThieu(id, khu);

export const setChoTai: Store["setChoTai"] = (id, choTai) =>
  store.setChoTai(id, choTai);
export const setGoiAnh: Store["setGoiAnh"] = (id, so, gia, chiChinh) =>
  store.setGoiAnh(id, so, gia, chiChinh);
export const setAnhTang: Store["setAnhTang"] = (id, so, lyDo) => store.setAnhTang(id, so, lyDo);
export const setExpiry: Store["setExpiry"] = (id, expiresAt) =>
  store.setExpiry(id, expiresAt);
export const ghiLuotXem: Store["ghiLuotXem"] = (id) => store.ghiLuotXem(id);
export const ghiLuotTai: Store["ghiLuotTai"] = (id, soTam) =>
  store.ghiLuotTai(id, soTam);

export const setSelectionsDone: Store["setSelectionsDone"] = (id, xong) =>
  store.setSelectionsDone(id, xong);

export const setMucXong: Store["setMucXong"] = (id, albumId, ten, bao) =>
  store.setMucXong(id, albumId, ten, bao);

export const getMucXong: Store["getMucXong"] = (id) => store.getMucXong(id);

export const listMucXong: Store["listMucXong"] = () => store.listMucXong();

export const setBiaMuc: Store["setBiaMuc"] = (id, albumId, fileId) =>
  store.setBiaMuc(id, albumId, fileId);

export const getBiaMuc: Store["getBiaMuc"] = (id) => store.getBiaMuc(id);

export const listBiaMuc: Store["listBiaMuc"] = () => store.listBiaMuc();

export const setGoiMuc: Store["setGoiMuc"] = (id, albumId, tenMuc, soAnh, chiChinh) =>
  store.setGoiMuc(id, albumId, tenMuc, soAnh, chiChinh);

export const getGoiMuc: Store["getGoiMuc"] = (id) => store.getGoiMuc(id);

export const listGoiMuc: Store["listGoiMuc"] = () => store.listGoiMuc();
