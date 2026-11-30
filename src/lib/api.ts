import axios from "axios";
import { getSession, signOut } from "next-auth/react";
import { User, Movement, CreateMovementDto, Department } from "@/types";

const apiBaseUrl = process.env.NEXT_PUBLIC_API || "http://localhost:5000/";
const loginPath =
  process.env.NEXT_PUBLIC_BASE_PATH ||
  (process.env.NODE_ENV === "production" ? "/inventarioit" : "/");

let isSigningOut = false;

async function forceSignOut() {
  if (typeof window === "undefined" || isSigningOut) return;
  isSigningOut = true;
  await signOut({ callbackUrl: loginPath });
}

const apiClient = axios.create({
  baseURL: apiBaseUrl,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 300000, // 5 minutos de timeout para exportaciones grandes
});

apiClient.interceptors.request.use(async (config) => {
  try {
    const session = await getSession();

    if ((session as any)?.error === "RefreshAccessTokenError") {
      await forceSignOut();
      return Promise.reject(new Error("Sesión expirada. Redirigiendo al inicio de sesión..."));
    }

    const token = (session?.user as any)?.access_token;

    if (token) {
      config.headers["Authorization"] = `Bearer ${token}`;
    }

    return config;
  } catch {
    return config;
  }
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response && error.response.status === 401) {
      await forceSignOut();
      return Promise.reject(new Error("Sesión expirada. Vuelve a iniciar sesión."));
    }

    if (!error.response && error.request && process.env.NODE_ENV === "production") {
      return Promise.reject(
        new Error("No se pudo conectar con el servidor. Verifica tu conexión a internet o inténtalo más tarde.")
      );
    }

    return Promise.reject(error);
  }
);

const api = {
  permission: {
    get: async (email: string) => {
      const response = await apiClient.get<
        {
          roldashboardpathID: number;
          url: string;
          title: string;
          icon?: string;
        }[]
      >(`/permission/${email}`);
      return response.data;
    },
    getAll: async () => {
      const response = await apiClient.get<{
        roldashboardpathID: number;
        rolID: number;
        dashboarpathID: number;
        roleName: string;
        pathName: string;
        path: string;
        icon?: string;
      }[]>("/permission");
      return response.data;
    },
    assign: async (data: { rolID: number; dashboarpathID: number }) => {
      const response = await apiClient.post<{ success: boolean; message: string; data: object }>("/permission", data);
      return response.data;
    },
    delete: async (permissionId: number) => {
      const response = await apiClient.delete<{ success: boolean; message: string; data: object }>(`/permission/${permissionId}`);
      return response.data;
    },
  },
  dashboardPath: {
    getAll: async () => {
      const response = await apiClient.get<{
        dashboarpathID: number;
        path: string;
        name: string;
        icon?: string;
      }[]>("/dashboard-path");
      return response.data;
    },
  },
  user: {
        verify: async (email: string) => {
            const response = await apiClient.get<{ success: boolean, message: string, errorType?: string, data: unknown }>(`/user/verify/${email}`);
            return response.data;
        },
        permission: async (email: string) => {
            const response = await apiClient.get<{ rolID: string, name: string, statusUser: boolean, traqueo_Rol_Permisos: [] }>(`/user/permissions/${email}`);
            return response.data;
        },
        getDepartments: async () => {
            const response = await apiClient.get<Department[]>("/user/departments");
            return response.data;
        },
        getDepartmentsBySite: async (siteID: number) => {
            const response = await apiClient.get<Department[]>(`/user/departments/site/${siteID}`);
            return response.data;
        },
        create: async (data: { rolID: number, name: string, email: string, DepartmentID?: number, SiteID?: number }) => {
            try {
                // Map frontend field names to backend DTO field names
                const nameParts = data.name.trim().split(/\s+/);
                const FirstName = nameParts[0] || '';
                const LastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : nameParts[0] || '';

                const payload = {
                    Email: data.email,
                    FirstName,
                    LastName,
                    rolD: data.rolID,
                    DepartmentID: data.DepartmentID,
                    SiteID: data.SiteID,
                };

                const response = await apiClient.post<{ success: boolean, message: string, data: {userID: number, name: string, email: string, isActive: boolean, pin: string, role: string, rolID: number} }>("/user", payload);
                return response.data;
            } catch (error: unknown) {
                // Re-lanzar el error para que sea manejado por el componente
                throw error;
            }
        },
        getAll: async () => {
            const response = await apiClient.get<User[]>("/user");
            return response.data;
        },
        update : async (userId: number, data: { rolID: number, name: string, email: string, DepartmentID?: number }) => {
            try {
                // Map frontend field names to backend DTO field names
                const nameParts = data.name.trim().split(/\s+/);
                const FirstName = nameParts[0] || '';
                const LastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : '';

                const payload: Record<string, unknown> = {
                    Email: data.email,
                    FirstName,
                    rolD: data.rolID,
                    DepartmentID: data.DepartmentID,
                };
                if (LastName) {
                    payload.LastName = LastName;
                }

                const response = await apiClient.patch<{ success: boolean, message: string, data: { userID: number, name: string, email: string, isActive: boolean, role: string, rolID: number } }>(`/user/${userId}`, payload);
                return response.data;
            } catch (error: unknown) {
                // Re-lanzar el error para que sea manejado por el componente
                throw error;
            }
        },
        updateStatus: async (userId: number, isActive: boolean) => {
            const response = await apiClient.patch<{ success: boolean, message: string, data: object}>(`/user/${userId}/updateUserStatus`, { isActive})
            return response.data;
        },
        regeneratepin: async (userId: number) => {
            const response = await apiClient.patch<{ success: boolean, message: string, data: { userID: number, pin: string } }>(`/pin/${userId}/generate`);
            return response.data;
        },
        delete: async (userId: number) => {
            const response = await apiClient.delete<{ success: boolean, message: string, data: object }>(`/user/${userId}`);
            return response.data; 
        },
        search: async (params: { q?: string; departmentID?: number; siteID?: number }) => {
            const queryParams = new URLSearchParams();
            if (params.q) queryParams.append('q', params.q);
            if (params.departmentID) queryParams.append('departmentID', params.departmentID.toString());
            if (params.siteID) queryParams.append('siteID', params.siteID.toString());
            const response = await apiClient.get<{
                userID: number;
                email: string;
                name: string;
                firstName: string;
                lastName: string;
                departmentID: number;
                departmentName: string;
                siteID: number;
                rolName: string;
            }[]>(`/user/search?${queryParams.toString()}`);
            return response.data;
        },
        getUserProfile: async (email: string) => {
            const response = await apiClient.get<{
                success: boolean;
                message: string;
                data: {
                    userInfo: {
                        buyerID: string;
                        name: string;
                        emailAddress: string;
                        approvalPerson: string;
                    };
                    companies: string[];
                };
            }>(`/user/profile/${email}`);
            return response.data;
        },
    
    },
  role: {
    create: async (data: { name: string }) => {
      try {
        const response = await apiClient.post<{ success: boolean, message: string, data: { rolID: number, name: string, isActive: boolean } }>("/rol", data);
        return response.data;
      } catch (error: unknown) {
        throw error;
      }
    },
    getAll: async () => {
      const response = await apiClient.get<{ rolID: number, name: string, isActive: boolean }[]>(`/rol`);
      return response.data;
    },
    update: async (rolID: number, data: { name: string }) => {
      try {
        const response = await apiClient.patch<{ success: boolean, message: string, data: { rolID: number, name: string, isActive: boolean } }>(`/rol/${rolID}`, data);
        return response.data;
      } catch (error: unknown) {
        throw error;
      }
    },
    updateStatus: async (rolID: number, isActive: boolean) => {
      const response = await apiClient.patch<{ success: boolean, message: string, data: object }>(`/rol/${rolID}/updateRoleStatus`, { isActive });
      return response.data;
    },
    delete: async (rolID: number) => {
      const response = await apiClient.delete<{ success: boolean, message: string, data: { rolID: number } }>(`/rol/${rolID}`);
      return response.data;
    }
  },
  // Asset Management
  asset: {
    create: async (data: {
      name: string;
      vendorID: number;
      productTypeID: number;
      assetState?: number;
      companyID?: number;
      siteID?: number;
      userID?: number;
      detail?: Record<string, unknown>;
    }) => {
      const response = await apiClient.post<{ success: boolean; message: string; data: { assetID: number } }>("/asset", data);
      return response.data;
    },
    getAll: async (params?: {
      page?: number;
      limit?: number;
      search?: string;
      companyID?: number;
      siteID?: number;
      departID?: number;
      assetStateID?: number;
    }) => {
      const response = await apiClient.get<{
        data: any[];
        meta: {
          total: number;
          page: number;
          limit: number;
          totalPages: number;
        };
      }>("/asset", { params });
      return response.data;
    },
    getById: async (assetID: number) => {
      const response = await apiClient.get(`/asset/${assetID}`);
      return response.data;
    },
    update: async (assetID: number, data: Record<string, unknown>) => {
      const response = await apiClient.patch<{ success: boolean; message: string; data: unknown }>(`/asset/${assetID}`, data);
      return response.data;
    },
    delete: async (assetID: number) => {
      const response = await apiClient.delete<{ success: boolean; message: string }>(`/asset/${assetID}`);
      return response.data;
    },
    getRelationships: async (assetID: number) => {
      const response = await apiClient.get<{
        asset: {
          assetID: number;
          name: string;
          parentAssetID: number | null;
          productType: { productTypeID: number; name: string; group: string } | null;
          model: string | null;
          serialNum: string | null;
          user: { userID: number; name: string } | null;
        };
        parentAsset: {
          assetID: number;
          name: string;
          productType: { productTypeID: number; name: string; group: string } | null;
          model: string | null;
          serialNum: string | null;
        } | null;
        childAssets: {
          assetID: number;
          name: string;
          productType: { productTypeID: number; name: string; group: string } | null;
          model: string | null;
          serialNum: string | null;
        }[];
      }>(`/asset/${assetID}/relationships`);
      return response.data;
    },
    assignChild: async (parentAssetID: number, childAssetID: number) => {
      const response = await apiClient.patch<{ success: boolean; message: string }>(`/asset/${parentAssetID}/assign`, { childAssetID });
      return response.data;
    },
    unassignChild: async (parentAssetID: number, childAssetID: number) => {
      const response = await apiClient.patch<{ success: boolean; message: string }>(`/asset/${parentAssetID}/unassign`, { childAssetID });
      return response.data;
    },
    assignParent: async (childAssetID: number, parentAssetID: number) => {
      const response = await apiClient.patch<{ success: boolean; message: string }>(`/asset/${childAssetID}/assign-parent`, { parentAssetID });
      return response.data;
    },
    unassignParent: async (childAssetID: number) => {
      const response = await apiClient.patch<{ success: boolean; message: string }>(`/asset/${childAssetID}/unassign-parent`, {});
      return response.data;
    },
  },
  // Movimientos de activos
  movement: {
    create: async (data: CreateMovementDto) => {
      const response = await apiClient.post<{ success: boolean; message: string; data: { movementID: number; assetID: number; movementType: string } }>("/movement", data);
      return response.data;
    },
    getAll: async (params?: { page?: number; limit?: number; search?: string }) => {
      const response = await apiClient.get<{
        data: Movement[];
        meta: {
          total: number;
          page: number;
          limit: number;
          totalPages: number;
        };
      }>("/movement", { params });
      return response.data;
    },
    getHistory: async (params?: { page?: number; limit?: number; search?: string }) => {
      const response = await apiClient.get<any>("/movement/history", { params });
      const rawData = response.data;
      const items: any[] = Array.isArray(rawData) ? rawData : (rawData?.data || []);

      const mapped = items.map((r: any) => ({
        ...r,
        performedBy: r.performedBy || r.responsible || r.createdBy || null,
      }));

      return mapped;
    },
    getByAssetId: async (assetID: number) => {
      const response = await apiClient.get<Movement[]>(`/movement/asset/${assetID}`);
      return response.data;
    },
    update: async (movementID: number, data: { description?: string; responsible?: string }) => {
      const response = await apiClient.patch<{ success: boolean; message: string }>(`/movement/${movementID}`, data);
      return response.data;
    },
    createBulk: async (data: {
      assetIDs: number[];
      movementType: 'REASIGNACION' | 'RESGUARDO' | 'REPARACION' | 'BAJA';
      companyID?: number;
      siteID?: number;
      userID?: number;
      departID?: number;
      fromDate?: string;
      toDate?: string;
      description?: string;
      responsible?: string;
    }) => {
      const response = await apiClient.post<{
        success: boolean;
        message: string;
        data: { movementID: number; assetID: number; assetName: string }[];
      }>("/movement/bulk", data);
      return response.data;
    },
  },
  // Catálogos para activos
  productType: {
    getAll: async () => {
      const response = await apiClient.get<{
        productTypeID: number;
        name: string;
        category: string;
        group: string;
        subCategory: string;
      }[]>("/product-type");
      return response.data;
    },
    getByGroup: async (group: string) => {
      const response = await apiClient.get<{
        productTypeID: number;
        name: string;
        category: string;
        group: string;
        subCategory: string;
      }[]>(`/product-type/group/${group}`);
      return response.data;
    },
    getAvailableGroups: async () => {
      const response = await apiClient.get<{
        success: boolean;
        data: string[];
      }>("/product-type/available-groups");
      return response.data;
    },
    create: async (data: { name: string; group: string }) => {
      const response = await apiClient.post<{
        success: boolean;
        message: string;
        data: {
          productTypeID: number;
          name: string;
          category: string;
          group: string;
          subCategory: string;
        };
      }>("/product-type", data);
      return response.data;
    },
    delete: async (productTypeID: number) => {
      const response = await apiClient.delete<{
        success: boolean;
        message: string;
        data: { productTypeID: number };
      }>(`/product-type/${productTypeID}`);
      return response.data;
    },
  },
  vendor: {
    getAll: async () => {
      const response = await apiClient.get<{ vendorID: number; name: string }[]>("/vendor");
      return response.data;
    },
    create: async (data: { name: string }) => {
      const response = await apiClient.post<{ success: boolean; message: string; data: { vendorID: number; name: string } }>("/vendor", data);
      return response.data;
    },
  },
  assetState: {
    getAll: async () => {
      const response = await apiClient.get<{ assetStateID: number; name: string }[]>("/asset-state");
      return response.data;
    },
  },
  company: {
    getAll: async () => {
      const response = await apiClient.get<{ companyID: number; description: string }[]>("/company");
      return response.data;
    },
  },
  site: {
    getAll: async () => {
      const response = await apiClient.get<{ siteID: number; name: string; companyID: number }[]>("/site");
      return response.data;
    },
    getByCompany: async (companyID: number) => {
      const response = await apiClient.get<{ siteID: number; name: string; companyID: number }[]>(`/site/company/${companyID}`);
      return response.data;
    },
  },
  // Reportes y exportaciones
  report: {
    getDeliveryData: async (assetID: number) => {
      const response = await apiClient.get<{
        assetID: number;
        name: string;
        serialNum: string;
        model: string;
        processor: string;
        ram: string;
        hddCapacity: string;
        operatingSystem: string;
        vendor: string;
        productType: string;
        productManuf: string;
        company: string;
        site: string;
        department: string;
        userName: string;
        userEmail: string;
        childAssets: { name: string; productType: string; serialNum: string; model: string; vendor: string }[];
        softwareChecklist: string[];
      }>(`/report/delivery/${assetID}/data`);
      return response.data;
    },
    downloadDeliveryPdf: async (assetID: number, data: {
      softwareStatus?: Record<string, string>;
      notes?: string;
    }) => {
      const response = await apiClient.post(`/report/delivery/${assetID}/pdf`, data, {
        responseType: 'blob',
      });
      return response.data;
    },
    downloadEntregaMultiItemPdf: async (data: {
      assetIds: number[];
      asunto?: string;
      razonSocial?: string;
      department?: string;
      receiverName?: string;
      notes?: string;
    }) => {
      const response = await apiClient.post('/report/entrega-multiitem/pdf', data, {
        responseType: 'blob',
      });
      return response.data;
    },
    importCsv: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      const response = await apiClient.post<{
        success: boolean;
        message: string;
        created: number;
        skipped: number;
        total: number;
        errors: string[];
      }>('/report/import/csv', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return response.data;
    },
    downloadAssetsExcel: async (filters?: { group?: string; companyID?: number; assetState?: number }) => {
      const params = new URLSearchParams();
      if (filters?.group) params.append('group', filters.group);
      if (filters?.companyID) params.append('companyID', filters.companyID.toString());
      if (filters?.assetState) params.append('assetState', filters.assetState.toString());
      const response = await apiClient.get(`/report/assets/excel?${params.toString()}`, {
        responseType: 'blob',
      });
      return response.data;
    },
    downloadAssetsCsv: async (filters?: { group?: string; companyID?: number; assetState?: number }) => {
      const params = new URLSearchParams();
      if (filters?.group) params.append('group', filters.group);
      if (filters?.companyID) params.append('companyID', filters.companyID.toString());
      if (filters?.assetState) params.append('assetState', filters.assetState.toString());
      const response = await apiClient.get(`/report/assets/csv?${params.toString()}`, {
        responseType: 'blob',
      });
      return response.data;
    },
    downloadHistoryExcel: async (assetId?: number) => {
      const params = assetId ? `?assetId=${assetId}` : '';
      const response = await apiClient.get(`/report/history/excel${params}`, {
        responseType: 'blob',
      });
      return response.data;
    },
    downloadUserAssetsExcel: async (userId: number) => {
      const response = await apiClient.get(`/report/user/${userId}/assets/excel`, {
        responseType: 'blob',
      });
      return response.data;
    },
  },
  // Estadísticas del dashboard
  statistics: {
    getDashboard: async (filters?: { siteID?: number; group?: string; stateID?: number }) => {
      const params = new URLSearchParams();
      if (filters?.siteID) params.append('siteID', filters.siteID.toString());
      if (filters?.group) params.append('group', filters.group);
      if (filters?.stateID) params.append('stateID', filters.stateID.toString());
      const qs = params.toString();
      const response = await apiClient.get<{
        summary: {
          totalAssets: number;
          assignedAssets: number;
          inactiveAssets: number;
          obsoleteCount: number;
          warrantyExpiringCount: number;
          reassignments: number;
          activeWarrantyCount: number;
          newAssetsThisMonth: number;
          unassignedCount: number;
          warrantyExpiringPercent: number;
        };
        kpis: {
          utilizationRate: number;
          inactiveRate: number;
          obsolescenceRate: number;
          warrantyCoverageRate: number;
          warrantyExpiringCount: number;
          reassignments: number;
          avgAgeByType: { type: string; avgYears: number; count: number }[];
        };
        distributions: {
          bySite: { site: string; count: number }[];
          byState: { state: string; count: number }[];
        };
        movementsByMonth: { month: string; count: number }[];
        warrantyAlerts: { name: string; site: string; daysUntilExpiry: number }[];
        recentMovements: { assetName: string; operation: string; user: string; date: string }[];
        assetsTable: {
          assetID: number;
          name: string;
          state: string;
          site: string;
          productType: string;
          group: string;
          warrantyExpiry: string | null;
          acquisitionDate: string | null;
          hasActiveWarranty: boolean;
          isObsolete: boolean;
        }[];
        filterOptions: {
          sites: { siteID: number; name: string }[];
          groups: string[];
          states: { stateID: number; name: string }[];
        };
        dataCompleteness: {
          noSiteCount: number;
          noUserCount: number;
          noAcqDateCount: number;
          noWarrantyCount: number;
          completenessPercent: number;
        };
        siteRiskRanking: {
          siteID: number;
          name: string;
          total: number;
          obsolete: number;
          noWarranty: number;
          noUser: number;
          riskScore: number;
          level: 'green' | 'yellow' | 'red';
        }[];
        warrantyTimeline: { period: string; count: number }[];
      }>(`/statistics/dashboard${qs ? `?${qs}` : ''}`);
      return response.data;
    },
  },
  // Jerarquía de aprobaciones
  approvalHierarchy: {
    getHierarchy: async (buyerID: string, company?: string) => {
      const params = new URLSearchParams();
      params.append('buyerID', buyerID);
      if (company) params.append('company', company);
      const response = await apiClient.get<{
        success: boolean;
        message: string;
        data: {
          Company: string;
          Name: string;
          BuyerID: string;
          EMailAddress: string;
          ApprovalPerson: string;
          Nivel: number;
        }[];
      }>(`/user/approval-hierarchy?${params.toString()}`);
      return response.data;
    },
  },
};

export default api;
