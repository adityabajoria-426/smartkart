import catalogue from "./catalogue.json";
export type Bay = {
  id: string;
  station: "Entrance" | "Exit";
  cart: string | null;
  maintenance: boolean;
};
export type Session = {
  id: string;
  cart: string;
  mode: string;
  issuedAt: string;
  returnedAt?: string;
  returnBay?: string;
  badge?: boolean;
  memberId?: string;
  issuedBy?: string;
};
export type Task = {
  id: string;
  kind: "help" | "collection";
  message: string;
  status: "open" | "in-progress" | "complete";
  createdAt: string;
  ownerKey?: string;
  assignedTo?: string;
  updatedAt?: string;
};
export type DemoState = {
  summary?: {
    totalSessions: number;
    returnedSessions: number;
    averageMinutes: number | null;
    openTasks: number;
    modes: Record<string, number>;
  };
  bays: Bay[];
  sessions: Session[];
  tasks: Task[];
  events: { id: string; at: string; message: string }[];
  list: { id: string; checked: boolean; quantity?: number }[];
  closed: string[];
  pending: Record<string, { bay: string; started: number }>;
  receipts: string[];
};
export const makeSeed = (): DemoState => ({
  bays: [
    { id: "B01", station: "Entrance", cart: "SK-001", maintenance: false },
    { id: "B02", station: "Entrance", cart: "SK-002", maintenance: false },
    { id: "B03", station: "Entrance", cart: null, maintenance: false },
    { id: "B04", station: "Exit", cart: "SK-004", maintenance: false },
    { id: "B05", station: "Exit", cart: null, maintenance: false },
  ],
  sessions: [
    {
      id: "DEMO-001",
      cart: "SK-003",
      mode: "Guest",
      issuedAt: new Date(Date.now() - 18 * 60000).toISOString(),
    },
    {
      id: "DEMO-002",
      cart: "SK-005",
      mode: "Member",
      issuedAt: new Date(Date.now() - 7 * 60000).toISOString(),
    },
  ],
  tasks: [
    {
      id: "TASK-001",
      kind: "collection",
      message:
        "Move 1 trolley from Exit to Entrance. Confirm arrival before completing.",
      status: "open",
      createdAt: new Date().toISOString(),
    },
  ],
  events: [
    {
      id: "seed",
      at: new Date().toISOString(),
      message: "Demo station ready · 5 trolleys across entrance and exit",
    },
  ],
  list: ["A03", "A07", "A11", "A14", "A16", "A22"].map((a) => ({
    id: catalogue.find((p) => p.aisle === a)!.id,
    checked: false,
  })),
  closed: [],
  pending: {},
  receipts: [],
});
