export interface User { id: string; username: string; displayName: string; roles: string[]; permissions: string[]; organizationIds: string[] }
export interface AdministrativeUser {
  id: string;
  username: string;
  displayName: string;
  active: boolean;
  failedLoginCount: number;
  lockedUntil: string | null;
  passwordChangedAt: string;
  createdAt: string;
  updatedAt: string;
  roles: Array<{ role: { code: string; name: string } }>;
  memberships: Array<{ organization: { code: string; name: string } }>;
}
export interface ApiErrorPayload { error: { code: string; message: string; details?: unknown; requestId?: string } }
export interface Paginated<T> { items: T[]; meta: { page: number; pageSize: number; total: number; pageCount: number } }
export interface DashboardData {
  containersInTerminal: number; occupiedTeu: number; occupancyPercent: number; availableSlots: number;
  categories: Record<string, number>; berthedVessels: number; activeHolds: number; pendingInspections: number;
  activeWorkOrders: number; outstandingAmount: string; currency: string; dailyGateIn: number; dailyGateOut: number; dailyMoves: number;
}
export interface ContainerVisit {
  id: string; category: string; operationalStatus: string; customsStatus: string; paymentStatus: string; grossWeightKg?: string;
  updatedAt: string; container: { id: string; number: string; isoSizeType: string; sizeFeet: number; equipmentType: string; ownerOrganization?: { name: string }; shippingLine?: { name: string } };
  occupancy?: { yardSlot: { code: string } }; holds: Array<{ id: string; type: string; reason: string }>;
}
export interface YardSlot { id: string; code: string; bay: number; row: number; tier: number; enabled: boolean; reserved: boolean; lengthFeet: number; occupancy?: { containerVisit: { id: string; category: string; container: { number: string } } } }
export interface YardBlock { id: string; code: string; name: string; category: string; restricted: boolean; reeferPower: boolean; hazardous: boolean; slots: YardSlot[] }
export interface VesselVisitSummary {
  id: string; voyageNumber: string; eta: string; etd: string; status: string;
  expectedImport: number; expectedExport: number; expectedTransshipment: number; completedMoves: number;
  vessel: { id: string; name: string; imoNumber: string; loaMeters: string; draftMeters: string };
  reservations: Array<{ id: string; berthId: string; startsAt: string; endsAt: string; status: string }>;
}
export interface BerthReservation {
  id: string; berthId: string; vesselVisitId: string; startsAt: string; endsAt: string; bufferMinutes: number; status: string;
  vesselVisit: VesselVisitSummary;
}
export interface BerthRecord {
  id: string; code: string; name: string; lengthMeters: string; maxDraftMeters: string; active: boolean;
  reservations: BerthReservation[];
}
export interface VesselRecord {
  id: string; name: string; imoNumber: string; mmsi: string | null; callSign: string | null; flag: string | null; type: string | null;
  loaMeters: string; beamMeters: string | null; draftMeters: string; teuCapacity: number | null;
  shippingLine: { id: string; code: string; name: string } | null;
  visits: Array<Omit<VesselVisitSummary, 'vessel' | 'reservations'>>;
}
