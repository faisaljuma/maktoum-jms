export type UserRole = 'driver' | 'journey_manager' | 'admin' | 'system_admin';

export type JourneyStatus =
  | 'draft'
  | 'pending_approval'
  | 'auto_approved'
  | 'approved'
  | 'rejected'
  | 'changes_requested'
  | 'in_progress'
  | 'completed'
  | 'arrived_early'
  | 'arrived_late'
  | 'expired'
  | 'cancelled';

export type AlertPriority = 'critical' | 'high' | 'medium' | 'low';
export type AlertType = 'journey' | 'vehicle' | 'compliance';
export type NotificationType =
  | 'journey_submitted'
  | 'journey_approved'
  | 'journey_rejected'
  | 'journey_auto_approved'
  | 'changes_requested'
  | 'early_departure_request'
  | 'early_departure_approved'
  | 'departure_overdue'
  | 'arrival_overdue'
  | 'arrived_early'
  | 'arrived_late'
  | 'vehicle_expiry'
  | 'vehicle_suspended'
  | 'high_risk_journey'
  | 'revalidation_required'
  | 'journey_expired'
  | 'company_news';

export type VehicleStatus = 'active' | 'suspended' | 'maintenance' | 'retired';

export interface AppUser {
  uid: string;
  employeeId: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  status: 'active' | 'inactive';
  fcmTokens?: string[];
  photoURL?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Vehicle {
  vehicleId: string;
  plateNumber: string;
  type: string;
  make: string;
  model: string;
  year?: number;
  vin: string;
  department: string;
  assignedLocation: string;
  maxSpeed: number;
  status: VehicleStatus;
  registrationExpiry: Date;
  insuranceExpiry: Date;
  rasExpiry: Date;
  serviceDueKm: number;
  serviceDueDate?: Date;
  currentOdometerKm?: number;
  routeRestrictions?: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface Passenger {
  passengerId: string;
  journeyId: string;
  type: 'internal' | 'visitor';
  fullName: string;
  company?: string;
  email?: string;
  phone?: string;
  employeeId?: string;
}

export interface Journey {
  journeyId: string;
  journeyNumber: string;
  driverId: string;
  managerId?: string;
  vehicleId: string;
  fromLocation: string;
  toLocation: string;
  estimatedDistanceKm: number;
  plannedDeparture: Date;
  plannedDuration: number;
  expectedArrival: Date;
  actualDeparture?: Date;
  actualArrival?: Date;
  speedValidationResult: {
    requiredSpeed: number;
    allowedSpeed: number;
    riskLevel: 'green' | 'yellow' | 'red';
  };
  earlyDepartureApproved?: boolean;
  earlyDepartureApprovedBy?: string;
  departureNotes?: string;
  arrivalNotes?: string;
  arrivalReason?: string;
  status: JourneyStatus;
  rejectedReason?: string;
  changesRequested?: string;
  gpsStart?: { latitude: number; longitude: number; address: string };
  gpsEnd?: { latitude: number; longitude: number; address: string };
  deviceInfo?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Checklist {
  checklistId: string;
  journeyId: string;
  driverId: string;
  items: ChecklistItem[];
  completedAt?: Date;
  createdAt: Date;
}

export interface ChecklistItem {
  label: string;
  checked: boolean;
  category: string;
}

export interface Alert {
  alertId: string;
  type: AlertType;
  priority: AlertPriority;
  title: string;
  description: string;
  relatedJourneyId?: string;
  relatedVehicleId?: string;
  isRead: boolean;
  resolvedAt?: Date;
  createdBy?: string;
  createdAt: Date;
}

export interface Notification {
  notificationId: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  relatedJourneyId?: string;
  isRead: boolean;
  readAt?: Date;
  createdAt: Date;
}

export interface AuditLog {
  logId: string;
  userId: string;
  userEmail: string;
  userName: string;
  action: string;
  resource: string;
  resourceId: string;
  oldValue?: Record<string, unknown>;
  newValue?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  createdAt: Date;
}

export interface JourneyRule {
  ruleId: string;
  key: string;
  value: number | string | boolean;
  description: string;
  updatedBy: string;
  updatedAt: Date;
}

export interface NewsUpdate {
  newsId: string;
  title: string;
  body: string;
  priority: AlertPriority;
  createdBy: string;
  expiresAt?: Date;
  createdAt: Date;
}

export interface DashboardStats {
  pending: number;
  approved: number;
  inProgress: number;
  completed: number;
  rejected: number;
  expired: number;
  alerts: number;
}

export interface ReportFilter {
  dateFrom?: Date;
  dateTo?: Date;
  driverId?: string;
  vehicleId?: string;
  status?: JourneyStatus;
}
