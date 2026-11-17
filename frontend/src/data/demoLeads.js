// Sample data so the dashboard has something to show before the API exists.
// All names, emails and numbers are made up (example.com / 90000 0000x).

export const demoLeads = [
  {
    id: 'LEAD-0001',
    name: 'Ravi Kumar',
    email: 'ravi.kumar@example.com',
    phone: '9000000001',
    company: 'Sunrise Interiors',
    status: 'Hot',
    score: 86,
    tags: ['Referral', 'Demo booked'],
  },
  {
    id: 'LEAD-0002',
    name: 'Sita Reddy',
    email: 'sita.reddy@example.com',
    phone: '9000000002',
    company: 'Greenleaf Foods',
    status: 'Warm',
    score: 58,
    tags: ['Website'],
  },
  {
    id: 'LEAD-0003',
    name: 'John Mathew',
    email: 'john.mathew@example.com',
    phone: '9000000003',
    company: 'Northwind Traders',
    status: 'Cold',
    score: 24,
    tags: [],
  },
  {
    id: 'LEAD-0004',
    name: 'Priya Nair',
    email: 'priya.nair@example.com',
    phone: '9000000004',
    company: 'Bluewave Tech',
    status: 'Hot',
    score: 74,
    tags: ['Pricing asked', 'Urgent'],
  },
  {
    id: 'LEAD-0005',
    name: 'Arjun Mehta',
    email: 'arjun.mehta@example.com',
    phone: '9000000005',
    company: 'Mehta & Sons',
    status: 'Warm',
    score: 47,
    tags: ['Brochure sent'],
  },
]

export const demoStats = {
  total: 128,
  hot: 23,
  converted: 17,
}

export const demoFollowUps = [
  { leadName: 'Ravi Kumar', dueDate: 'Today, 4:00 PM' },
  { leadName: 'Priya Nair', dueDate: 'Tomorrow, 11:00 AM' },
]
