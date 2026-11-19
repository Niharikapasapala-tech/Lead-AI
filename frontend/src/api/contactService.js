import { supabase } from "../lib/supabase";

// Contact service error helper
function handleError(error) {
  if (error) {
    throw new Error(error.message || "Contact operation failed");
  }
}

// Get all contact methods for a lead
export async function getContactMethods(leadId) {
  if (!leadId) {
    throw new Error("Lead ID is required");
  }

  // Database query will be added after schema confirmation.
}

// Add a contact method
export async function addContactMethod(leadId, data) {
  if (!leadId) {
    throw new Error("Lead ID is required");
  }

  // Insert query will be added after schema confirmation.
}

// Update a contact method
export async function updateContactMethod(contactId, data) {
  if (!contactId) {
    throw new Error("Contact ID is required");
  }

  // Update query will be added after schema confirmation.
}

// Delete a contact method
export async function deleteContactMethod(contactId) {
  if (!contactId) {
    throw new Error("Contact ID is required");
  }

  // Delete query will be added after schema confirmation.
}

// Save preferred contact method
export async function savePreferredContact(leadId, contactId) {
  if (!leadId || !contactId) {
    throw new Error("Lead ID and Contact ID are required");
  }

  // Preferred contact query will be added after schema confirmation.
}

// Get contact progress
export async function getContactProgress(leadId) {
  if (!leadId) {
    throw new Error("Lead ID is required");
  }

  // Select query will be added after schema confirmation.
}

// Update contact progress
export async function updateContactProgress(leadId, data) {
  if (!leadId) {
    throw new Error("Lead ID is required");
  }

  // Upsert query will be added after schema confirmation.
}