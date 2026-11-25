
export const callbackCustomers = [
  {
    id: 1,
    name: "Ravi Kumar",
    email: "ravi@example.com",
    phone: "9876543210",
    status: "Continuing",
    contacts: [
      {
        step: "Second Contact",
        date: "2026-11-12",
        description: "Customer requested product pricing."
      },
      {
        step: "Third Contact",
        date: "2026-11-14",
        description: "Discussed product features and offers."
      },
      {
        step: "Fourth Contact",
        date: "2026-11-16",
        description: "Customer requested a discount."
      }
    ]
  },
  {
    id: 2,
    name: "Priya Sharma",
    email: "priya@example.com",
    phone: "9876501234",
    status: "Deal Completed",
    contacts: [
      {
        step: "Second Contact",
        date: "2026-11-10",
        description: "Customer asked about availability."
      },
      {
        step: "Third Contact",
        date: "2026-11-13",
        description: "Customer confirmed the purchase."
      },
      {
        step: "Final Contact",
        date: "2026-11-15",
        description: "Deal finalized successfully."
      }
    ]
  },
  {
    id: 3,
    name: "Karan Singh",
    email: "karan@example.com",
    phone: "9876512345",
    status: "Rejected",
    contacts: [
      {
        step: "Second Contact",
        date: "2026-11-11",
        description: "Customer was not interested."
      },
      {
        step: "Closing Contact",
        date: "2026-11-12",
        description: "Customer declined the offer."
      }
    ]
  }
];

export const closingCustomers = [
  {
    id: 101,
    name: "Priya Sharma",
    email: "priya@example.com",
    phone: "9876501234",
    product: "Premium Toothpaste Pack",
    orderSize: "12 Units",
    description: "Regular customer interested in bulk purchases.",
    closingDate: "2026-11-15",
    nextFollowUp: "2027-02-15",
    status: "Deal Completed"
  }
];

export const flowStages = [
  { id: "new", label: "New Leads", count: 24 },
  { id: "initial", label: "Initial Contact", count: 18 },
  { id: "callbacks", label: "Callbacks / Loopbacks", count: 12 },
  { id: "closing", label: "Closing", count: 8 }
];
