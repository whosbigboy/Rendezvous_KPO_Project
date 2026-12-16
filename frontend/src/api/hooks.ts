import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuth } from "../auth/AuthContext";
import { api } from "./client";
import type {
  BookingDto,
  EventDto,
  EventFilters,
  MyBookingDto,
  NotificationDto,
  EventCounts,
  OrganizerDto,
  UserDto
} from "./types";

function toSearch(filters: EventFilters): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value) {
      search.set(key, value);
    }
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

export function useEvents(filters: EventFilters = {}) {
  return useQuery({
    queryKey: ["events", filters],
    queryFn: () => api<EventDto[]>(`/events${toSearch(filters)}`)
  });
}

export function useEvent(id: string | undefined) {
  return useQuery({
    queryKey: ["event", id],
    queryFn: () => api<EventDto>(`/events/${id}`),
    enabled: Boolean(id)
  });
}

export function useOrganizers(params: { q?: string } = {}) {
  const search = params.q ? `?q=${encodeURIComponent(params.q)}` : "";
  return useQuery({
    queryKey: ["organizers", params.q ?? ""],
    queryFn: () => api<OrganizerDto[]>(`/users/organizers${search}`)
  });
}

export function useOrganizer(id: string | undefined) {
  return useQuery({
    queryKey: ["organizer", id],
    queryFn: () => api<OrganizerDto>(`/users/${id}`),
    enabled: Boolean(id)
  });
}

export function useCreatedEvents(organizerId: string | undefined) {
  return useQuery({
    queryKey: ["created-events", organizerId],
    queryFn: () => api<EventDto[]>(`/users/${organizerId}/events`),
    enabled: Boolean(organizerId)
  });
}

/** Все встречи автора для личного кабинета: черновики, опубликованные и отменённые. */
export function useMyEvents(filters: { event_type?: string } = {}) {
  const { token } = useAuth();
  const search = filters.event_type ? `?event_type=${encodeURIComponent(filters.event_type)}` : "";
  return useQuery({
    queryKey: ["my-events", token, filters.event_type ?? ""],
    queryFn: () => api<EventDto[]>(`/users/me/events${search}`, { token }),
    enabled: Boolean(token)
  });
}

export function useMyEventsSummary() {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["my-events-summary", token],
    queryFn: () => api<EventCounts>("/users/me/events/summary", { token }),
    enabled: Boolean(token)
  });
}

export function useMyBookings() {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["my-bookings", token],
    queryFn: () => api<MyBookingDto[]>("/users/me/bookings", { token }),
    enabled: Boolean(token)
  });
}

export function useMyVisits() {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["my-visits", token],
    queryFn: () => api<EventDto[]>("/users/me/visits", { token }),
    enabled: Boolean(token)
  });
}

export function useMyLikes() {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["my-likes", token],
    queryFn: () => api<EventDto[]>("/users/me/likes", { token }),
    enabled: Boolean(token)
  });
}

export function useNotifications() {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["notifications", token],
    queryFn: () => api<NotificationDto[]>("/users/me/notifications", { token }),
    enabled: Boolean(token)
  });
}

export function useMySubscriptions() {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["my-subscriptions", token],
    queryFn: () =>
      api<{ organizer: UserDto; created_at: string }[]>("/users/me/subscriptions", { token }),
    enabled: Boolean(token)
  });
}

export function useUnreadCount() {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["unread", token],
    queryFn: () => api<{ unread: number }>("/users/me/notifications/unread-count", { token }),
    enabled: Boolean(token)
  });
}

export function useProfile() {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["profile", token],
    queryFn: () => api<UserDto>("/users/me", { token }),
    enabled: Boolean(token)
  });
}

export function useToggleLike() {
  const { token } = useAuth();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ eventId, liked }: { eventId: string; liked: boolean }) =>
      api<{ liked: boolean; like_count: number }>(
        `/events/${eventId}/like`,
        token ? { method: liked ? "DELETE" : "PUT", token } : {}
      ),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["events"] });
      void client.invalidateQueries({ queryKey: ["event"] });
      void client.invalidateQueries({ queryKey: ["my-likes"] });
    }
  });
}

export function useBook() {
  const { token } = useAuth();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (eventId: string) =>
      api<BookingDto>(`/events/${eventId}/bookings`, { method: "POST", token }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["events"] });
      void client.invalidateQueries({ queryKey: ["event"] });
      void client.invalidateQueries({ queryKey: ["my-bookings"] });
    }
  });
}

export function useCancelBooking() {
  const { token } = useAuth();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (eventId: string) =>
      api<void>(`/events/${eventId}/bookings/me`, { method: "DELETE", token }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["events"] });
      void client.invalidateQueries({ queryKey: ["event"] });
      void client.invalidateQueries({ queryKey: ["my-bookings"] });
    }
  });
}

export function useSubscribe() {
  const { token } = useAuth();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ organizerId, subscribed }: { organizerId: string; subscribed: boolean }) =>
      api<void>(`/users/${organizerId}/subscription`, {
        method: subscribed ? "DELETE" : "PUT",
        token
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["organizers"] });
      void client.invalidateQueries({ queryKey: ["organizer"] });
    }
  });
}

export function useReadNotification() {
  const { token } = useAuth();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (notificationId: string) =>
      api<NotificationDto>(`/users/me/notifications/${notificationId}/read`, {
        method: "POST",
        token
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["notifications"] });
      void client.invalidateQueries({ queryKey: ["unread"] });
    }
  });
}

export type EventPayload = {
  title: string;
  description: string;
  event_type: string;
  starts_at: string;
  duration_minutes: number;
  capacity: number;
  price: number;
};

export function useCreateEvent() {
  const { token } = useAuth();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (payload: EventPayload) =>
      api<EventDto>("/events", { method: "POST", body: payload, token }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["events"] });
      void client.invalidateQueries({ queryKey: ["created-events"] });
      void client.invalidateQueries({ queryKey: ["my-events"] });
      void client.invalidateQueries({ queryKey: ["my-events-summary"] });
    }
  });
}

export function useUpdateEvent(eventId: string | undefined) {
  const { token } = useAuth();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (payload: Partial<EventPayload>) =>
      api<EventDto>(`/events/${eventId}`, { method: "PATCH", body: payload, token }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["events"] });
      void client.invalidateQueries({ queryKey: ["event", eventId] });
      void client.invalidateQueries({ queryKey: ["created-events"] });
      void client.invalidateQueries({ queryKey: ["my-events"] });
      void client.invalidateQueries({ queryKey: ["my-events-summary"] });
    }
  });
}

export function usePublishEvent() {
  const { token } = useAuth();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (eventId: string) =>
      api<EventDto>(`/events/${eventId}/publish`, { method: "POST", token }),
    onSuccess: (_data, eventId) => {
      void client.invalidateQueries({ queryKey: ["events"] });
      void client.invalidateQueries({ queryKey: ["event", eventId] });
      void client.invalidateQueries({ queryKey: ["created-events"] });
      void client.invalidateQueries({ queryKey: ["my-events"] });
      void client.invalidateQueries({ queryKey: ["my-events-summary"] });
      void client.invalidateQueries({ queryKey: ["organizers"] });
      void client.invalidateQueries({ queryKey: ["unread"] });
    }
  });
}

export function useCancelEvent() {
  const { token } = useAuth();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (eventId: string) =>
      api<EventDto>(`/events/${eventId}/cancel`, { method: "POST", token }),
    onSuccess: (_data, eventId) => {
      void client.invalidateQueries({ queryKey: ["events"] });
      void client.invalidateQueries({ queryKey: ["event", eventId] });
      void client.invalidateQueries({ queryKey: ["created-events"] });
      void client.invalidateQueries({ queryKey: ["my-events"] });
      void client.invalidateQueries({ queryKey: ["my-events-summary"] });
    }
  });
}

export function useUpdateProfile() {
  const { token } = useAuth();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (payload: { name?: string }) =>
      api<UserDto>("/users/me", { method: "PATCH", body: payload, token }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["profile"] });
      void client.invalidateQueries({ queryKey: ["organizer"] });
    }
  });
}
