export type EventStatus = "draft" | "published" | "cancelled";

/** Ответ списочных эндпоинтов: элементы страницы и общее количество. */
export interface Page<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface Paging {
  limit?: number;
  offset?: number;
}

export interface SubscriptionDto {
  organizer: UserDto;
  created_at: string;
}
export type BookingStatus = "active" | "cancelled";

export interface UserDto {
  id: string;
  email?: string;
  name: string;
  created_at?: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: UserDto;
}

export interface EventDto {
  id: string;
  organizer_id: string;
  title: string;
  description: string;
  event_type: string;
  starts_at: string;
  duration_minutes: number;
  capacity: number;
  price: number;
  status: EventStatus;
  booked_count: number;
  available_seats: number;
  like_count: number;
  liked_by_me: boolean;
}

export interface BookingDto {
  id: string;
  event_id: string;
  user_id: string;
  status: BookingStatus;
  created_at: string;
}

export interface MyBookingDto {
  booking: BookingDto;
  event: EventDto;
}

export interface OrganizerDto {
  id: string;
  name: string;
  events_count?: number;
  followers_count?: number;
}

export interface EventCounts {
  draft: number;
  published: number;
  cancelled: number;
}

export interface NotificationDto {
  id: string;
  kind: string;
  message: string;
  event_id: string | null;
  created_at: string;
  read_at: string | null;
}

export interface EventFilters {
  event_type?: string;
  q?: string;
  starts_after?: string;
  starts_before?: string;
  subscribed?: boolean;
}
