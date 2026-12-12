import type { StaffRole } from "../../components/staff/nav";

export function staffHome(role: StaffRole) {
  return role === "ADMIN" ? "/admin" : "/caja";
}
