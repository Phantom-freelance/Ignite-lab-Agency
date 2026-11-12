export interface ClientOrder {
  id: string; service_name?: string; status: string; created_at: string;
  amount: string; notes?: string;
}
export interface ClientInvoice {
  id: string; status: string; created_at: string; due_date?: string; amount: string;
}
