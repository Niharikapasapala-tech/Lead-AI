
const STORAGE_KEY = "lead-pilot-contact-v1";

// Read saved Contact data
function getStoredData() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : {};
  } catch {
    throw new Error("Unable to read Contact data");
  }
}

// Save Contact data
function saveStoredData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    throw new Error("Unable to save Contact data");
  }
}

// Get data for one lead
function getLeadData(data, leadId) {
  return data[String(leadId)] || {
    methods: [],
    progress: {
      contact_status: "not_contacted",
      approach_notes: "",
    },
    completedAt: null,
  };
}

// Get all contact methods for a lead
export async function getContactMethods(leadId) {
  if (!leadId) throw new Error("Lead ID is required");

  const data = getStoredData();
  return getLeadData(data, leadId).methods;
}

// Add a contact method
export async function addContactMethod(leadId, methodData) {
  if (!leadId) throw new Error("Lead ID is required");

  const data = getStoredData();
  const leadData = getLeadData(data, leadId);

  const newMethod = {
    ...methodData,
    id: `CONTACT-${Date.now()}`,
    lead_id: String(leadId),
  };

  leadData.methods.push(newMethod);
  data[String(leadId)] = leadData;
  saveStoredData(data);

  return newMethod;
}

// Update a contact method
export async function updateContactMethod(contactId, updates) {
  if (!contactId) throw new Error("Contact ID is required");

  const data = getStoredData();

  for (const leadData of Object.values(data)) {
    const index = leadData.methods.findIndex(
      (method) => method.id === contactId
    );

    if (index !== -1) {
      leadData.methods[index] = {
        ...leadData.methods[index],
        ...updates,
        id: contactId,
      };

      saveStoredData(data);
      return leadData.methods[index];
    }
  }

  throw new Error("Contact method not found");
}

// Delete a contact method
export async function deleteContactMethod(contactId) {
  if (!contactId) throw new Error("Contact ID is required");

  const data = getStoredData();

  for (const leadData of Object.values(data)) {
    const index = leadData.methods.findIndex(
      (method) => method.id === contactId
    );

    if (index !== -1) {
      leadData.methods.splice(index, 1);
      saveStoredData(data);
      return true;
    }
  }

  throw new Error("Contact method not found");
}

// Save preferred contact method
export async function savePreferredContact(leadId, contactId) {
  if (!leadId || !contactId) {
    throw new Error("Lead ID and Contact ID are required");
  }

  const data = getStoredData();
  const leadData = getLeadData(data, leadId);

  const exists = leadData.methods.some(
    (method) => method.id === contactId
  );

  if (!exists) {
    throw new Error("Contact method not found for this lead");
  }

  leadData.methods = leadData.methods.map((method) => ({
    ...method,
    is_preferred: method.id === contactId,
  }));

  data[String(leadId)] = leadData;
  saveStoredData(data);

  return true;
}

// Get contact progress
export async function getContactProgress(leadId) {
  if (!leadId) throw new Error("Lead ID is required");

  const data = getStoredData();
  return getLeadData(data, leadId).progress;
}

// Update contact progress
export async function updateContactProgress(leadId, updates) {
  if (!leadId) throw new Error("Lead ID is required");

  const data = getStoredData();
  const leadData = getLeadData(data, leadId);

  leadData.progress = {
    ...leadData.progress,
    ...updates,
  };

  data[String(leadId)] = leadData;
  saveStoredData(data);

  return leadData.progress;
}

// Complete the Contact stage separately
export async function completeContactStage(leadId) {
  if (!leadId) throw new Error("Lead ID is required");

  const data = getStoredData();
  const leadData = getLeadData(data, leadId);

  leadData.completedAt = new Date().toISOString();

  data[String(leadId)] = leadData;
  saveStoredData(data);

  return {
    leadId: String(leadId),
    completed: true,
    completedAt: leadData.completedAt,
  };
}

// Check whether Contact stage is completed
export async function isContactStageComplete(leadId) {
  if (!leadId) throw new Error("Lead ID is required");

  const data = getStoredData();
  const leadData = getLeadData(data, leadId);

  return Boolean(leadData.completedAt);
}
