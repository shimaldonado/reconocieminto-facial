// interview-filter-ui/app/admin/roles/page.tsx
"use client";

import { useEffect, useState } from "react";
import AdminGuard from "@/components/admin/AdminGuard";
import AdminHeader from "@/components/admin/AdminHeader";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import { FadeIn } from "@/components/ui/Motion";
import { rolesService, JobRole } from "@/services/roles.service";

export default function AdminRolesPage() {
    const [roles, setRoles] = useState<JobRole[]>([]);
    const [loading, setLoading] = useState(true);
    const [newRoleName, setNewRoleName] = useState("");
    const [newRoleDesc, setNewRoleDesc] = useState("");
    const [msg, setMsg] = useState("");

    async function loadRoles() {
        try {
            const data = await rolesService.adminListRoles();
            setRoles(data);
        } catch (e: any) {
            setMsg(`❌ Error cargando roles: ${e.message}`);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadRoles();
    }, []);

    async function handleCreate() {
        if (!newRoleName.trim()) {
            setMsg("❌ Ingresa un nombre para el rol");
            return;
        }
        try {
            await rolesService.adminCreateRole({
                name: newRoleName.trim(),
                description: newRoleDesc.trim() || undefined,
            });
            setMsg("✅ Rol creado exitosamente");
            setNewRoleName("");
            setNewRoleDesc("");
            await loadRoles();
        } catch (e: any) {
            setMsg(`❌ ${e.message}`);
        }
    }

    async function handleDelete(roleId: number) {
        if (!confirm("¿Eliminar este rol?")) return;
        try {
            await rolesService.adminDeleteRole(roleId);
            setMsg("✅ Rol eliminado");
            await loadRoles();
        } catch (e: any) {
            setMsg(`❌ ${e.message}`);
        }
    }

    async function handleToggle(roleId: number) {
        try {
            await rolesService.adminToggleRole(roleId);
            await loadRoles();
        } catch (e: any) {
            setMsg(`❌ ${e.message}`);
        }
    }

    return (
        <AdminGuard>
            <main className="min-h-screen p-6">
                <div className="max-w-5xl mx-auto space-y-4">
                    <AdminHeader title="Gestión de Roles" />
                    {msg && (
                        <p className={msg.startsWith("❌") ? "text-sm text-red-700" : "text-sm text-green-700"}>
                            {msg}
                        </p>
                    )}

                    {/* Crear nuevo rol */}
                    <FadeIn>
                        <Card className="shadow-sm space-y-3">
                            <h2 className="text-lg font-semibold">Crear nuevo rol</h2>

                            <div className="grid md:grid-cols-2 gap-3">
                                <div>
                                    <label className="text-sm font-medium">Nombre del rol</label>
                                    <Input
                                        value={newRoleName}
                                        onChange={(e) => setNewRoleName(e.target.value)}
                                        placeholder="ej: Mobile Developer"
                                    />
                                </div>
                                <div>
                                    <label className="text-sm font-medium">Descripción (opcional)</label>
                                    <Input
                                        value={newRoleDesc}
                                        onChange={(e) => setNewRoleDesc(e.target.value)}
                                        placeholder="ej: Desarrollo de apps móviles"
                                    />
                                </div>
                            </div>

                            <Button onClick={handleCreate}>Crear Rol</Button>
                        </Card>
                    </FadeIn>

                    {/* Lista de roles */}
                    <FadeIn>
                        <Card className="shadow-sm space-y-3">
                            <h2 className="text-lg font-semibold">Roles configurados</h2>

                            {loading ? (
                                <p className="text-sm text-gray-600">Cargando...</p>
                            ) : roles.length === 0 ? (
                                <p className="text-sm text-gray-600">No hay roles configurados</p>
                            ) : (
                                <div className="space-y-2">
                                    {roles.map((role) => (
                                        <div
                                            key={role.id}
                                            className="flex items-center justify-between border rounded-lg p-3"
                                        >
                                            <div className="flex-1">
                                                <div className="font-medium">{role.name}</div>
                                                {role.description && (
                                                    <div className="text-sm text-gray-600">{role.description}</div>
                                                )}
                                            </div>

                                            <div className="flex gap-2">
                                                <Button
                                                    variant="outline"
                                                    onClick={() => handleToggle(role.id)}
                                                >
                                                    {(role as any).is_active ? "Desactivar" : "Activar"}
                                                </Button>
                                                <Button
                                                    variant="outline"
                                                    onClick={() => handleDelete(role.id)}
                                                >
                                                    Eliminar
                                                </Button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </Card>
                    </FadeIn>
                </div>
            </main>
        </AdminGuard>
    );
}