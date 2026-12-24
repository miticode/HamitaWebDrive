import { redirect } from "next/navigation";
import { homNayStudio } from "@/lib/constants";
import { batBuocDangNhap, laQuanTri } from "@/lib/phienNhanVien";
import { soatViecThang } from "@/lib/soatLuong";
import { XemSoat } from "./XemSoat";

export const dynamic = "force-dynamic";

/*
  SOÁT LƯƠNG — chỉ quản lý. Xem chú thích đầu `src/lib/soatLuong.ts`.

  Trang chỉ đọc: muốn sửa một việc thì bấm sang hợp đồng của nó, sửa ở đó như
  mọi khi. Không thêm nút duyệt nào — anh chốt 24/12/2026 không làm bước duyệt.
*/

type Props = { searchParams: Promise<{ ky?: string; loc?: string }> };

export default async function SoatLuongPage({ searchParams }: Props) {
  const nguoi = await batBuocDangNhap();
  if (!laQuanTri(nguoi)) redirect("/quan-ly/luong");
  const sp = await searchParams;

  const m = /^(\d{4})-(\d{2})$/.exec(sp.ky ?? "");
  const homNay = homNayStudio();
  const { nam, thang } = m
    ? { nam: Number(m[1]), thang: Number(m[2]) }
    : { nam: Number(homNay.slice(0, 4)), thang: Number(homNay.slice(5, 7)) };
  const chiCanXem = sp.loc === "can-xem";

  const ds = await soatViecThang(nam, thang);
  return <XemSoat ds={ds} nam={nam} thang={thang} chiCanXem={chiCanXem} />;
}
