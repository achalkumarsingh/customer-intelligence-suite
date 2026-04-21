"use client";

import React, { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader } from "lucide-react";
import Link from "next/link";
import { ticketsApi, customersApi } from "@/lib/api";
import { toast } from "@/store/toastStore";
import type { Customer } from "@/types";

const CHANNELS = ["email", "phone", "chat", "social"] as const;
const PRIORITIES = ["low", "medium", "high", "critical"] as const;

export default function NewTicketPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    subject: "",
    description: "",
    channel: "email" as const,
    priority: "medium" as const,
    customer_id: "",
    customer_email: "",
  });

  const { data: customersList = [] } = useQuery({
    queryKey: ["customers"],
    queryFn: () => customersApi.list({ limit: 100 }).then((r) => r.data),
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => ticketsApi.create(data),
    onSuccess: (response: any) => {
      const ticketId = response.data?.id;
      toast.success("Ticket created successfully");
      router.push(`/tickets/${ticketId}`);
    },
    onError: (error: any) => {
      const message = error.response?.data?.detail || "Failed to create ticket";
      toast.error(message);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.subject.trim()) {
      toast.error("Subject is required");
      return;
    }

    if (!formData.description.trim()) {
      toast.error("Description is required");
      return;
    }

    if (!formData.customer_id) {
      toast.error("Customer is required");
      return;
    }

    createMutation.mutate({
      subject: formData.subject,
      description: formData.description,
      channel: formData.channel,
      priority: formData.priority,
      customer_id: formData.customer_id,
      customer_email: formData.customer_email || undefined,
    });
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const selectedCustomer = (customersList as Customer[])?.find((c: Customer) => c.id === formData.customer_id);

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href="/tickets">
          <button className="btn-ghost p-2">
            <ArrowLeft size={18} />
          </button>
        </Link>
        <h1 className="text-2xl font-bold">Create New Ticket</h1>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="glass-card p-6 max-w-2xl">
        <div className="flex flex-col gap-5">
          {/* Subject */}
          <div>
            <label className="block text-sm font-semibold mb-2">Subject *</label>
            <input
              type="text"
              name="subject"
              value={formData.subject}
              onChange={handleChange}
              placeholder="Brief description of the issue"
              className="nx-input w-full"
              disabled={createMutation.isPending}
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-semibold mb-2">Description *</label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              placeholder="Detailed description of the issue"
              className="nx-input w-full"
              rows={5}
              disabled={createMutation.isPending}
            />
          </div>

          {/* Customer */}
          <div>
            <label className="block text-sm font-semibold mb-2">Customer *</label>
            <select
              name="customer_id"
              value={formData.customer_id}
              onChange={handleChange}
              className="nx-input w-full"
              disabled={createMutation.isPending}
            >
              <option value="">Select a customer</option>
              {(customersList as Customer[])?.map((customer: Customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.full_name} ({customer.email})
                </option>
              ))}
            </select>
          </div>

          {/* Customer Email (auto-filled) */}
          {selectedCustomer && (
            <div>
              <label className="block text-sm font-semibold mb-2">Customer Email</label>
              <input
                type="email"
                value={selectedCustomer.email}
                className="nx-input w-full"
                disabled
              />
            </div>
          )}

          {/* Channel */}
          <div>
            <label className="block text-sm font-semibold mb-2">Channel</label>
            <select
              name="channel"
              value={formData.channel}
              onChange={handleChange}
              className="nx-input w-full"
              disabled={createMutation.isPending}
            >
              {CHANNELS.map((ch) => (
                <option key={ch} value={ch}>
                  {ch.charAt(0).toUpperCase() + ch.slice(1)}
                </option>
              ))}
            </select>
          </div>

          {/* Priority */}
          <div>
            <label className="block text-sm font-semibold mb-2">Priority</label>
            <select
              name="priority"
              value={formData.priority}
              onChange={handleChange}
              className="nx-input w-full"
              disabled={createMutation.isPending}
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p.charAt(0).toUpperCase() + p.slice(1)}
                </option>
              ))}
            </select>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4">
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="btn-primary flex items-center gap-2 py-2.5 px-4"
            >
              {createMutation.isPending && <Loader size={14} className="animate-spin" />}
              {createMutation.isPending ? "Creating..." : "Create Ticket"}
            </button>
            <Link href="/tickets">
              <button type="button" className="btn-ghost py-2.5 px-4">
                Cancel
              </button>
            </Link>
          </div>
        </div>
      </form>
    </div>
  );
}
