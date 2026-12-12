export type User = { id: string; email: string; role: "user" | "admin" };
export type Credentials = { email: string; password: string };
export type EventFields = {
  code: string;
  title: string;
  description: string;
  venue: string;
  category: string;
  starts_at: string;
  price: string;
};
export type EventInput = EventFields & { total_capacity: number };
export type Experience = EventInput & {
  id: string;
  available_seats: number;
  created_at: string;
};
export type Booking = {
  id: string;
  event_id: string;
  quantity: number;
  unit_price: string;
  total_price: string;
  created_at: string;
  cancelled_at: string | null;
  status: "confirmed" | "cancelled";
};
export type BookingHistory = Booking & {
  event_title: string;
  event_starts_at: string;
};
export type Filters = {
  q: string;
  venue: string;
  category: string;
  date_from: string;
  date_to: string;
  min_price: string;
  max_price: string;
};
