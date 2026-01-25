// "use client";

// import Link from "next/link";
// import { useEffect, useState } from "react";
// import { adminService } from "@/services/admin.service";
// import { CandidateRow } from "@/types/admin";

// import Card from "@/components/ui/Card";
// import Skeleton from "@/components/ui/Skeleton";
// import { FadeIn } from "@/components/ui/Motion";

// import AdminGuard from "@/components/admin/AdminGuard";
// import AdminHeader from "@/components/admin/AdminHeader";

// export default function AdminCandidatesPage() {
//   const [rows, setRows] = useState<CandidateRow[]>([]);
//   const [loading, setLoading] = useState(true);

//   useEffect(() => {
//     let mounted = true;
//     (async () => {
//       setLoading(true);
//       const data = await adminService.listCandidates();
//       if (mounted) setRows(data);
//       setLoading(false);
//     })();
//     return () => {
//       mounted = false;
//     };
//   }, []);

//   return (
//     <AdminGuard>
//       <main className="min-h-screen p-6">
//         <div className="max-w-6xl mx-auto space-y-4">
//           <AdminHeader title="Candidatos" />

//           <p className="text-sm text-gray-700">
//             Lista de candidatos registrados y sus resultados.
//           </p>

//           {loading ? (
//             <FadeIn>
//               <Card className="space-y-3 shadow-sm">
//                 <Skeleton className="h-5 w-32" />
//                 <Skeleton className="h-10 w-full" />
//                 <Skeleton className="h-10 w-full" />
//                 <Skeleton className="h-10 w-full" />
//               </Card>
//             </FadeIn>
//           ) : (
//             <FadeIn>
//               <Card className="shadow-sm p-0 overflow-hidden">
//                 <table className="w-full text-sm">
//                   <thead className="bg-gray-50">
//                     <tr className="text-left">
//                       <th className="p-3">Nombre</th>
//                       <th className="p-3">Correo</th>
//                       <th className="p-3">Fecha</th>
//                       <th className="p-3">Hora</th>
//                       <th className="p-3">Estado</th>
//                       <th className="p-3">Score</th>
//                       <th className="p-3">Acción</th>
//                     </tr>
//                   </thead>
//                   <tbody>
//                     {rows.map((r) => (
//                       <tr key={r.id} className="border-t">
//                         <td className="p-3">{r.fullName}</td>
//                         <td className="p-3">{r.email}</td>
//                         <td className="p-3">{r.interviewDate}</td>
//                         <td className="p-3">{r.interviewTime}</td>
//                         <td className="p-3">
//                           <span
//                             className={[
//                               "px-2 py-1 rounded text-xs border",
//                               r.status === "Completed" ? "bg-green-600/20" : "bg-yellow-600/20",
//                             ].join(" ")}
//                           >
//                             {r.status}
//                           </span>
//                         </td>
//                         <td className="p-3">{r.status === "Completed" ? `${r.score}/100` : "-"}</td>
//                         <td className="p-3">
//                           <Link className="underline" href={`/admin/candidates/${r.id}`}>
//                             Ver detalle
//                           </Link>
//                         </td>
//                       </tr>
//                     ))}
//                   </tbody>
//                 </table>
//               </Card>
//             </FadeIn>
//           )}
//         </div>
//       </main>
//     </AdminGuard>
//   );
// }
// //npm run dev


"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { adminService } from "@/services/admin.service";
import { CandidateRow } from "@/types/admin";
import AdminGuard from "@/components/admin/AdminGuard";
import AdminHeader from "@/components/admin/AdminHeader";

export default function AdminCandidatesPage() {
  const [rows, setRows] = useState<CandidateRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [hoveredRow, setHoveredRow] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      try {
        const data = await adminService.listCandidates();
        if (mounted) setRows(data);
      } catch (e) {
        console.error("Error cargando candidatos:", e);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Completed":
        return "bg-green-100 text-green-800 border-green-300";
      case "Scheduled":
        return "bg-blue-100 text-blue-800 border-blue-300";
      case "NoInterview":
        return "bg-gray-100 text-gray-700 border-gray-300";
      default:
        return "bg-gray-100 text-gray-600 border-gray-300";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "Completed":
        return "✓";
      case "Scheduled":
        return "📅";
      case "NoInterview":
        return "⏸";
      default:
        return "•";
    }
  };

  const stats = {
    completed: rows.filter(r => r.status === "Completed").length,
    scheduled: rows.filter(r => r.status === "Scheduled").length,
    noInterview: rows.filter(r => r.status === "NoInterview").length,
    total: rows.length
  };

  return (
    <AdminGuard>
      <main className="min-h-screen bg-transparent p-6">
        <div className="max-w-7xl mx-auto space-y-6">
          <AdminHeader title="Gestión de Candidatos" />

          <p className="text-gray-300">
            Lista completa de candidatos y su estado de entrevista
          </p>

          {loading ? (
            <div className="bg-white/10 backdrop-blur-sm rounded-2xl shadow-xl p-12 text-center border border-white/20">
              <div className="inline-block w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4"></div>
              <p className="text-gray-300">Cargando candidatos...</p>
            </div>
          ) : (
            <>
              <div className="bg-white/10 backdrop-blur-sm rounded-2xl shadow-xl overflow-hidden border border-white/20">
                <div className="bg-linear-to-r from-indigo-600 to-blue-600 px-6 py-4">
                  <div className="grid grid-cols-7 gap-4 text-sm font-semibold text-white">
                    <div className="flex items-center gap-2">
                      <span>👤</span>
                      <span>Nombre</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span>✉️</span>
                      <span>Correo</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span>📅</span>
                      <span>Fecha</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span>🕐</span>
                      <span>Hora</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span>📊</span>
                      <span>Estado</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span>⭐</span>
                      <span>Score</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span>⚙️</span>
                      <span>Acción</span>
                    </div>
                  </div>
                </div>

                <div className="divide-y divide-white/10">
                  {rows.map((r) => (
                    <div
                      key={r.id}
                      onMouseEnter={() => setHoveredRow(r.id)}
                      onMouseLeave={() => setHoveredRow(null)}
                      className={`
                        grid grid-cols-7 gap-4 px-6 py-4 
                        transition-all duration-200
                        ${
                          hoveredRow === r.id
                            ? "bg-blue-500/20 shadow-md transform scale-[1.01]"
                            : "bg-transparent hover:bg-white/5"
                        }
                      `}
                    >
                      <div className="flex items-center">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-linear-to-br from-purple-400 to-pink-400 flex items-center justify-center text-white font-semibold shadow-md">
                            {r.fullName.charAt(0).toUpperCase()}
                          </div>
                          <span className="font-medium text-white truncate">
                            {r.fullName}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center">
                        <span className="text-gray-300 truncate">{r.email}</span>
                      </div>

                      <div className="flex items-center">
                        <span className="text-gray-400 text-sm">{r.interviewDate}</span>
                      </div>

                      <div className="flex items-center">
                        <span className="text-gray-400 text-sm">{r.interviewTime}</span>
                      </div>

                      <div className="flex items-center">
                        <span
                          className={`
                            inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border
                            ${getStatusColor(r.status)}
                            shadow-sm
                          `}
                        >
                          <span>{getStatusIcon(r.status)}</span>
                          <span>{r.status}</span>
                        </span>
                      </div>

                      <div className="flex items-center">
                        {r.status === "Completed" && r.score !== undefined ? (
                          <div className="flex items-center gap-2">
                            <div className="w-12 h-12 rounded-full bg-linear-to-br from-yellow-400 to-orange-400 flex items-center justify-center text-white font-bold shadow-md">
                              {r.score}
                            </div>
                          </div>
                        ) : (
                          <span className="text-gray-400 text-sm">Sin score</span>
                        )}
                      </div>

                      <div className="flex items-center">
                        <Link 
                          href={`/admin/candidates/${r.id}`}
                          className="px-4 py-2 bg-linear-to-r from-indigo-500 to-blue-500 text-white rounded-lg hover:from-indigo-600 hover:to-blue-600 transition-all duration-200 shadow-md hover:shadow-lg transform hover:scale-105 text-sm font-medium"
                        >
                          Ver detalle
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="bg-white/5 backdrop-blur-sm px-6 py-4 border-t border-white/10">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-6">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-blue-500"></div>
                        <span className="text-gray-300">
                          <span className="font-semibold text-white">{stats.scheduled}</span> Agendados
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-gray-400"></div>
                        <span className="text-gray-300">
                          <span className="font-semibold text-white">{stats.noInterview}</span> Sin entrevista
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-green-500"></div>
                        <span className="text-gray-300">
                          <span className="font-semibold text-white">{stats.completed}</span> Completados
                        </span>
                      </div>
                    </div>
                    <span className="text-gray-400">
                      Total: <span className="font-semibold text-white">{stats.total}</span> candidatos
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 shadow-md border border-white/20">
                <h3 className="text-sm font-semibold text-gray-200 mb-3">
                  📌 Leyenda de estados
                </h3>
                <div className="flex flex-wrap gap-4 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-green-100 text-green-800 border border-green-300">
                      ✓ Completed
                    </span>
                    <span className="text-gray-300">Entrevista finalizada</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 border border-blue-300">
                      📅 Scheduled
                    </span>
                    <span className="text-gray-300">Entrevista agendada</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-gray-100 text-gray-700 border border-gray-300">
                      ⏸ NoInterview
                    </span>
                    <span className="text-gray-300">Sin entrevista programada</span>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </main>
    </AdminGuard>
  );
}