export type Tab =
  | "profile"
  | "addresses"
  | "orders"
  | "favourites"
  | "notifications"
  | "reviews"
  | "posts"
  | "security"
  | "settings";

export interface ProfileUser {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  sex: string | null;
  dateOfBirth: string | null;
  role: string;
}
