import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuth } from "../auth/AuthContext";
import { api } from "./client";
import type {
  BookingDto,
  EventCounts,
  EventDto,
  EventFilters,
  MyBookingDto,
  NotificationDto,
  OrganizerDto,
  Page,
  Paging,
  SubscriptionDto,
  UserDto
} from "./types";

export type OrganizerSort = "popular" | "events" | "name_asc" | "name_desc";

function toSearch(params: object): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params as Record<string, unknown>)) {
    const printable =
      typeof value === "string" || typeof value === "number" || typeof value === "boolean";
    if (printable && value !== "" && value !== false) {
      search.set(key, String(value));
    }
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

export function useEvents(filters: EventFilters & Paging = {}) {
  return useQuery({
    queryKey: ["events", filters],
    queryFn: () => api<Page<EventDto>>(`/events${toSearch(filters)}`)
  });
}

export function useEvent(id: string | undefined) {
  return useQuery({
    queryKey: ["event", id],
    queryFn: () => api<EventDto>(`/events/${id}`),
    enabled: Boolean(id)
  });
}

export function useOrganizers(
  params: {
    q?: string;
    subscribed?: boolean;
    exclude_subscribed?: boolean;
    sort?: OrganizerSort;
  } & Paging = {}
) {
  return useQuery({
    queryKey: ["organizers", params],
    queryFn: () => api<Page<OrganizerDto>>(`/users/organizers${toSearch(params)}`)
  });
}

/** Участники встречи: доступны только её автору. */
export function useParticipants(eventId: string | undefined, enabled: boolean) {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["participants", eventId, token],
    queryFn: () =>
      api<Page<UserDto>>(`/events/${eventId}/participants${toSearch({ limit: 100 })}`, { token }),
    enabled: enabled && Boolean(eventId) && Boolean(token)
  });
}

export function useOrganizer(id: string | undefined) {
  return useQuery({
    queryKey: ["organizer", id],
    queryFn: () => api<OrganizerDto>(`/users/${id}`),
    enabled: Boolean(id)
  });
}

export function useCreatedEvents(organizerId: string | undefined, paging: Paging = {}) {
  return useQuery({
    queryKey: ["created-events", organizerId, paging],
    queryFn: () => api<Page<EventDto>>(`/users/${organizerId}/events${toSearch(paging)}`),
    enabled: Boolean(organizerId)
  });
}

/** Все встречи автора для личного кабинета: черновики, опубликованные и отменённые. */
export function useMyEvents(filters: { event_type?: string } & Paging = {}) {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["my-events", token, filters],
    queryFn: () => api<Page<EventDto>>(`/users/me/events${toSearch(filters)}`, { token }),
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

export function useMyBookings(paging: Paging = {}) {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["my-bookings", token, paging],
    queryFn: () => api<Page<MyBookingDto>>(`/users/me/bookings${toSearch(paging)}`, { token }),
    enabled: Boolean(token)
  });
}

export function useMyVisits(paging: Paging = {}) {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["my-visits", token, paging],
    queryFn: () => api<Page<EventDto>>(`/users/me/visits${toSearch(paging)}`, { token }),
    enabled: Boolean(token)
  });
}

export function useMyLikes(paging: Paging = {}) {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["my-likes", token, paging],
    queryFn: () => api<Page<EventDto>>(`/users/me/likes${toSearch(paging)}`, { token }),
    enabled: Boolean(token)
  });
}

export function useNotifications(paging: Paging & { unread?: boolean } = { limit: 10 }) {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["notifications", token, paging],
    queryFn: () =>
      api<Page<NotificationDto>>(`/users/me/notifications${toSearch(paging)}`, { token }),
    enabled: Boolean(token)
  });
}

export function useMySubscriptions(paging: Paging = { limit: 100 }) {
  const { token } = useAuth();
  return useQuery({
    queryKey: ["my-subscriptions", token, paging],
    queryFn: () =>
      api<Page<SubscriptionDto>>(`/users/me/subscriptions${toSearch(paging)}`, { token }),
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
      // Кнопка «Подписаться» читает мой список подписок — его тоже перезапрашиваем.
      void client.invalidateQueries({ queryKey: ["my-subscriptions"] });
      void client.invalidateQueries({ queryKey: ["organizers"] });
      void client.invalidateQueries({ queryKey: ["organizer"] });
      void client.invalidateQueries({ queryKey: ["events"] });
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

export function useDeleteNotification() {
  const { token } = useAuth();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (notificationId: string) =>
      api<void>(`/users/me/notifications/${notificationId}`, { method: "DELETE", token }),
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
      void client.invalidateQueries({ queryKey: ["organizers"] });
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
      void client.invalidateQueries({ queryKey: ["organizers"] });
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
      void client.invalidateQueries({ queryKey: ["organizers"] });
    }
  });
}
