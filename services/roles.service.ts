// interview-filter-ui/services/roles.service.ts
import { http } from "@/services/http";

export type JobRole = {
  id: number;
  name: string;
  description?: string;
};

export const rolesService = {
  // Candidatos: obtener roles activos
  async getActiveRoles(): Promise<JobRole[]> {
    const res = await http.get<JobRole[]>("/public/roles");
    return res.data;
  },

  // Admin: listar todos los roles
  async adminListRoles(): Promise<JobRole[]> {
    const res = await http.get<JobRole[]>("/admin/roles");
    return res.data;
  },

  // Admin: crear rol
  async adminCreateRole(payload: { name: string; description?: string }) {
    const res = await http.post("/admin/roles", payload);
    return res.data;
  },

  // Admin: eliminar rol
  async adminDeleteRole(roleId: number) {
    const res = await http.delete(`/admin/roles/${roleId}`);
    return res.data;
  },

  // Admin: activar/desactivar rol
  async adminToggleRole(roleId: number) {
    const res = await http.patch(`/admin/roles/${roleId}/toggle`);
    return res.data;
  },
};