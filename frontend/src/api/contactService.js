import api from "./apiClient";

const METHODS_OF_LEAD = (leadId) => `/leads/${leadId}/contact-methods/`;
const METHOD = (id) => `/contact-methods/${id}/`;
const PREFER = (id) => `/contact-methods/${id}/prefer/`;
const PROGRESS = (leadId) => `/leads/${leadId}/contact-progress/`;
const COMPLETE = (leadId) => `/leads/${leadId}/contact-progress/complete/`;

const nullIfEmpty = (value) => (value ? value : null);

function pickMethodFields(source = {}) {
  const body = {};
  if (source.type !== undefined) body.type = source.type;
  if (source.value !== undefined) body.value = source.value;
  if (source.note !== undefined) body.note = source.note;
  return body;
}

// Get all contact methods for a lead
export async function getContactMethods(leadId) {
  if (!leadId) throw new Error("Lead ID is required");

  const { data } = await api.get(METHODS_OF_LEAD(leadId));
  return data;
}

// Add a contact method
export async function addContactMethod(leadId, methodData) {
  if (!leadId) throw new Error("Lead ID is required");

  const { data } = await api.post(
    METHODS_OF_LEAD(leadId),
    pickMethodFields(methodData)
  );
  return data;
}

// Update a contact method
export async function updateContactMethod(contactId, updates) {
  if (!contactId) throw new Error("Contact ID is required");

  const { data } = await api.patch(METHOD(contactId), pickMethodFields(updates));
  return data;
}

// Delete a contact method
export async function deleteContactMethod(contactId) {
  if (!contactId) throw new Error("Contact ID is required");

  await api.delete(METHOD(contactId));
  return true;
}

// Save preferred contact method
export async function savePreferredContact(leadId, contactId) {
  if (!leadId || !contactId) {
    throw new Error("Lead ID and Contact ID are required");
  }

  await api.post(PREFER(contactId));
  return true;
}

// Get contact progress
export async function getContactProgress(leadId) {
  if (!leadId) throw new Error("Lead ID is required");

  const { data } = await api.get(PROGRESS(leadId));
  return data;
}

export async function updateContactProgress(leadId, updates) {
  if (!leadId) throw new Error("Lead ID is required");

  const body = { ...updates };
  delete body.lead_id;
  delete body.completed_at;
  delete body.updated_at;

  if ("last_contacted_at" in body) {
    body.last_contacted_at = nullIfEmpty(body.last_contacted_at);
  }
  if ("next_follow_up_at" in body) {
    body.next_follow_up_at = nullIfEmpty(body.next_follow_up_at);
  }

  const { data } = await api.patch(PROGRESS(leadId), body);
  return data;
}

export async function completeContactStage(leadId) {
  if (!leadId) throw new Error("Lead ID is required");

  const { data } = await api.post(COMPLETE(leadId));

  return {
    leadId: String(leadId),
    completed: true,
    completedAt: data.completed_at,
  };
}

// Check whether Contact stage is completed
export async function isContactStageComplete(leadId) {
  if (!leadId) throw new Error("Lead ID is required");

  const progress = await getContactProgress(leadId);
  return Boolean(progress.completed_at);
}
