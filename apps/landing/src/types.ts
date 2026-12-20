export type Feature = {
  id: string;
  label: string;
  title: string;
  description: string;
  tagline: string;
  detail_title: string;
  detail_description: string;
  benefits: string[];
};
export type Plan = {
  name: string;
  icon: string;
  description: string;
  price: number;
  price_period: string;
  price_note: string;
  popular: boolean;
  included_title: string;
  features: string[];
};
export type SiteContent = {
  hero: {
    badge: string;
    title_first: string;
    title_second: string;
    title_accent: string;
    description: string;
  };
  industries: { name: string; icon: string }[];
  features: Feature[];
  stats: {
    value: number;
    suffix: string;
    label: string;
    description: string;
  }[];
  benefits: { icon: string; title: string; description: string }[];
  plans: Plan[];
  faqs: { question: string; answer: string }[];
};
export type OwnerData = {
  business: string;
  period: string;
  revenue: number;
  revenue_change: string;
  transactions: number;
  transaction_change: string;
  average: number;
  chart: number[];
  chart_labels: string[];
  notification: string;
  transactions_list: {
    reference: string;
    customer: string;
    total: number;
    method: string;
    time: string;
  }[];
  best_seller: { name: string; quantity: number };
};
export type Product = {
  id: string;
  name: string;
  price: number;
  category: string;
  color: string;
  icon: string;
};
export type PosData = {
  business: string;
  products: Product[];
  order_number: string;
};
export type AttendanceData = {
  employee: string;
  initials: string;
  role: string;
  location: string;
  clock_in: string;
  present: number;
  total: number;
  date: string;
  team: {
    name: string;
    initials: string;
    role: string;
    time: string;
    status: string;
  }[];
};
export type DemoOrder = {
  id: string;
  reference: string;
  total: number;
  created_at: string;
  items: { name: string; quantity: number; price: number }[];
};
export type DemoData = {
  owner_weekly: OwnerData;
  owner_monthly: OwnerData;
  attendance: AttendanceData;
  pos: PosData;
  orders: DemoOrder[];
};
