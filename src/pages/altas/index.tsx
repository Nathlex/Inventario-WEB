import { MainLayout } from "@/components/MainLayout";
import { usePermissions } from "@/hooks/usePermissions";
import { useEffect, useState, useMemo, useCallback } from "react";
import { ProductType, Vendor, AssetState, Company, Site, Asset } from "@/types";
import api from "@/lib/api";
import { CreateAssetModal } from "@/components/CreateAssetModal";
import { EditAssetModal } from "@/components/EditAssetModal";
import { AssetDetailModal } from "@/components/AssetDetailModal";
import { AssetAssignmentModal } from "@/components/AssetAssignmentModal";
import { DeliveryReportModal } from "@/components/DeliveryReportModal";
import {
  OmniboxFilter,
  type FilterChip,
  type Facet,
} from "@/components/OmniboxFilter";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Pencil,
  RefreshCw,
  UserCheck,
  MapPin,
  Building2,
  CheckCircle2,
  Shield,
  Wrench,
  ArrowDownCircle,
  CircleDot,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const ASSET_GROUPS = ["Equipo", "Accesorio", "Componente", "Otro"] as const;

const stateConfig: Record<
  string,
  { color: string; bgColor: string; icon: React.ReactNode }
> = {
  Stock: {
    color: "text-emerald-700",
    bgColor: "bg-emerald-100",
    icon: <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />,
  },
  Asignado: {
    color: "text-cyan-700",
    bgColor: "bg-cyan-100",
    icon: <UserCheck className="h-3.5 w-3.5 shrink-0" />,
  },
  Baja: {
    color: "text-red-700",
    bgColor: "bg-red-100",
    icon: <ArrowDownCircle className="h-3.5 w-3.5 shrink-0" />,
  },
  Resguardo: {
    color: "text-amber-700",
    bgColor: "bg-amber-100",
    icon: <Shield className="h-3.5 w-3.5 shrink-0" />,
  },
  Mantenimiento: {
    color: "text-orange-700",
    bgColor: "bg-orange-100",
    icon: <Wrench className="h-3.5 w-3.5 shrink-0" />,
  },
};

export default function Altas() {
  const { loading: permissionsLoading, hasPermission } = usePermissions();
  const isConsultor = permissionsLoading || !hasPermission("/movimientos");

  // Estados para los catálogos
  const [productTypes, setProductTypes] = useState<ProductType[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [assetStates, setAssetStates] = useState<AssetState[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [sites, setSites] = useState<Site[]>([]);

  // Estados para los activos
  const [assets, setAssets] = useState<Asset[]>([]);
  const [filteredAssets, setFilteredAssets] = useState<Asset[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [detailAssetID, setDetailAssetID] = useState<number | null>(null);
  const [isAssignmentModalOpen, setIsAssignmentModalOpen] = useState(false);
  const [assignmentAssetID, setAssignmentAssetID] = useState<number | null>(null);
  const [isDeliveryModalOpen, setIsDeliveryModalOpen] = useState(false);
  const [deliveryAssetID, setDeliveryAssetID] = useState<number | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  // Estados para filtros y selección
  const [selectedAssets, setSelectedAssets] = useState<Set<number>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [filterChips, setFilterChips] = useState<FilterChip[]>([]);
  const [isSearchPinned, setIsSearchPinned] = useState(false);

  // Estados para paginación y vista
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalAssets, setTotalAssets] = useState(0);

  // Cargar catálogos al montar el componente
  useEffect(() => {
    const loadCatalogs = async () => {
      try {
        const [
          productTypesRes,
          vendorsRes,
          assetStatesRes,
          companiesRes,
          sitesRes,
        ] = await Promise.all([
          api.productType.getAll().catch(() => []),
          api.vendor.getAll().catch(() => []),
          api.assetState.getAll().catch(() => []),
          api.company.getAll().catch(() => []),
          api.site.getAll().catch(() => []),
        ]);

        setProductTypes(productTypesRes);
        setVendors(vendorsRes);
        setAssetStates(assetStatesRes);
        setCompanies(companiesRes);
        setSites(sitesRes);
      } catch {
        // Los catálogos ya manejan su fallback individual a []
      }
    };

    loadCatalogs();
  }, []);

  // Cargar activos paginados desde el servidor
  const loadAssets = useCallback(async () => {
    try {
      setIsLoading(true);
      const res: any = await api.asset.getAll({
        page: currentPage,
        limit: pageSize,
        search: searchQuery.trim() || undefined,
      });

      const list = res?.data || [];
      const total = res?.meta?.total || 0;

      setAssets(list);
      setFilteredAssets(list);
      setTotalAssets(total);
    } catch {
      setAssets([]);
      setFilteredAssets([]);
      setTotalAssets(0);
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, pageSize, searchQuery]);

  useEffect(() => {
    loadAssets();
  }, [loadAssets]);

  // Obtener usuarios únicos de los activos
  const uniqueUsers = useMemo(() => {
    const userMap = new Map<number, { userID: number; name: string }>();
    assets.forEach((asset) => {
      if (asset.user && asset.user.userID && asset.user.name) {
        userMap.set(asset.user.userID, {
          userID: asset.user.userID,
          name: asset.user.name,
        });
      }
    });
    return Array.from(userMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }, [assets]);

  // Tipos de activo disponibles para filtros
  const filteredProductTypes = productTypes;

  // Extraer valores únicos de componentes desde los activos
  const uniqueRAM = useMemo(() => {
    const values = new Set<string>();
    assets.forEach((a) => { if (a.assetDetail?.ram) values.add(a.assetDetail.ram); });
    return Array.from(values).sort();
  }, [assets]);

  const uniqueHddCapacity = useMemo(() => {
    const values = new Set<string>();
    assets.forEach((a) => { if (a.assetDetail?.hddCapacity) values.add(a.assetDetail.hddCapacity); });
    return Array.from(values).sort();
  }, [assets]);

  const uniqueHddModel = useMemo(() => {
    const values = new Set<string>();
    assets.forEach((a) => { if (a.assetDetail?.hddModel) values.add(a.assetDetail.hddModel); });
    return Array.from(values).sort();
  }, [assets]);

  const uniqueOS = useMemo(() => {
    const values = new Set<string>();
    assets.forEach((a) => { if (a.assetDetail?.operatingSystem) values.add(a.assetDetail.operatingSystem); });
    return Array.from(values).sort();
  }, [assets]);

  const uniqueMemoryType = useMemo(() => {
    const values = new Set<string>();
    assets.forEach((a) => { if (a.assetDetail?.physicalMemory) values.add(a.assetDetail.physicalMemory); });
    return Array.from(values).sort();
  }, [assets]);

  const uniqueSites = useMemo(() => {
    const siteMap = new Map<number, { siteID: number; name: string }>();
    assets.forEach((a) => {
      if (a.site && a.site.siteID && a.site.name) {
        siteMap.set(a.site.siteID, { siteID: a.site.siteID, name: a.site.name });
      }
    });
    return Array.from(siteMap.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [assets]);

  const uniqueDepartments = useMemo(() => {
    const deptMap = new Map<number, { departID: number; name: string }>();
    assets.forEach((a) => {
      if (a.depart && a.depart.departID && a.depart.Name) {
        deptMap.set(a.depart.departID, { departID: a.depart.departID, name: a.depart.Name });
      }
    });
    return Array.from(deptMap.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [assets]);

  const uniqueProcessors = useMemo(() => {
    const values = new Set<string>();
    assets.forEach((a) => { if (a.assetDetail?.processor) values.add(a.assetDetail.processor); });
    return Array.from(values).sort();
  }, [assets]);

  const uniqueManufacturers = useMemo(() => {
    const values = new Set<string>();
    assets.forEach((a) => { if (a.assetDetail?.productManuf) values.add(a.assetDetail.productManuf); });
    return Array.from(values).sort();
  }, [assets]);

  // Determinar grupo activo desde los chips de filtro
  const activeGroup = useMemo(() => {
    const grupoChips = filterChips.filter((c) => c.facet === "grupo");
    if (grupoChips.length === 1) return grupoChips[0].value;
    return null; // Ninguno o múltiples grupos → mostrar todos los filtros
  }, [filterChips]);

  // Filtros técnicos por grupo:
  // Equipo: RAM, Tipo Memoria, Capacidad Disco, Tipo Disco, SO, Procesador
  // Componente: RAM, Tipo Memoria, Capacidad Disco, Tipo Disco
  // Otro: SO, RAM, Capacidad Disco
  // Accesorio: ninguno técnico
  // null (todos): todos disponibles
  const TECH_FILTERS_BY_GROUP: Record<string, string[]> = {
    Equipo: ["ram", "memoria_tipo", "disco_cap", "disco_tipo", "so", "procesador"],
    Componente: ["ram", "memoria_tipo", "disco_cap", "disco_tipo"],
    Otro: ["so", "ram", "disco_cap"],
    Accesorio: [],
  };

  const allowedTechFilters = useMemo(() => {
    if (!activeGroup) return null; // null = mostrar todos
    return new Set(TECH_FILTERS_BY_GROUP[activeGroup] || []);
  }, [activeGroup]);

  const TECH_FILTER_KEYS = new Set(["ram", "memoria_tipo", "disco_cap", "disco_tipo", "so", "procesador"]);

  // Definir facetas para el omnibox
  const facets: Facet[] = useMemo(
    () => {
      const allFacets: Facet[] = [
        {
          key: "grupo",
          label: "Grupo",
          color: "slate",
          options: ASSET_GROUPS.map((g) => ({ value: g, label: g })),
        },
        {
          key: "empresa",
          label: "Empresa",
          color: "blue",
          options: companies.map((c) => ({
            value: String(c.companyID),
            label: c.description,
          })),
        },
        {
          key: "site",
          label: "Site",
          color: "sky",
          options: uniqueSites.map((s) => ({
            value: String(s.siteID),
            label: s.name,
          })),
        },
        {
          key: "departamento",
          label: "Departamento",
          color: "lime",
          options: uniqueDepartments.map((d) => ({
            value: String(d.departID),
            label: d.name,
          })),
        },
        {
          key: "usuario",
          label: "Usuario",
          color: "emerald",
          options: uniqueUsers.map((u) => ({
            value: String(u.userID),
            label: u.name,
          })),
        },
        {
          key: "estado",
          label: "Estado",
          color: "amber",
          options: assetStates.map((s) => ({
            value: String(s.assetStateID),
            label: s.name,
          })),
        },
        {
          key: "tipo",
          label: "Tipo",
          color: "purple",
          options: filteredProductTypes.map((pt) => ({
            value: String(pt.productTypeID),
            label: pt.name,
          })),
        },
        {
          key: "proveedor",
          label: "Proveedor",
          color: "violet",
          options: vendors.map((v) => ({
            value: String(v.vendorID),
            label: v.name,
          })),
        },
        {
          key: "fabricante",
          label: "Fabricante",
          color: "stone",
          options: uniqueManufacturers.map((v) => ({ value: v, label: v })),
        },
        // Filtros técnicos (condicionales según grupo)
        {
          key: "ram",
          label: "RAM",
          color: "cyan",
          options: uniqueRAM.map((v) => ({ value: v, label: v })),
        },
        {
          key: "memoria_tipo",
          label: "Tipo Memoria",
          color: "teal",
          options: uniqueMemoryType.map((v) => ({ value: v, label: v })),
        },
        {
          key: "disco_cap",
          label: "Capacidad Disco",
          color: "orange",
          options: uniqueHddCapacity.map((v) => ({ value: v, label: v })),
        },
        {
          key: "disco_tipo",
          label: "Tipo Disco",
          color: "rose",
          options: uniqueHddModel.map((v) => ({ value: v, label: v })),
        },
        {
          key: "so",
          label: "Sistema Operativo",
          color: "indigo",
          options: uniqueOS.map((v) => ({ value: v, label: v })),
        },
        {
          key: "procesador",
          label: "Procesador",
          color: "fuchsia",
          options: uniqueProcessors.map((v) => ({ value: v, label: v })),
        },
      ];

      // Filtrar facetas técnicas según el grupo seleccionado
      if (allowedTechFilters === null) return allFacets; // Sin grupo → todos
      return allFacets.filter((f) => !TECH_FILTER_KEYS.has(f.key) || allowedTechFilters.has(f.key));
    },
    [companies, uniqueUsers, assetStates, filteredProductTypes, vendors, uniqueRAM, uniqueHddCapacity, uniqueHddModel, uniqueOS, uniqueMemoryType, uniqueSites, uniqueDepartments, uniqueProcessors, uniqueManufacturers, allowedTechFilters]
  );

  // Limpiar chips de filtros técnicos que ya no son visibles al cambiar de grupo
  useEffect(() => {
    if (allowedTechFilters === null) return; // Sin grupo → no limpiar
    setFilterChips((prev) =>
      prev.filter((c) => !TECH_FILTER_KEYS.has(c.facet) || allowedTechFilters.has(c.facet))
    );
  }, [allowedTechFilters]);

  // Aplicar filtros cuando cambien
  useEffect(() => {
    let result = [...assets];

    // Aplicar chips: AND entre facetas distintas, OR dentro de la misma faceta
    const chipsByFacet = new Map<string, Set<string>>();
    filterChips.forEach((chip) => {
      if (!chipsByFacet.has(chip.facet)) {
        chipsByFacet.set(chip.facet, new Set());
      }
      chipsByFacet.get(chip.facet)!.add(chip.value);
    });

    if (chipsByFacet.has("grupo")) {
      const values = chipsByFacet.get("grupo")!;
      result = result.filter((a) => a.productType?.group && values.has(a.productType.group));
    }
    if (chipsByFacet.has("empresa")) {
      const values = chipsByFacet.get("empresa")!;
      result = result.filter((a) => values.has(String(a.companyID)));
    }
    if (chipsByFacet.has("site")) {
      const values = chipsByFacet.get("site")!;
      result = result.filter((a) => values.has(String(a.siteID)));
    }
    if (chipsByFacet.has("departamento")) {
      const values = chipsByFacet.get("departamento")!;
      result = result.filter((a) => a.depart && values.has(String(a.depart.departID)));
    }
    if (chipsByFacet.has("usuario")) {
      const values = chipsByFacet.get("usuario")!;
      result = result.filter((a) => values.has(String(a.userID)));
    }
    if (chipsByFacet.has("estado")) {
      const values = chipsByFacet.get("estado")!;
      result = result.filter((a) => values.has(String(a.assetState)));
    }
    if (chipsByFacet.has("tipo")) {
      const values = chipsByFacet.get("tipo")!;
      result = result.filter((a) => values.has(String(a.productTypeID)));
    }
    if (chipsByFacet.has("proveedor")) {
      const values = chipsByFacet.get("proveedor")!;
      result = result.filter((a) => values.has(String(a.vendorID)));
    }
    if (chipsByFacet.has("ram")) {
      const values = chipsByFacet.get("ram")!;
      result = result.filter((a) => a.assetDetail?.ram && values.has(a.assetDetail.ram));
    }
    if (chipsByFacet.has("disco_cap")) {
      const values = chipsByFacet.get("disco_cap")!;
      result = result.filter((a) => a.assetDetail?.hddCapacity && values.has(a.assetDetail.hddCapacity));
    }
    if (chipsByFacet.has("disco_tipo")) {
      const values = chipsByFacet.get("disco_tipo")!;
      result = result.filter((a) => a.assetDetail?.hddModel && values.has(a.assetDetail.hddModel));
    }
    if (chipsByFacet.has("so")) {
      const values = chipsByFacet.get("so")!;
      result = result.filter((a) => a.assetDetail?.operatingSystem && values.has(a.assetDetail.operatingSystem));
    }
    if (chipsByFacet.has("memoria_tipo")) {
      const values = chipsByFacet.get("memoria_tipo")!;
      result = result.filter((a) => a.assetDetail?.physicalMemory && values.has(a.assetDetail.physicalMemory));
    }
    if (chipsByFacet.has("procesador")) {
      const values = chipsByFacet.get("procesador")!;
      result = result.filter((a) => a.assetDetail?.processor && values.has(a.assetDetail.processor));
    }
    if (chipsByFacet.has("fabricante")) {
      const values = chipsByFacet.get("fabricante")!;
      result = result.filter((a) => a.assetDetail?.productManuf && values.has(a.assetDetail.productManuf));
    }

    // Filtrar por búsqueda de texto libre
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (asset) =>
          asset.name.toLowerCase().includes(query) ||
          asset.assetDetail?.serialNum?.toLowerCase().includes(query) ||
          asset.assetDetail?.assetTAG?.toLowerCase().includes(query) ||
          asset.user?.name?.toLowerCase().includes(query) ||
          asset.depart?.Name?.toLowerCase().includes(query) ||
          asset.vendor?.name?.toLowerCase().includes(query) ||
          asset.productType?.name?.toLowerCase().includes(query)
      );
    }

    setFilteredAssets(result);
  }, [assets, filterChips, searchQuery]);

  // Paginación server-side directa
  const paginatedAssets = filteredAssets;
  const totalPages = Math.max(1, Math.ceil(totalAssets / pageSize));
  const startItem = totalAssets > 0 ? (currentPage - 1) * pageSize + 1 : 0;
  const endItem = Math.min(currentPage * pageSize, totalAssets);

  // Handlers
  const handleRefresh = () => {
    loadAssets();
    toast.success("Lista actualizada");
  };

  const handleCreateAsset = () => {
    setIsCreateModalOpen(true);
  };

  const handleCreateSuccess = () => {
    loadAssets();
  };

  const handleProductTypeCreated = async () => {
    const productTypesRes = await api.productType.getAll().catch(() => []);
    setProductTypes(productTypesRes);
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedAssets(new Set(paginatedAssets.map((a) => a.assetID)));
    } else {
      setSelectedAssets(new Set());
    }
  };

  const handleSelectAsset = (assetID: number, checked: boolean) => {
    const newSelected = new Set(selectedAssets);
    if (checked) {
      newSelected.add(assetID);
    } else {
      newSelected.delete(assetID);
    }
    setSelectedAssets(newSelected);
  };

  const handleEditSuccess = () => {
    loadAssets();
    setSelectedAssets(new Set());
  };

  const handleOpenDetail = (assetID: number) => {
    setDetailAssetID(assetID);
    setIsDetailModalOpen(true);
  };

  const handleDetailToEdit = (asset: Asset) => {
    if (asset.assetStateInfo?.name === "Baja") {
      toast.error("No se puede editar un activo dado de baja");
      return;
    }
    setEditingAsset(asset);
    setIsEditModalOpen(true);
  };

  const handleDirectEdit = (asset: Asset) => {
    if (asset.assetStateInfo?.name === "Baja") {
      toast.error("No se puede editar un activo dado de baja");
      return;
    }
    setEditingAsset(asset);
    setIsEditModalOpen(true);
  };

  const handleOpenAssignment = (assetID: number) => {
    setAssignmentAssetID(assetID);
    setIsAssignmentModalOpen(true);
  };

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  };

  const handleExportCsv = async () => {
    try {
      setIsExporting(true);
      const filters: { group?: string } = {};
      if (activeGroup) filters.group = activeGroup;
      const blob = await api.report.downloadAssetsCsv(filters);
      const dateStr = new Date().toISOString().split("T")[0];
      triggerDownload(new Blob([blob], { type: "text/csv" }), `inventario_${dateStr}.csv`);
      toast.success("CSV exportado exitosamente");
    } catch {
      toast.error("Error al exportar CSV");
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportExcel = async () => {
    try {
      setIsExporting(true);
      const filters: { group?: string } = {};
      if (activeGroup) filters.group = activeGroup;
      const blob = await api.report.downloadAssetsExcel(filters);
      const dateStr = new Date().toISOString().split("T")[0];
      triggerDownload(
        new Blob([blob], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
        `inventario_${dateStr}.xlsx`
      );
      toast.success("Excel exportado exitosamente");
    } catch {
      toast.error("Error al exportar Excel");
    } finally {
      setIsExporting(false);
    }
  };

  const handleOpenDeliveryReport = (assetID: number) => {
    setDeliveryAssetID(assetID);
    setIsDeliveryModalOpen(true);
  };

  const handleImportCSV = () => {
    toast.info("Funcionalidad de importación en desarrollo");
  };

  const isAllSelected = paginatedAssets.length > 0 &&
    paginatedAssets.every((a) => selectedAssets.has(a.assetID));

  return (
    <MainLayout
      breadcrumb={{ title: "Altas", subtitle: "Registro de activos TI" }}
    >
      {() => (
        <div className="flex flex-col h-full bg-white">
          {/* Toolbar con omnibox y acciones */}
          <div className="flex items-center gap-3 px-4 py-2 border-b bg-gray-50">
            {/* Omnibox */}
            <OmniboxFilter
              facets={facets}
              chips={filterChips}
              onChipsChange={setFilterChips}
              searchQuery={searchQuery}
              onSearchQueryChange={setSearchQuery}
              pinned={isSearchPinned}
              onPinnedChange={setIsSearchPinned}
            />

            {/* Acciones */}
            <div className="flex items-center gap-1 shrink-0">
              <Button
                variant="outline"
                size="sm"
                disabled={isConsultor}
                onClick={handleCreateAsset}
                title={isConsultor ? "No tienes permisos para registrar activos" : undefined}
                className={cn(
                  "h-8 text-sm font-normal",
                  isConsultor && "bg-gray-100 text-gray-400 border-gray-200 opacity-60 cursor-not-allowed"
                )}
              >
                Nuevo
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="h-8 text-sm font-normal">
                    Acciones
                    <ChevronDown className="h-4 w-4 ml-1" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={handleExportCsv} disabled={isExporting}>
                    <Download className="h-4 w-4 mr-2" />
                    Exportar a CSV
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleExportExcel} disabled={isExporting}>
                    <FileText className="h-4 w-4 mr-2" />
                    Exportar a Excel
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleImportCSV}>
                    <FileText className="h-4 w-4 mr-2" />
                    Import from CSV
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleRefresh}>
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Refresh
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {/* Paginación */}
            <div className="flex items-center gap-1.5 text-sm text-gray-600 shrink-0">
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="h-7 rounded border border-gray-300 bg-white px-1 text-sm text-gray-600"
              >
                {[20, 50, 100].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
              <span className="whitespace-nowrap">
                {startItem}-{endItem} de {totalAssets}
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage <= 1 || isLoading}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages || isLoading}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Tabla */}
          <div className="flex-1 overflow-auto">
            {isLoading ? (
              <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              </div>
            ) : (
              <Table>
                <TableHeader className="bg-gray-50 sticky top-0">
                  <TableRow>
                    <TableHead className="w-9" />
                    <TableHead className="w-10" />
                    <TableHead className="font-semibold text-gray-700">
                      Nombre
                    </TableHead>
                    <TableHead className="font-semibold text-gray-700">
                      Compañía
                    </TableHead>
                    <TableHead className="font-semibold text-gray-700">
                      Site
                    </TableHead>
                    <TableHead className="font-semibold text-gray-700">
                      Departamento
                    </TableHead>
                    <TableHead className="font-semibold text-gray-700">
                      Usuario
                    </TableHead>
                    <TableHead className="font-semibold text-gray-700">
                      Tipo
                    </TableHead>
                    <TableHead className="font-semibold text-gray-700">
                      Marca
                    </TableHead>
                    <TableHead className="font-semibold text-gray-700">
                      Modelo
                    </TableHead>
                    <TableHead className="font-semibold text-gray-700">
                      Serie
                    </TableHead>
                    <TableHead className="font-semibold text-gray-700">
                      Estado
                    </TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {paginatedAssets.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={12} className="h-24 text-center text-gray-500">
                        No se encontraron activos
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedAssets.map((asset) => {
                      const stateName = asset.assetStateInfo?.name || "";
                      const isBaja = stateName === "Baja";
                      const isEditDisabled = isBaja || isConsultor;
                      const badge = stateConfig[stateName] || {
                        color: "text-gray-700",
                        bgColor: "bg-gray-100",
                        icon: <CircleDot className="h-3.5 w-3.5 shrink-0" />,
                      };

                      return (
                        <TableRow
                          key={asset.assetID}
                          className={cn(
                            "hover:bg-gray-50",
                            selectedAssets.has(asset.assetID) && "bg-blue-50",
                            isBaja && "opacity-60 bg-red-50/50"
                          )}
                        >
                          <TableCell />
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <button
                                className={cn(
                                  "p-1 rounded transition-colors",
                                  isEditDisabled ? "cursor-not-allowed opacity-50" : "hover:bg-amber-50"
                                )}
                                title={
                                  isBaja
                                    ? "Activo dado de baja - no se permite editar"
                                    : isConsultor
                                    ? "No tienes permisos para editar activos"
                                    : "Editar activo"
                                }
                                disabled={isEditDisabled}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (!isEditDisabled) handleDirectEdit(asset);
                                }}
                              >
                                <Pencil className={cn("h-4 w-4", isEditDisabled ? "text-gray-300" : "text-gray-400 hover:text-amber-600")} />
                              </button>
                            </div>
                          </TableCell>

                          <TableCell>
                            <button
                              className="font-medium text-blue-600 hover:underline text-left"
                              title={asset.name}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenDetail(asset.assetID);
                              }}
                            >
                              {asset.name}
                            </button>
                          </TableCell>

                          <TableCell className="text-sm text-gray-700">
                            {asset.company?.description || (
                              <span className="text-gray-400">-</span>
                            )}
                          </TableCell>

                          <TableCell className="text-sm">
                            {asset.site?.name ? (
                              <div className="flex items-center gap-1.5">
                                <MapPin className="h-3.5 w-3.5 text-gray-400 shrink-0" />
                                <span className="text-gray-700">{asset.site.name}</span>
                              </div>
                            ) : (
                              <span className="text-gray-400">-</span>
                            )}
                          </TableCell>

                          <TableCell className="text-sm">
                            {asset.depart?.Name ? (
                              <div className="flex items-center gap-1.5">
                                <Building2 className="h-3.5 w-3.5 text-gray-400 shrink-0" />
                                <span className="text-gray-700">{asset.depart.Name}</span>
                              </div>
                            ) : (
                              <span className="text-gray-400">-</span>
                            )}
                          </TableCell>

                          <TableCell className="text-sm">
                            {asset.user?.name ? (
                              <div className="flex items-center gap-1.5">
                                <UserCheck className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                                <span className="text-gray-700">{asset.user.name}</span>
                              </div>
                            ) : (
                              <span className="text-gray-400">-</span>
                            )}
                          </TableCell>

                          <TableCell className="text-sm text-gray-700">
                            {asset.productType?.name || (
                              <span className="text-gray-400">-</span>
                            )}
                          </TableCell>

                          <TableCell className="text-sm text-gray-600">
                            {asset.assetDetail?.productManuf || (
                              <span className="text-gray-400">-</span>
                            )}
                          </TableCell>

                          <TableCell className="text-sm text-gray-600">
                            {asset.assetDetail?.model || (
                              <span className="text-gray-400">-</span>
                            )}
                          </TableCell>

                          <TableCell className="text-sm">
                            {asset.assetDetail?.serialNum ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-mono whitespace-nowrap">
                                {asset.assetDetail.serialNum}
                              </span>
                            ) : (
                              <span className="text-gray-400">-</span>
                            )}
                          </TableCell>

                          <TableCell>
                            {stateName ? (
                              <span
                                className={cn(
                                  "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap",
                                  badge.bgColor,
                                  badge.color
                                )}
                              >
                                {badge.icon}
                                {stateName}
                              </span>
                            ) : (
                              <span className="text-gray-400">-</span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            )}
          </div>

          {/* Modal de Crear Activo */}
          <CreateAssetModal
            productTypes={productTypes}
            vendors={vendors}
            assetStates={assetStates}
            companies={companies}
            sites={sites}
            isOpen={isCreateModalOpen}
            onClose={() => setIsCreateModalOpen(false)}
            onSuccess={handleCreateSuccess}
            onProductTypeCreated={handleProductTypeCreated}
          />

          {/* Modal de Editar Activo */}
          {editingAsset && (
            <EditAssetModal
              asset={editingAsset}
              productTypes={productTypes}
              vendors={vendors}
              assetStates={assetStates}
              companies={companies}
              sites={sites}
              isOpen={isEditModalOpen}
              onClose={() => {
                setIsEditModalOpen(false);
                setEditingAsset(null);
              }}
              onSuccess={handleEditSuccess}
              onOpenAssignment={handleOpenAssignment}
            />
          )}

          {/* Modal de Ficha Tecnica */}
          {detailAssetID && (
            <AssetDetailModal
              assetID={detailAssetID}
              isOpen={isDetailModalOpen}
              onClose={() => {
                setIsDetailModalOpen(false);
                setDetailAssetID(null);
              }}
              onEdit={handleDetailToEdit}
              onOpenAssignment={handleOpenAssignment}
              onOpenDeliveryReport={handleOpenDeliveryReport}
            />
          )}

          {/* Modal de Asignacion */}
          {assignmentAssetID && (
            <AssetAssignmentModal
              assetID={assignmentAssetID}
              isOpen={isAssignmentModalOpen}
              onClose={() => {
                setIsAssignmentModalOpen(false);
                setAssignmentAssetID(null);
              }}
              onSuccess={loadAssets}
            />
          )}

          {/* Modal de Reporte de Entrega */}
          {deliveryAssetID && (
            <DeliveryReportModal
              assetID={deliveryAssetID}
              isOpen={isDeliveryModalOpen}
              onClose={() => {
                setIsDeliveryModalOpen(false);
                setDeliveryAssetID(null);
              }}
            />
          )}

        </div>
      )}
    </MainLayout>
  );
}